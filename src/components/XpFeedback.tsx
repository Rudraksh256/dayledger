import React from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LEVEL_UP_MESSAGES } from '../lib/xp';
import { PixelMascot } from './ui/PixelMascot';

export const XpFeedback: React.FC = () => {
  const { floatingXp, levelUpEvent, dismissLevelUp } = useStore();

  return (
    <>
      {/* Floating +XP badge (portaled to body so centering is exact) */}
      {floatingXp &&
        createPortal(
          <div
            key={floatingXp.id}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
          >
            <div
              className="animate-bounce inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-mono font-semibold tabular-nums shadow-xl"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--status-ok)',
                border: '1px solid var(--status-success-border)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" /> +{floatingXp.amount} XP
            </div>
          </div>,
          document.body
        )}

      {/* Level-up celebration modal */}
      {levelUpEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
          onClick={dismissLevelUp}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Level up"
            className="w-full max-w-sm rounded-xl p-6 text-center space-y-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end -mt-2 -mr-2">
              <button onClick={dismissLevelUp} className="p-1" style={{ color: 'var(--text-muted)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <PixelMascot size={56} variant="shield" />
            <div className="space-y-1">
              <div className="meta-label !text-[10px]">Level Up</div>
              <h2 className="text-xl font-semibold tabular-nums">
                Lv {levelUpEvent.level} · {levelUpEvent.title}
              </h2>
              <p className="text-xs leading-relaxed pt-1" style={{ color: 'var(--text-secondary)' }}>
                {LEVEL_UP_MESSAGES[levelUpEvent.level] ?? 'New level unlocked. Keep going.'}
              </p>
            </div>
            <button onClick={dismissLevelUp} className="btn-primary w-full">
              Keep Cooking
            </button>
          </div>
        </div>
      )}
    </>
  );
};
