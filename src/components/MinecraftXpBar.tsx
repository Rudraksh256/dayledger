import React from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../context/StoreContext';
import { computeLevelProgress } from '../lib/xp';

export const MinecraftXpBar: React.FC = () => {
  const { data } = useStore();
  const totalXp = data.xpEvents.reduce((s, e) => s + e.xp_amount, 0);
  const progress = computeLevelProgress(totalXp, data.xpLevels);

  return createPortal(
    <div
      className="fixed bottom-20 md:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-md pointer-events-none"
      aria-label="XP progress bar"
    >
      <div
        className="pointer-events-auto rounded-xl px-3 py-2 flex items-center gap-3 shadow-2xl"
        style={{
          backgroundColor: 'rgba(13, 15, 13, 0.94)',
          border: '1px solid rgba(128, 255, 32, 0.28)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <span
          className="font-mono text-xs font-bold tabular-nums whitespace-nowrap px-2 py-0.5 rounded-md shrink-0"
          style={{
            color: '#80ff20',
            backgroundColor: 'rgba(128, 255, 32, 0.12)',
            border: '1px solid rgba(128, 255, 32, 0.32)',
          }}
        >
          LVL {progress.level}
        </span>
        <div className="flex-1 min-w-0">
          <div
            className="relative h-2.5 w-full rounded-[3px] overflow-hidden"
            style={{
              backgroundColor: '#1a221a',
              border: '1px solid #090b09',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.6)',
            }}
          >
            <div
              className="h-full w-full origin-left will-change-transform transition-transform duration-500 ease-out"
              style={{
                transform: `scaleX(${(progress.isMax ? 100 : Math.max(0, Math.min(100, progress.fillPct))) / 100})`,
                background: 'linear-gradient(180deg, #a3ff3c 0%, #4ade80 55%, #16a34a 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent 0, transparent 9.5%, rgba(0,0,0,0.35) 9.5%, rgba(0,0,0,0.35) 10%)',
              }}
            />
          </div>
        </div>
        <span className="font-mono text-[10px] tabular-nums whitespace-nowrap shrink-0 text-[#d4f5c4]">
          {progress.isMax
            ? `${totalXp.toLocaleString()} XP · MAX`
            : `${progress.currentInLevel} / ${progress.neededInLevel} XP`}
        </span>
      </div>
    </div>,
    document.body
  );
};
