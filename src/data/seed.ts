import { addDays, currentMonthIso, todayIso } from '../lib/dates';
import { DEFAULT_XP_CONFIG, DEFAULT_XP_LEVELS } from '../lib/xp';
import type { AppData } from '../types/models';

export const LOCAL_USER_ID = 'local-user';

export function createEmptyUserData(displayName = 'Student'): AppData {
  const today = todayIso();
  return {
    settings: {
      theme: 'dark',
      currency: 'INR',
      week_start: 1,
      pin_hash: null,
      pin_salt: null,
      notify_classes: true,
      notify_habits: true,
      notify_budgets: true,
      notify_dues: true,
      reminder_habit_time: '21:00',
      display_name: displayName,
    },
    habits: [],
    habitLogs: [],
    subjects: [],
    timetable: [],
    attendanceLogs: [],
    transactions: [],
    budgets: [],
    recurringRules: [],
    loans: [],
    groups: [],
    trash: [],
    allowedEmails: [],
    xpConfig: DEFAULT_XP_CONFIG,
    xpLevels: DEFAULT_XP_LEVELS,
    xpEvents: [],
    leaderboardOptIn: false,
    squadProfiles: [],
    notes: [],
    todos: [],
    challenges: [
      {
        id: crypto.randomUUID(),
        title: 'Default Challenge (Starter)',
        start_date: today,
        end_date: addDays(today, 29),
        rules: [
          { id: 'cr-1', label: 'No Porn' },
          { id: 'cr-2', label: '3L+ Water Daily' },
          { id: 'cr-3', label: '8 Hours Sleep' },
          { id: 'cr-4', label: 'Hit Protein Goal' },
          { id: 'cr-5', label: 'Read 10 Pages' },
          { id: 'cr-6', label: 'Cold Shower' },
          { id: 'cr-7', label: '10K Steps' },
          { id: 'cr-8', label: 'No distractions' },
          { id: 'cr-9', label: 'Gym 4x a week' },
          { id: 'cr-10', label: 'No Alcohol' },
          { id: 'cr-11', label: '30 mins outside' },
          { id: 'cr-12', label: 'Track 2 daily wins' },
          { id: 'cr-13', label: 'Be Grateful daily' },
        ],
        logs: {},
        created_at: today,
      },
    ],
  };
}

export function createSeedData(displayName = 'Aarav'): AppData {
  const today = todayIso();
  const wd = new Date().getDay();
  const month = currentMonthIso();

  // Deterministic 30-day fake habit logs for testing heatmaps, streaks & reports
  const habitLogs: AppData['habitLogs'] = [];
  for (let i = 0; i < 30; i++) {
    const d = addDays(today, -i);
    // Drink water (8 glasses target)
    if (i === 0) {
      habitLogs.push({ id: `hl-w-${i}`, habit_id: 'hab-water', log_date: d, status: 'done', count: 5 });
    } else if (i % 7 === 3) {
      habitLogs.push({ id: `hl-w-${i}`, habit_id: 'hab-water', log_date: d, status: 'skipped', count: 0, note: 'Travel day' });
    } else if (i % 5 === 0) {
      habitLogs.push({ id: `hl-w-${i}`, habit_id: 'hab-water', log_date: d, status: 'skipped', count: 3 });
    } else {
      habitLogs.push({ id: `hl-w-${i}`, habit_id: 'hab-water', log_date: d, status: 'done', count: 8 });
    }
    // DSA practice
    if (i === 0) {
      habitLogs.push({ id: `hl-d-${i}`, habit_id: 'hab-dsa', log_date: d, status: 'done', count: 1 });
    } else if (i % 6 === 2) {
      habitLogs.push({ id: `hl-d-${i}`, habit_id: 'hab-dsa', log_date: d, status: 'skipped', count: 0 });
    } else {
      habitLogs.push({ id: `hl-d-${i}`, habit_id: 'hab-dsa', log_date: d, status: 'done', count: 1 });
    }
    // Workout / Run (roughly 4x/week)
    if (i % 2 === 1 && i % 9 !== 0) {
      habitLogs.push({ id: `hl-g-${i}`, habit_id: 'hab-gym', log_date: d, status: 'done', count: 1 });
    }
  }

  // Deterministic 30-day fake attendance logs on weekdays
  const attendanceLogs: AppData['attendanceLogs'] = [];
  const subs = ['sub-os', 'sub-dbms', 'sub-cn'];
  for (let i = 1; i <= 30; i++) {
    const d = addDays(today, -i);
    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    subs.forEach((subId, sIdx) => {
      const seed = i + sIdx * 3;
      const status = seed % 11 === 0 ? 'cancelled' : seed % 5 === 0 ? 'absent' : 'present';
      attendanceLogs.push({
        id: `al-${subId}-${i}`,
        subject_id: subId,
        class_date: d,
        slot_index: 1,
        status,
      });
    });
  }

  // Deterministic 30-day fake expenses for testing charts, budgets & reports
  const sampleExpenses: Array<[number, string, number, 'upi' | 'card' | 'cash', string]> = [
    [1, 'Food', 18500, 'upi', 'Canteen lunch & chai'],
    [2, 'Books & Study', 120000, 'card', 'Printed lab manuals'],
    [3, 'Transport', 12000, 'upi', 'Metro card recharge'],
    [4, 'Food', 24000, 'upi', 'Dinner at mess'],
    [5, 'Subscriptions', 19900, 'upi', 'Music streaming student plan'],
    [6, 'Food', 31000, 'upi', 'Weekend dosa & coffee'],
    [8, 'Utilities', 15000, 'cash', 'Laundry & ironing'],
    [10, 'Food', 16500, 'upi', 'Chai & samosa'],
    [12, 'Transport', 9500, 'cash', 'Auto to station'],
    [14, 'Books & Study', 45000, 'card', 'Reference book'],
    [16, 'Food', 28000, 'upi', 'Burgers with friends'],
    [18, 'Health', 32000, 'upi', 'Pharmacy / vitamins'],
    [20, 'Food', 19000, 'upi', 'Breakfast poha'],
    [22, 'Transport', 20000, 'upi', 'Cab share to campus'],
    [24, 'Food', 26000, 'upi', 'Biryani night'],
    [26, 'Utilities', 18000, 'upi', 'Mobile recharge'],
    [28, 'Food', 22000, 'upi', 'Canteen thali'],
  ];

  // Deterministic challenge logs for the previous 30 days so All Days Grid looks filled for testing
  const challengeRuleIds = [
    'cr-1', 'cr-2', 'cr-3', 'cr-4', 'cr-5', 'cr-6', 'cr-7',
    'cr-8', 'cr-9', 'cr-10', 'cr-11', 'cr-12', 'cr-13',
  ];
  const challengeLogs: Record<string, Record<string, 'done' | 'missed'>> = {};
  for (let i = 1; i <= 30; i++) {
    const d = addDays(today, -i);
    const dayMap: Record<string, 'done' | 'missed'> = {};
    challengeRuleIds.forEach((rid, rIdx) => {
      dayMap[rid] = (i * 3 + rIdx * 5) % 7 === 0 ? 'missed' : 'done';
    });
    challengeLogs[d] = dayMap;
  }

  return {
    settings: {
      theme: 'dark',
      currency: 'INR',
      week_start: 1,
      pin_hash: null,
      pin_salt: null,
      notify_classes: true,
      notify_habits: true,
      notify_budgets: true,
      notify_dues: true,
      reminder_habit_time: '21:00',
      display_name: displayName,
    },
    habits: [
      {
        id: 'hab-water',
        user_id: LOCAL_USER_ID,
        name: 'Drink water',
        kind: 'count',
        target_count: 8,
        unit: 'glasses',
        frequency: 'daily',
        weekdays: [],
        color: '#0ea5e9',
        notes: 'Keep bottle on study desk',
        archived: false,
        created_at: addDays(today, -30),
      },
      {
        id: 'hab-dsa',
        user_id: LOCAL_USER_ID,
        name: 'Practice DSA (1 problem)',
        kind: 'boolean',
        target_count: 1,
        frequency: 'daily',
        weekdays: [],
        color: '#6366f1',
        archived: false,
        created_at: addDays(today, -25),
      },
      {
        id: 'hab-gym',
        user_id: LOCAL_USER_ID,
        name: 'Workout / Run',
        kind: 'boolean',
        target_count: 1,
        frequency: 'times_per_week',
        weekdays: [],
        times_per_week: 4,
        color: '#10b981',
        archived: false,
        created_at: addDays(today, -20),
      },
    ],
    habitLogs,
    subjects: [
      {
        id: 'sub-os',
        user_id: LOCAL_USER_ID,
        name: 'Operating Systems',
        code: 'CS301',
        teacher_name: 'Prof. Mehta',
        color: '#6366f1',
        target_pct: 75,
        initial_attended: 22,
        initial_total: 28,
        semester_end_date: addDays(today, 45),
        archived: false,
      },
      {
        id: 'sub-dbms',
        user_id: LOCAL_USER_ID,
        name: 'Database Systems',
        code: 'CS302',
        teacher_name: 'Dr. Nair',
        color: '#10b981',
        target_pct: 75,
        initial_attended: 18,
        initial_total: 26,
        semester_end_date: addDays(today, 45),
        archived: false,
      },
      {
        id: 'sub-cn',
        user_id: LOCAL_USER_ID,
        name: 'Computer Networks',
        code: 'CS304',
        teacher_name: 'Prof. Rao',
        color: '#f59e0b',
        target_pct: 80,
        initial_attended: 19,
        initial_total: 22,
        semester_end_date: addDays(today, 45),
        archived: false,
      },
    ],
    timetable: [
      { id: 'tt-1', subject_id: 'sub-os', weekday: wd, start_time: '09:00', end_time: '10:00', room: 'LH-201' },
      { id: 'tt-2', subject_id: 'sub-dbms', weekday: wd, start_time: '11:00', end_time: '12:00', room: 'LH-104' },
      { id: 'tt-3', subject_id: 'sub-cn', weekday: wd, start_time: '14:00', end_time: '15:00', room: 'Lab-3' },
      { id: 'tt-4', subject_id: 'sub-os', weekday: (wd + 1) % 7, start_time: '10:00', end_time: '11:00', room: 'LH-201' },
      { id: 'tt-5', subject_id: 'sub-dbms', weekday: (wd + 2) % 7, start_time: '09:00', end_time: '10:00', room: 'LH-104' },
    ],
    attendanceLogs,
    transactions: [
      {
        id: 'txn-1',
        user_id: LOCAL_USER_ID,
        type: 'income',
        amount_paise: 1200000, // ₹12,000
        txn_date: month,
        category_name: 'Allowance',
        mode: 'upi',
        description: 'Monthly allowance',
        source_type: 'manual',
        created_at: month,
      },
      {
        id: 'txn-split-1',
        user_id: LOCAL_USER_ID,
        type: 'expense',
        amount_paise: 50000, // ₹500
        txn_date: addDays(today, -1),
        category_name: 'Food',
        mode: 'upi',
        description: 'Hostel pizza night (Split share)',
        source_type: 'group_split',
        source_ref_id: 'gexp-1',
        created_at: addDays(today, -1),
      },
      ...sampleExpenses.map(([daysAgo, category_name, amount_paise, mode, description], idx) => {
        const d = addDays(today, -daysAgo);
        return {
          id: `txn-seed-${idx + 1}`,
          user_id: LOCAL_USER_ID,
          type: 'expense' as const,
          amount_paise,
          txn_date: d,
          category_name,
          mode,
          description,
          source_type: 'manual' as const,
          created_at: d,
        };
      }),
    ],
    budgets: [
      { id: 'bud-all', month, category_name: null, limit_paise: 800000 }, // ₹8,000
      { id: 'bud-food', month, category_name: 'Food', limit_paise: 300000 }, // ₹3,000
    ],
    recurringRules: [
      {
        id: 'rec-1',
        type: 'expense',
        amount_paise: 19900,
        category_name: 'Subscriptions',
        mode: 'upi',
        description: 'Music streaming student plan',
        cadence: 'monthly',
        next_run_date: addDays(today, 12),
        active: true,
      },
    ],
    loans: [
      {
        id: 'loan-1',
        direction: 'lent',
        person_name: 'Kabir',
        principal_paise: 60000,
        loan_date: addDays(today, -5),
        due_date: addDays(today, 5),
        note: 'Exam form fee',
        settled: false,
        repayments: [
          { id: 'rep-1', loan_id: 'loan-1', amount_paise: 20000, repaid_date: addDays(today, -2), mode: 'upi' },
        ],
      },
    ],
    groups: [
      {
        id: 'grp-hostel',
        name: 'Room 304 Hostel',
        kind: 'hostel',
        currency: 'INR',
        simplify_debts: true,
        invite_token: 'demo-room304-token',
        members: [
          { id: 'gm-me', group_id: 'grp-hostel', user_id: LOCAL_USER_ID, display_name: displayName, upi_id: 'aarav@upi', role: 'admin' },
          { id: 'gm-rohan', group_id: 'grp-hostel', user_id: 'user-rohan', display_name: 'Rohan', upi_id: 'rohan@upi', role: 'member' },
          { id: 'gm-diya', group_id: 'grp-hostel', user_id: null, display_name: 'Diya (unjoined)', role: 'member' },
        ],
        expenses: [
          {
            id: 'gexp-1',
            group_id: 'grp-hostel',
            description: 'Hostel pizza night',
            total_paise: 150000,
            expense_date: addDays(today, -1),
            category_name: 'Food',
            split_method: 'equal',
            payers: [{ member_id: 'gm-me', amount_paise: 150000 }],
            shares: [
              { member_id: 'gm-me', share_paise: 50000, split_value: 1 },
              { member_id: 'gm-rohan', share_paise: 50000, split_value: 1 },
              { member_id: 'gm-diya', share_paise: 50000, split_value: 1 },
            ],
            comments: [
              { id: 'gc-1', expense_id: 'gexp-1', author_member_id: 'gm-rohan', body: 'Sending my share on UPI tonight!', created_at: new Date().toISOString() },
            ],
            receipts: [],
            created_by: LOCAL_USER_ID,
            updated_at: new Date().toISOString(),
          },
        ],
        settlements: [],
        activity: [
          {
            id: 'ga-1',
            group_id: 'grp-hostel',
            actor_name: displayName,
            action: 'expense.created',
            summary: `${displayName} added "Hostel pizza night" (₹1,500)`,
            created_at: new Date().toISOString(),
          },
        ],
      },
    ],
    trash: [],
    allowedEmails: [
      {
        email: 'admin@dayledger.app',
        is_admin: true,
        note: 'Owner / Admin',
        created_at: new Date().toISOString(),
      },
    ],
    xpConfig: { ...DEFAULT_XP_CONFIG },
    xpLevels: DEFAULT_XP_LEVELS.map((l) => ({ ...l })),
    xpEvents: [
      {
        id: 'xp-seed-1',
        action_type: 'habit',
        source_ref_id: 'hab-dsa',
        event_date: addDays(today, -1),
        xp_amount: 10,
        reason: 'Completed habit: Practice DSA',
        created_at: addDays(today, -1),
      },
      {
        id: 'xp-seed-2',
        action_type: 'class',
        source_ref_id: 'sub-os',
        event_date: addDays(today, -1),
        xp_amount: 5,
        reason: 'Attended Operating Systems',
        created_at: addDays(today, -1),
      },
      {
        id: 'xp-seed-3',
        action_type: 'expense',
        source_ref_id: 'txn-2',
        event_date: today,
        xp_amount: 2,
        reason: 'Logged personal expense',
        created_at: today,
      },
      {
        id: 'xp-seed-4',
        action_type: 'streak_7',
        source_ref_id: 'hab-water',
        event_date: addDays(today, -2),
        xp_amount: 50,
        reason: '7-day habit streak bonus',
        created_at: addDays(today, -2),
      },
    ],
    leaderboardOptIn: true,
    squadProfiles: [
      { user_id: 'user-rohan', display_name: 'Rohan', total_xp: 1380, weekly_xp: 145, leaderboard_opt_in: true },
      { user_id: 'user-diya', display_name: 'Diya', total_xp: 820, weekly_xp: 90, leaderboard_opt_in: true },
      { user_id: 'user-kabir', display_name: 'Kabir', total_xp: 2150, weekly_xp: 210, leaderboard_opt_in: false },
    ],
    notes: [
      {
        id: 'note-1',
        user_id: LOCAL_USER_ID,
        title: 'OS Midsem Topics',
        body: 'CPU scheduling (RR, SJF), Deadlocks (Banker algorithm), Paging & TLB numericals.',
        category: 'Class',
        color: '#7aa2ff',
        pinned: true,
        created_at: today,
        updated_at: today,
      },
      {
        id: 'note-2',
        user_id: LOCAL_USER_ID,
        title: 'Weekend Checklist',
        body: 'Wash laundry, buy notebook refills, revise DBMS normalization.',
        category: 'Todo',
        color: '#9be564',
        pinned: false,
        created_at: today,
        updated_at: today,
      },
    ],
    challenges: [
      {
        id: crypto.randomUUID(),
        title: 'Default Challenge (Starter)',
        start_date: addDays(today, -30),
        end_date: today,
        rules: [
          { id: 'cr-1', label: 'No Porn' },
          { id: 'cr-2', label: '3L+ Water Daily' },
          { id: 'cr-3', label: '8 Hours Sleep' },
          { id: 'cr-4', label: 'Hit Protein Goal' },
          { id: 'cr-5', label: 'Read 10 Pages' },
          { id: 'cr-6', label: 'Cold Shower' },
          { id: 'cr-7', label: '10K Steps' },
          { id: 'cr-8', label: 'No distractions' },
          { id: 'cr-9', label: 'Gym 4x a week' },
          { id: 'cr-10', label: 'No Alcohol' },
          { id: 'cr-11', label: '30 mins outside' },
          { id: 'cr-12', label: 'Track 2 daily wins' },
          { id: 'cr-13', label: 'Be Grateful daily' },
        ],
        logs: challengeLogs,
        created_at: addDays(today, -30),
      },
    ],
  };
}
