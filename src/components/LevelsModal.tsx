import React from 'react';
import { X, Check, Lock } from 'lucide-react';
import { computeLevelProgress } from '../lib/xp';
import type { XpConfig, XpLevel } from '../types/models';

export const LevelsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  totalXp: number;
  levels: XpLevel[];
  config?: XpConfig;
}> = ({ open, onClose, totalXp, levels, config }) => {
  if (!open) return null;

  const progress = computeLevelProgress(totalXp, levels);
  const sorted = [...levels].sort((a, b) => a.level - b.level);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="All Levels"
        className="w-full max-w-md max-h-[85vh] flex flex-col rounded-xl shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-5 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-sm font-semibold">All Levels ({sorted.length})</h2>
            <p className="text-[11px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
              You are Lv {progress.level} · {progress.title} ({progress.totalXp.toLocaleString()} XP)
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-md" style={{ color: 'var(--text-muted)' }} aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="subtle-scroll flex-1 p-4 space-y-2">
          {sorted.map((lvl) => {
            const isCurrent = lvl.level === progress.level;
            const unlocked = totalXp >= lvl.min_xp;
            const remaining = Math.max(0, lvl.min_xp - totalXp);
            return (
              <div
                key={lvl.level}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5"
                style={{
                  backgroundColor: isCurrent ? 'var(--accent-soft)' : 'var(--bg-app)',
                  border: `1px solid ${isCurrent ? 'var(--border-strong)' : 'var(--border-subtle)'}`,
                  opacity: unlocked ? 1 : 0.72,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-mono font-semibold tabular-nums text-[#0a0a0a] w-14 shrink-0"
                    style={{ backgroundColor: lvl.badge_color }}
                  >
                    Lv {lvl.level}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">
                      {lvl.title}
                      {isCurrent && (
                        <span
                          className="ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded"
                          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                        >
                          Current
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {lvl.min_xp.toLocaleString()} XP total
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--status-ok)' }}>
                      <Check className="w-3.5 h-3.5" /> Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <Lock className="w-3 h-3" /> {remaining.toLocaleString()} left
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {config && (
            <div
              className="mt-3 rounded-lg p-3 space-y-1 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-app)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <div className="meta-label !text-[9px] mb-1.5">How to earn XP</div>
              <div className="flex justify-between tabular-nums">
                <span>Complete a habit (max {config.habit_daily_cap}/day)</span>
                <span className="font-mono font-semibold" style={{ color: 'var(--status-ok)' }}>+{config.habit_xp} XP</span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span>All daily habits (min {config.all_habits_min_count} habits)</span>
                <span className="font-mono font-semibold" style={{ color: 'var(--status-ok)' }}>+{config.all_habits_bonus_xp} XP</span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span>Attend a class (max {config.class_daily_cap}/day)</span>
                <span className="font-mono font-semibold" style={{ color: 'var(--status-ok)' }}>+{config.class_xp} XP</span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span>Personal expense (max {config.expense_daily_cap}/day)</span>
                <span className="font-mono font-semibold" style={{ color: 'var(--status-ok)' }}>+{config.expense_xp} XP</span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span>Every 7-day habit streak</span>
                <span className="font-mono font-semibold" style={{ color: 'var(--status-ok)' }}>+{config.streak_7_xp} XP</span>
              </div>
              <div className="pt-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Split bills and settlements earn 0 XP.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
