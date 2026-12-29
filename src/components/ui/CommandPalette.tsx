import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Home,
  CheckSquare,
  CalendarCheck,
  Wallet,
  Users,
  BarChart3,
  Settings,
  ShieldCheck,
  Sun,
  Moon,
  Trophy,
  StickyNote,
} from 'lucide-react';
import type { NavTab } from '../../types/models';
import { useStore } from '../../context/StoreContext';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

export const CommandPalette: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
}> = ({ open, onClose, onNavigate }) => {
  const { isAdmin, data, updateSettings } = useStore();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform);
  const mod = isMac ? '⌘' : 'Ctrl+';

  const items: CommandItem[] = useMemo(() => {
    const navItems: CommandItem[] = [
      { id: 'home', label: 'Home', group: 'Navigate', shortcut: `${mod}1`, icon: Home, action: () => onNavigate('home') },
      { id: 'habits', label: 'Habits', group: 'Navigate', shortcut: `${mod}2`, icon: CheckSquare, action: () => onNavigate('habits') },
      { id: 'attendance', label: 'Attendance', group: 'Navigate', shortcut: `${mod}3`, icon: CalendarCheck, action: () => onNavigate('attendance') },
      { id: 'money', label: 'Personal Money', group: 'Navigate', shortcut: `${mod}4`, icon: Wallet, action: () => onNavigate('money') },
      { id: 'split', label: 'Split with Friends', group: 'Navigate', shortcut: `${mod}5`, icon: Users, action: () => onNavigate('split') },
      { id: 'notes', label: 'Private Notes', group: 'Navigate', shortcut: `${mod}6`, icon: StickyNote, action: () => onNavigate('notes') },
      { id: 'squad', label: 'Squad & Leaderboard', group: 'Navigate', shortcut: `${mod}7`, icon: Trophy, action: () => onNavigate('squad') },
      { id: 'reports', label: 'Reports', group: 'Navigate', shortcut: `${mod}8`, icon: BarChart3, action: () => onNavigate('reports') },
      { id: 'settings', label: 'Settings', group: 'Navigate', shortcut: `${mod}9`, icon: Settings, action: () => onNavigate('settings') },
    ];
    if (isAdmin) {
      navItems.push({
        id: 'admin',
        label: 'Admin Invite List',
        group: 'Navigate',
        shortcut: `${mod}0`,
        icon: ShieldCheck,
        action: () => onNavigate('admin'),
      });
    }
    const isDark = data.settings.theme === 'dark' || (data.settings.theme === 'system' && document.documentElement.classList.contains('dark'));
    navItems.push({
      id: 'theme',
      label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      group: 'System',
      icon: isDark ? Sun : Moon,
      action: () => updateSettings({ theme: isDark ? 'light' : 'dark' }),
    });
    return navItems;
  }, [isAdmin, mod, onNavigate, data.settings.theme, updateSettings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to a section or action..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:opacity-60"
            style={{ color: 'var(--text-primary)' }}
          />
          <kbd
            className="rounded px-1.5 py-0.5 text-[10px] font-mono"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--text-muted)' }}
          >
            ESC
          </kbd>
        </div>

        <div role="listbox" className="subtle-scroll max-h-80 p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No matching commands.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150"
                  style={{
                    backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                    color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                    {query.trim() && (
                      <span className="meta-label !text-[9px] px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-app)' }}>
                        {item.group}
                      </span>
                    )}
                  </span>
                  {item.shortcut && (
                    <kbd
                      className="text-[10px] font-mono tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {item.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
