import { describe, it, expect } from 'vitest';
import { computeAttendanceStats, projectSemesterEnd } from '../lib/attendance';
import {
  calculateShares,
  computeMemberBalances,
  distributePaise,
  simplifyDebts,
} from '../lib/money';
import type { GroupExpense, GroupMember, GroupSettlement } from '../types/models';

describe('Attendance formulas (exact integer-scaled)', () => {
  it('handles zero classes without NaN or divide-by-zero', () => {
    const s = computeAttendanceStats(0, 0, 75);
    expect(s.percentage).toBeNull();
    expect(s.isMeetingTarget).toBe(true);
    expect(s.statusMessage).toBe('No classes recorded yet');
  });

  it('computes classes needed when below 75% target', () => {
    // 18 / 26 = 69.2%; need N where (18+N)/(26+N) >= 0.75 => N >= 6
    const s = computeAttendanceStats(18, 26, 75);
    expect(s.isMeetingTarget).toBe(false);
    expect(s.classesNeeded).toBe(6);
    expect(s.statusMessage).toBe('Attend the next 6 classes');
    // Double check N=6 meets 75%
    expect(computeAttendanceStats(24, 32, 75).isMeetingTarget).toBe(true);
  });

  it('computes classes that can be skipped when above target', () => {
    // 22 / 28 = 78.6%; can skip floor(22/0.75 - 28) = floor(1.333) = 1
    const s = computeAttendanceStats(22, 28, 75);
    expect(s.isMeetingTarget).toBe(true);
    expect(s.classesCanSkip).toBe(1);
    expect(s.statusMessage).toBe('You can skip 1 class');
    expect(computeAttendanceStats(22, 29, 75).isMeetingTarget).toBe(true);
    expect(computeAttendanceStats(22, 30, 75).isMeetingTarget).toBe(false);
  });

  it('handles exact boundary without floating-point drift (75% of 40 = 30)', () => {
    const s = computeAttendanceStats(30, 40, 75);
    expect(s.isMeetingTarget).toBe(true);
    expect(s.classesCanSkip).toBe(0);
    expect(s.classesNeeded).toBe(0);
  });

  it('handles 100% target safely', () => {
    const perfect = computeAttendanceStats(10, 10, 100);
    expect(perfect.isMeetingTarget).toBe(true);
    expect(perfect.classesCanSkip).toBe(0);

    const missed = computeAttendanceStats(9, 10, 100);
    expect(missed.isMeetingTarget).toBe(false);
    expect(missed.impossible100).toBe(true);
    expect(missed.classesNeeded).toBeNull();
  });

  it('projects semester-end attendance accurately', () => {
    const p = projectSemesterEnd(18, 26, 20, 16, 75);
    expect(p.attended).toBe(34);
    expect(p.total).toBe(46);
    expect(p.isMeetingTarget).toBe(false);
  });
});

describe('Split rounding (integer paise)', () => {
  it('distributes ₹100.00 (10000 paise) equally across 3 members summing exactly to 10000', () => {
    const res = distributePaise(10000, [
      { member_id: 'a', weight: 1 },
      { member_id: 'b', weight: 1 },
      { member_id: 'c', weight: 1 },
    ]);
    const sum = res.reduce((s, r) => s + r.share_paise, 0);
    expect(sum).toBe(10000);
    expect(res.map((r) => r.share_paise)).toEqual([3334, 3333, 3333]);
  });

  it('handles percentage split rounding to exact total', () => {
    const calc = calculateShares(10001, 'percentage', [
      { member_id: 'a', value: 33.33 },
      { member_id: 'b', value: 33.33 },
      { member_id: 'c', value: 33.34 },
    ]);
    expect(calc.error).toBeUndefined();
    expect(calc.shares.reduce((s, r) => s + r.share_paise, 0)).toBe(10001);
  });

  it('rejects exact amounts that do not sum to total', () => {
    const calc = calculateShares(10000, 'exact', [
      { member_id: 'a', value: 4000 },
      { member_id: 'b', value: 5000 },
    ]);
    expect(calc.error).toBeDefined();
  });

  it('computes weighted share splits accurately', () => {
    const calc = calculateShares(10000, 'shares', [
      { member_id: 'a', value: 2 },
      { member_id: 'b', value: 1 },
      { member_id: 'c', value: 1 },
    ]);
    expect(calc.error).toBeUndefined();
    expect(calc.shares.map((s) => s.share_paise)).toEqual([5000, 2500, 2500]);
  });
});

describe('Group balances & debt simplification', () => {
  const members: GroupMember[] = [
    { id: 'a', group_id: 'g1', user_id: 'u1', display_name: 'A', role: 'admin' },
    { id: 'b', group_id: 'g1', user_id: 'u2', display_name: 'B', role: 'member' },
    { id: 'c', group_id: 'g1', user_id: 'u3', display_name: 'C', role: 'member' },
  ];

  const expenses: GroupExpense[] = [
    {
      id: 'e1',
      group_id: 'g1',
      description: 'Dinner',
      total_paise: 90000,
      expense_date: '2026-12-01',
      category_name: 'Food',
      split_method: 'equal',
      payers: [{ member_id: 'a', amount_paise: 90000 }],
      shares: [
        { member_id: 'a', share_paise: 30000 },
        { member_id: 'b', share_paise: 30000 },
        { member_id: 'c', share_paise: 30000 },
      ],
      comments: [],
      receipts: [],
      created_by: 'u1',
      updated_at: '',
    },
    {
      id: 'e2',
      group_id: 'g1',
      description: 'Cab',
      total_paise: 30000,
      expense_date: '2026-12-02',
      category_name: 'Travel',
      split_method: 'equal',
      payers: [{ member_id: 'b', amount_paise: 30000 }],
      shares: [
        { member_id: 'a', share_paise: 10000 },
        { member_id: 'b', share_paise: 10000 },
        { member_id: 'c', share_paise: 10000 },
      ],
      comments: [],
      receipts: [],
      created_by: 'u2',
      updated_at: '',
    },
  ];

  it('ignores pending settlements and applies confirmed settlements', () => {
    const pending: GroupSettlement[] = [
      {
        id: 's1',
        group_id: 'g1',
        from_member_id: 'c',
        to_member_id: 'a',
        amount_paise: 40000,
        settled_date: '2026-12-03',
        status: 'pending',
        created_by: 'u3',
      },
    ];
    const b1 = computeMemberBalances(members, expenses, pending);
    // A: +90000 - 40000 = +50000; B: +30000 - 40000 = -10000; C: -40000
    expect(b1.a).toBe(50000);
    expect(b1.b).toBe(-10000);
    expect(b1.c).toBe(-40000);

    const confirmed: GroupSettlement[] = [{ ...pending[0], status: 'confirmed' }];
    const b2 = computeMemberBalances(members, expenses, confirmed);
    expect(b2.a).toBe(10000);
    expect(b2.b).toBe(-10000);
    expect(b2.c).toBe(0);
  });

  it('simplifies debts to minimal transfers summing to zero', () => {
    const balances = computeMemberBalances(members, expenses, []);
    const tx = simplifyDebts(balances);
    expect(tx).toHaveLength(2);
    expect(tx[0]).toEqual({ from_member_id: 'c', to_member_id: 'a', amount_paise: 40000 });
    expect(tx[1]).toEqual({ from_member_id: 'b', to_member_id: 'a', amount_paise: 10000 });
  });
});
