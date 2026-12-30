import type { NavTab } from '../types/models';

export const MOTION_DURATION = {
  tap: 0.14,        // 140 ms
  section: 0.36,    // 360 ms fluid transition
  celebration: 1.2, // under 1.5 s
} as const;

export const MOTION_EASE = [0.16, 1, 0.3, 1] as const;

export const MOTION_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 32,
  mass: 0.7,
};

export const TAB_ORDER: NavTab[] = [
  'home',
  'habits',
  'attendance',
  'money',
  'split',
  'notes',
  'squad',
  'reports',
  'settings',
  'admin',
];

export function getTabDirection(prev: NavTab, next: NavTab): 1 | -1 {
  const prevIdx = TAB_ORDER.indexOf(prev);
  const nextIdx = TAB_ORDER.indexOf(next);
  if (prevIdx === -1 || nextIdx === -1 || nextIdx >= prevIdx) return 1;
  return -1;
}
