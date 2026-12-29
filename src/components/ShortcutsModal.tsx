import React from 'react';
import { X } from 'lucide-react';

export const ShortcutsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}> = ({ open, onClose, isAdmin }) => {
  if (!open) return null;
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform);
  const mod = isMac ? '⌘' : 'Ctrl+';

  const rows = [
    [`${mod}K`, 'Open Command Palette'],
    ['?', 'Toggle Keyboard Shortcuts'],
    ['Esc', 'Close active modal or dialog'],
    ['1', 'Home'],
    ['2', 'Habits'],
    ['3', 'Attendance'],
    ['4', 'Money'],
    ['5', 'Split with Friends'],
    ['6', 'Private Notes'],
    ['7', 'Squad & Leaderboard'],
    ['8', 'Reports'],
    ['9', 'Settings'],
    ...(isAdmin ? [['0', 'Admin (admin only)']] : []),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        className="w-full max-w-sm rounded-xl shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h2 className="text-sm font-semibold">Keyboard Shortcuts</h2>
          <button onClick={onClose} className="p-1" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-2 text-xs">
          {rows.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between py-1">
              <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
              <kbd
                className="font-mono text-[11px] rounded px-2 py-0.5 tabular-nums"
                style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}
              >
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
