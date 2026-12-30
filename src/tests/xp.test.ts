import { describe, it, expect } from 'vitest';
import {
  computeLevelProgress,
  DEFAULT_XP_LEVELS,
  isEligibleForXpDate,
  sumWeeklyXp,
} from '../lib/xp';

describe('XP & Levels engine', () => {
  it('computes Level 4 Let Them Cook progress exactly for 950 XP', () => {
    const p = computeLevelProgress(950, DEFAULT_XP_LEVELS);
    expect(p.level).toBe(4);
    expect(p.title).toBe('Let Them Cook');
    expect(p.currentInLevel).toBe(250);
    expect(p.neededInLevel).toBe(500);
    expect(p.xpToNext).toBe(250);
    expect(p.nextLevelTitle).toBe('Locked In');
    expect(p.fillPct).toBe(50);
    expect(p.isMax).toBe(false);
  });

  it('starts at Lv 1 NPC for 0 XP', () => {
    const p = computeLevelProgress(0);
    expect(p.level).toBe(1);
    expect(p.title).toBe('NPC');
    expect(p.xpToNext).toBe(100);
    expect(p.fillPct).toBe(0);
  });

  it('shows MAX with full bar at GOAT (16,000+ XP) and keeps counting total XP', () => {
    const p = computeLevelProgress(18500);
    expect(p.level).toBe(12);
    expect(p.title).toBe('GOAT');
    expect(p.isMax).toBe(true);
    expect(p.fillPct).toBe(100);
    expect(p.totalXp).toBe(18500);
  });

  it('rejects backdated entries older than 1 day or in the future', () => {
    expect(isEligibleForXpDate('2026-12-29', '2026-12-29')).toBe(true);
    expect(isEligibleForXpDate('2026-12-28', '2026-12-29')).toBe(true);
    expect(isEligibleForXpDate('2026-12-27', '2026-12-29')).toBe(false);
    expect(isEligibleForXpDate('2026-12-30', '2026-12-29')).toBe(false);
  });

  it('sums weekly XP from Monday to today only', () => {
    // 2026-12-29 is Tuesday; Monday is 2026-12-28
    const total = sumWeeklyXp(
      [
        { id: '1', action_type: 'habit', source_ref_id: 'h1', event_date: '2026-12-27', xp_amount: 50, reason: 'Prev week', created_at: '' },
        { id: '2', action_type: 'habit', source_ref_id: 'h1', event_date: '2026-12-28', xp_amount: 10, reason: 'Mon', created_at: '' },
        { id: '3', action_type: 'class', source_ref_id: 'c1', event_date: '2026-12-29', xp_amount: 5, reason: 'Tue', created_at: '' },
      ],
      '2026-12-29'
    );
    expect(total).toBe(15);
  });
});
