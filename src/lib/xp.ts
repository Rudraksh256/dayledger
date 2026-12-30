import { addDays, todayIso } from './dates';
import type { XpConfig, XpEvent, XpLevel } from '../types/models';

export const DEFAULT_XP_CONFIG: XpConfig = {
  habit_xp: 10,
  habit_daily_cap: 5,
  all_habits_bonus_xp: 20,
  all_habits_min_count: 3,
  class_xp: 5,
  class_daily_cap: 6,
  expense_xp: 2,
  expense_daily_cap: 3,
  streak_7_xp: 50,
};

export const DEFAULT_XP_LEVELS: XpLevel[] = [
  { level: 1, title: 'NPC', min_xp: 0, badge_color: '#d4d8e8' },
  { level: 2, title: 'Lowkey Starter', min_xp: 100, badge_color: '#6bc5f8' },
  { level: 3, title: 'Vibe Check', min_xp: 300, badge_color: '#9be564' },
  { level: 4, title: 'Let Them Cook', min_xp: 700, badge_color: '#ff844b' },
  { level: 5, title: 'Locked In', min_xp: 1200, badge_color: '#7aa2ff' },
  { level: 6, title: 'No Cap Pro', min_xp: 2000, badge_color: '#b98eff' },
  { level: 7, title: 'Rizzler', min_xp: 3000, badge_color: '#ff7b89' },
  { level: 8, title: 'Main Character', min_xp: 4500, badge_color: '#e67af5' },
  { level: 9, title: 'Aura Farmer', min_xp: 6500, badge_color: '#5ee2a0' },
  { level: 10, title: 'Sigma', min_xp: 9000, badge_color: '#f7c948' },
  { level: 11, title: 'GigaChad', min_xp: 12000, badge_color: '#ff844b' },
  { level: 12, title: 'GOAT', min_xp: 16000, badge_color: '#f7c948' },
];

export const LEVEL_UP_MESSAGES: Record<number, string> = {
  2: 'Lowkey Starter unlocked. You actually showed up today.',
  3: 'Vibe Check passed. Momentum is building.',
  4: 'Let Them Cook. Consistency is starting to hit different.',
  5: 'Locked In. Zero excuses, pure focus.',
  6: 'No Cap Pro. You are built for this grind.',
  7: 'Rizzler status achieved. Your routine has aura.',
  8: 'Main Character energy. Everyone else is watching.',
  9: 'Aura Farmer. +9999 aura points on the timeline.',
  10: 'Sigma unlocked. Quiet execution, loud results.',
  11: 'GigaChad. Absolute discipline achieved.',
  12: 'GOAT tier reached. MAX level, lifetime XP keeps stacking.',
};

export interface LevelProgress {
  level: number;
  title: string;
  badgeColor: string;
  totalXp: number;
  levelStartXp: number;
  nextLevelXp: number | null;
  nextLevelTitle: string | null;
  currentInLevel: number;
  neededInLevel: number;
  xpToNext: number;
  fillPct: number;
  isMax: boolean;
}

export function computeLevelProgress(totalXp: number, levels: XpLevel[] = DEFAULT_XP_LEVELS): LevelProgress {
  const safeTotal = Math.max(0, Math.floor(totalXp));
  const sorted = [...levels].sort((a, b) => a.min_xp - b.min_xp);
  let currentIdx = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (safeTotal >= sorted[i].min_xp) currentIdx = i;
  }
  const current = sorted[currentIdx];
  const next = sorted[currentIdx + 1] ?? null;

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      badgeColor: current.badge_color,
      totalXp: safeTotal,
      levelStartXp: current.min_xp,
      nextLevelXp: null,
      nextLevelTitle: null,
      currentInLevel: safeTotal - current.min_xp,
      neededInLevel: 0,
      xpToNext: 0,
      fillPct: 100,
      isMax: true,
    };
  }

  const neededInLevel = Math.max(1, next.min_xp - current.min_xp);
  const currentInLevel = safeTotal - current.min_xp;
  const fillPct = Math.min(100, Math.max(0, (currentInLevel / neededInLevel) * 100));

  return {
    level: current.level,
    title: current.title,
    badgeColor: current.badge_color,
    totalXp: safeTotal,
    levelStartXp: current.min_xp,
    nextLevelXp: next.min_xp,
    nextLevelTitle: next.title,
    currentInLevel,
    neededInLevel,
    xpToNext: Math.max(0, next.min_xp - safeTotal),
    fillPct,
    isMax: false,
  };
}

/**
 * Returns false if entry date is older than 1 day or in the future.
 */
export function isEligibleForXpDate(eventDate: string, today: string = todayIso()): boolean {
  const yesterday = addDays(today, -1);
  return eventDate >= yesterday && eventDate <= today;
}

export function sumWeeklyXp(events: XpEvent[], today: string = todayIso()): number {
  const d = new Date(`${today}T00:00:00`);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMon = (day + 6) % 7;
  const monday = addDays(today, -diffToMon);
  return events
    .filter((e) => e.event_date >= monday && e.event_date <= today)
    .reduce((sum, e) => sum + e.xp_amount, 0);
}
