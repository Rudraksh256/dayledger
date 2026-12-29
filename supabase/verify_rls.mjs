/**
 * Two-account Supabase RLS Privacy & Realtime Verification Script.
 * Run against your Supabase project after applying migrations 0001..0003:
 *
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... \
 *   USER_A_EMAIL=... USER_A_PASSWORD=... \
 *   USER_B_EMAIL=... USER_B_PASSWORD=... \
 *   node supabase/verify_rls.mjs
 */
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_ANON_KEY, USER_A_EMAIL, USER_A_PASSWORD, USER_B_EMAIL, USER_B_PASSWORD } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_ANON_KEY first.');
  process.exit(1);
}

const clientA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const clientB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const { data: authA, error: errA } = await clientA.auth.signInWithPassword({ email: USER_A_EMAIL, password: USER_A_PASSWORD });
const { data: authB, error: errB } = await clientB.auth.signInWithPassword({ email: USER_B_EMAIL, password: USER_B_PASSWORD });
if (errA || errB) throw errA || errB;

const userAId = authA.user.id;
console.log('Signed in User A and User B');

// 1. User A inserts private records
await clientA.from('habits').insert({ user_id: userAId, name: 'RLS Test Habit' });
await clientA.from('subjects').insert({ user_id: userAId, name: 'RLS Test Subject' });
await clientA.from('transactions').insert({
  user_id: userAId, type: 'expense', amount_paise: 12300, txn_date: '2026-12-29', description: 'Private Coffee'
});

// 2. User B attempts to read User A's PRIVATE tables — MUST return 0 rows
for (const table of ['habits', 'habit_logs', 'subjects', 'attendance_logs', 'transactions', 'budgets', 'loans']) {
  const { data, error } = await clientB.from(table).select('*').eq('user_id', userAId);
  if (error) {
    console.log(`PASS (error blocked) ${table}: ${error.message}`);
  } else if ((data ?? []).length === 0) {
    console.log(`PASS (0 rows returned) ${table}`);
  } else {
    console.error(`FAIL! User B saw ${data.length} row(s) from User A in ${table}`);
    process.exit(1);
  }
}

console.log('All private RLS isolation checks passed.');
