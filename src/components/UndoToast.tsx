import React from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const UndoToast: React.FC = () => {
  const { lastDeleted, undoLastDelete, clearLastDeleted } = useStore();
  if (!lastDeleted) return null;

  return createPortal(
    <div className="fixed undo-toast-pos z-50 w-[calc(100%-1.5rem)] max-w-sm">
      <div
        role="status"
        className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium shadow-xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-strong)',
        }}
      >
        <div className="min-w-0 truncate">
          Deleted <strong className="font-semibold">"{lastDeleted.label}"</strong>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={undoLastDelete}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition-opacity hover:opacity-85"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <RotateCcw className="w-3 h-3" /> Undo
          </button>
          <button
            onClick={clearLastDeleted}
            className="p-1 rounded transition-opacity hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Dismiss undo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
