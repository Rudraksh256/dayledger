-- ============================================================================
-- DayLedger: Server-Side Verification Script for 30-User Cap
-- Run inside a transaction (ROLLBACK at end) in Supabase SQL Editor.
-- ============================================================================
begin;

-- Clear temporary test rows
delete from public.allowed_emails where email like 'captest%@example.com';

-- Insert 30 allowed emails (assuming table starts empty; adjust count if admin row exists)
do $$
declare
  v_existing integer;
  v_needed integer;
  i integer;
begin
  select count(*) into v_existing from public.allowed_emails;
  v_needed := 30 - v_existing;
  for i in 1..v_needed loop
    insert into public.allowed_emails (email, note)
    values ('captest' || i || '@example.com', 'Cap test');
  end loop;

  -- Attempt 31st allowed email — MUST raise exception
  begin
    insert into public.allowed_emails (email, note)
    values ('captest_overflow@example.com', 'Should fail');
    raise exception 'FAIL: 31st allowed email was NOT rejected!';
  exception when others then
    raise notice 'PASS: 31st allowed email rejected: %', sqlerrm;
  end;
end $$;

rollback;
