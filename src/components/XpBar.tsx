import React, { useState } from 'react';
import { computeLevelProgress } from '../lib/xp';
import { LevelsModal } from './LevelsModal';
import type { XpConfig, XpLevel } from '../types/models';

export const XpBar: React.FC<{
  totalXp: number;
  levels?: XpLevel[];
  config?: XpConfig;
  compact?: boolean;
}> = ({ totalXp, levels = [], config, compact = false }) => {
  const [open, setOpen] = useState(false);
  const p = computeLevelProgress(totalXp, levels.length > 0 ? levels : undefined);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`w-full text-left transition-colors ${
          compact ? 'space-y-1.5 hover:opacity-85' : 'card p-4 sm:p-5 space-y-2.5 hover:border-white/20'
        }`}
        title="Click to view all levels"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-mono font-semibold tabular-nums text-[#0a0a0a]"
              style={{ backgroundColor: p.badgeColor }}
            >
              Lv {p.level}
            </span>
            <span className={`${compact ? 'text-xs' : 'text-sm'} font-semibold truncate`}>
              Lv {p.level} · {p.title}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {p.isMax ? (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-[#0a0a0a]" style={{ backgroundColor: '#f7c948' }}>
                MAX
              </span>
            ) : (
              <span>
                {p.currentInLevel.toLocaleString()} / {p.neededInLevel.toLocaleString()} XP
              </span>
            )}
            {!compact && (
              <span style={{ color: 'var(--text-muted)' }}>
                Total: {p.totalXp.toLocaleString()} XP
              </span>
            )}
          </div>
        </div>

        <div
          className={`w-full overflow-hidden rounded-full ${compact ? 'h-1.5' : 'h-2'}`}
          style={{ backgroundColor: 'var(--accent-soft)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${p.fillPct}%`,
              backgroundColor: p.badgeColor,
            }}
          />
        </div>

        {!compact && (
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
            <span>
              {p.isMax
                ? 'Max level reached. Lifetime XP keeps counting.'
                : `${p.xpToNext.toLocaleString()} XP to ${p.nextLevelTitle} · Click to view all levels`}
            </span>
            <span>{Math.round(p.fillPct)}%</span>
          </div>
        )}
      </button>

      <LevelsModal
        open={open}
        onClose={() => setOpen(false)}
        totalXp={totalXp}
        levels={levels}
        config={config}
      />
    </>
  );
};
