import React, { useState } from 'react';
import {
  Home,
  CheckSquare,
  CalendarCheck,
  Wallet,
  Users,
  BarChart3,
  Settings,
  MoreHorizontal,
  WifiOff,
  ShieldCheck,
  RefreshCw,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Search,
  Trophy,
  Check,
  AlertTriangle,
  Plus,
  StickyNote,
  X,
} from 'lucide-react';
import type { NavTab } from '../types/models';
import { useStore } from '../context/StoreContext';
import { SquircleIcon, PASTEL_PALETTE } from './ui/SquircleIcon';
import { PixelMascot } from './ui/PixelMascot';
import { LevelsModal } from './LevelsModal';
import { computeLevelProgress } from '../lib/xp';
import { computeAttendanceStats } from '../lib/attendance';

const ALL_NAV: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  shortcut: string;
  color: string;
}> = [
  { id: 'home', label: 'Home', icon: Home, shortcut: '1', color: PASTEL_PALETTE.slate },
  { id: 'habits', label: 'Habits', icon: CheckSquare, shortcut: '2', color: PASTEL_PALETTE.lime },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck, shortcut: '3', color: PASTEL_PALETTE.blue },
  { id: 'money', label: 'Money', icon: Wallet, shortcut: '4', color: PASTEL_PALETTE.gold },
  { id: 'split', label: 'Split', icon: Users, shortcut: '5', color: PASTEL_PALETTE.violet },
  { id: 'notes', label: 'Notes', icon: StickyNote, shortcut: '6', color: PASTEL_PALETTE.magenta },
  { id: 'squad', label: 'Squad', icon: Trophy, shortcut: '7', color: PASTEL_PALETTE.rose },
  { id: 'reports', label: 'Reports', icon: BarChart3, shortcut: '8', color: PASTEL_PALETTE.sky },
  { id: 'settings', label: 'Settings', icon: Settings, shortcut: '9', color: PASTEL_PALETTE.mint },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, shortcut: '0', color: PASTEL_PALETTE.orange },
];

const MOBILE_PRIMARY: NavTab[] = ['home', 'habits', 'attendance', 'money'];
const MOBILE_MORE: NavTab[] = ['split', 'notes', 'squad', 'reports', 'settings', 'admin'];

export const Layout: React.FC<{
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenPalette?: () => void;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, onOpenPalette, children }) => {
  const { syncStatus, pendingSyncCount, isAdmin, data, updateSettings, upsertHabitLog, addNote } = useStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const [quickFocus, setQuickFocus] = useState('');
  const [focusSaved, setFocusSaved] = useState(false);

  const myTotalXp = data.xpEvents.reduce((s, e) => s + e.xp_amount, 0);
  const myLevel = computeLevelProgress(myTotalXp, data.xpLevels);

  const visibleNav = ALL_NAV.filter((item) => item.id !== 'admin' || isAdmin);
  const visibleMore = MOBILE_MORE.filter((id) => id !== 'admin' || isAdmin);
  const currentNav = ALL_NAV.find((n) => n.id === activeTab);

  const isDark =
    data.settings.theme === 'dark' ||
    (data.settings.theme === 'system' &&
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform);
  const paletteKey = isMac ? '⌘K' : 'Ctrl+K';

  const statusPill = (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
      style={{
        backgroundColor:
          syncStatus === 'offline'
            ? 'var(--status-warn-bg)'
            : syncStatus === 'syncing'
            ? 'var(--status-info-bg)'
            : 'var(--status-success-bg)',
        color:
          syncStatus === 'offline'
            ? 'var(--status-warn-text)'
            : syncStatus === 'syncing'
            ? 'var(--status-info-text)'
            : 'var(--status-success-text)',
        border: `1px solid ${
          syncStatus === 'offline'
            ? 'var(--status-warn-border)'
            : syncStatus === 'syncing'
            ? 'var(--status-info-border)'
            : 'var(--status-success-border)'
        }`,
      }}
    >
      {syncStatus === 'offline' ? (
        <WifiOff className="w-3 h-3" />
      ) : syncStatus === 'syncing' ? (
        <RefreshCw className="w-3 h-3 animate-spin" />
      ) : (
        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--status-ok)' }} />
      )}
      {syncStatus === 'offline' ? 'Offline' : syncStatus === 'syncing' ? 'Syncing' : 'Saved'}
    </span>
  );

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}>
      {/* Single Unified Desktop Header Bar (h-14 — toggle + centered pill nav + status/theme) */}
      <header
        className="hidden md:grid grid-cols-[1fr_auto_1fr] shrink-0 z-30 h-14 items-center gap-3 px-4 border-b"
        style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors duration-150 hover:opacity-80"
            style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
          <span className="text-[13px] font-medium tracking-[-0.01em] truncate">{currentNav?.label}</span>
        </div>

        {/* Centered Pill Nav */}
        <div
          className="inline-flex max-w-full items-center gap-0.5 rounded-full px-1.5 py-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
          }}
        >
          {visibleNav.slice(0, 8).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150"
                style={{
                  backgroundColor: active ? 'var(--pill-active-bg)' : 'transparent',
                  color: active ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
          {onOpenPalette && (
            <button
              onClick={onOpenPalette}
              className="ml-1 inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[10px] font-mono transition-colors duration-150 hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-app)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <Search className="w-3 h-3" /> {paletteKey}
            </button>
          )}
        </div>

        <div className="flex items-center justify-end gap-1.5">
          {statusPill}
          {isAdmin && (
            <button
              onClick={() => onSelectTab('admin')}
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors duration-150 hover:opacity-85"
              style={{
                backgroundColor: activeTab === 'admin' ? 'var(--pill-active-bg)' : 'var(--bg-surface)',
                color: activeTab === 'admin' ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
              title="Admin (admin only)"
              aria-label="Admin"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => onSelectTab('settings')}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors duration-150 hover:opacity-85"
            style={{
              backgroundColor: activeTab === 'settings' ? 'var(--pill-active-bg)' : 'var(--bg-surface)',
              color: activeTab === 'settings' ? 'var(--pill-active-text)' : 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="h-8 rounded-lg px-2.5 text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors duration-150 hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
            }}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {isDark ? 'Light' : 'Dark'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Collapsible Desktop Left Utility Rail */}
        <aside
          className={`hidden md:flex md:flex-col shrink-0 border-r h-full transition-[width] duration-200 ease-out ${
            collapsed ? 'w-16' : 'w-64'
          }`}
          style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
        >
          {/* Wordmark + Status Card */}
          <div className={`p-3 ${collapsed ? 'flex flex-col items-center gap-2' : 'space-y-3'}`}>
            {!collapsed ? (
              <>
                <div className="px-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.12em] font-mono uppercase">
                    DAYLEDGER
                  </span>
                  <span className="meta-label !text-[9px]">Private</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLevelsOpen(true)}
                  className="group relative w-full overflow-hidden text-left rounded-2xl p-3.5 space-y-3 transition-all duration-200 hover:-translate-y-[1px]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    boxShadow: 'var(--card-shadow)',
                  }}
                  title="Click to view all levels"
                >
                  <div className="flex items-center gap-3">
                    <PixelMascot size={40} variant="ledger" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-mono font-semibold tabular-nums text-[#0a0a0a] shrink-0"
                          style={{ backgroundColor: myLevel.badgeColor }}
                        >
                          LV {myLevel.level}
                        </span>
                        <span className="text-[11px] font-mono uppercase tracking-[0.08em] truncate" style={{ color: 'var(--text-secondary)' }}>
                          {myLevel.title}
                        </span>
                      </div>
                      <div className="text-sm font-semibold truncate mt-1 tracking-[-0.01em]">
                        {data.settings.display_name}
                      </div>
                    </div>
                  </div>

                  <div className="relative space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      <span>
                        {myLevel.isMax
                          ? 'MAX LEVEL'
                          : `${myLevel.currentInLevel} / ${myLevel.neededInLevel} XP`}
                      </span>
                      <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {Math.round(myLevel.fillPct)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-out"
                        style={{
                          width: `${Math.max(4, myLevel.fillPct)}%`,
                          backgroundColor: myLevel.badgeColor,
                        }}
                      />
                    </div>
                  </div>

                  <div
                    className="relative pt-2 border-t flex items-center justify-between text-[10px] font-mono tabular-nums"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <span className="group-hover:underline">View all levels</span>
                    <span>{myTotalXp.toLocaleString()} XP total</span>
                  </div>

                  {pendingSyncCount > 0 && (
                    <div className="relative text-[10px] font-mono tabular-nums" style={{ color: 'var(--status-warn-text)' }}>
                      {pendingSyncCount} queued to sync
                    </div>
                  )}
                </button>
              </>
            ) : (
              <PixelMascot size={30} variant="ledger" />
            )}
          </div>

          {/* Live Utility Rail Cards (hidden when collapsed) */}
          {!collapsed ? (
            <div className="subtle-scroll flex-1 space-y-2.5 px-3 pt-1 pb-3">
              {(() => {
                const today = new Date().toISOString().slice(0, 10);
                const monthPrefix = today.slice(0, 7);
                const activeHabits = data.habits.filter((h) => !h.archived && !h.deleted_at);
                const doneHabits = activeHabits.filter((h) => {
                  const l = data.habitLogs.find((x) => x.habit_id === h.id && x.log_date === today);
                  return l && l.status === 'done' && l.count >= h.target_count;
                }).length;
                const habitPct = activeHabits.length > 0 ? Math.round((doneHabits / activeHabits.length) * 100) : 0;

                const subs = data.subjects.filter((s) => !s.archived && !s.deleted_at);
                const subStats = subs.map((s) => {
                  const logs = data.attendanceLogs.filter(
                    (l) => l.subject_id === s.id && (l.status === 'present' || l.status === 'absent')
                  );
                  return computeAttendanceStats(
                    s.initial_attended + logs.filter((l) => l.status === 'present').length,
                    s.initial_total + logs.length,
                    s.target_pct
                  );
                });
                const attSum = subStats.reduce((a, b) => a + b.attended, 0);
                const totSum = subStats.reduce((a, b) => a + b.total, 0);
                const attPct = totSum > 0 ? Math.round((attSum / totSum) * 1000) / 10 : null;
                const lowCount = subStats.filter((x) => !x.isMeetingTarget).length;

                const spentToday = data.transactions
                  .filter((t) => !t.deleted_at && t.type === 'expense' && t.txn_date === today)
                  .reduce((s, t) => s + t.amount_paise, 0);
                const spentMonth = data.transactions
                  .filter((t) => !t.deleted_at && t.type === 'expense' && t.txn_date.startsWith(monthPrefix))
                  .reduce((s, t) => s + t.amount_paise, 0);
                const overallBudget = data.budgets.find((b) => b.month === `${monthPrefix}-01` && b.category_name === null);
                const budgetLeft = overallBudget ? overallBudget.limit_paise - spentMonth : null;

                return (
                  <>
                    {/* Habits Today — compact progress meter */}
                    <button
                      type="button"
                      onClick={() => onSelectTab('habits')}
                      className="w-full text-left rounded-xl p-3 space-y-2 transition-colors hover:opacity-90"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="meta-label !text-[9px]">Habits Today</span>
                        <span className="text-[11px] font-mono tabular-nums font-medium">
                          {doneHabits}/{activeHabits.length}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
                        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${habitPct}%`, backgroundColor: 'var(--status-ok)' }} />
                      </div>
                    </button>

                    {/* Attendance Pulse Card */}
                    <button
                      type="button"
                      onClick={() => onSelectTab('attendance')}
                      className="w-full text-left rounded-xl p-3 space-y-2 transition-colors hover:opacity-90"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="meta-label !text-[9px]">Attendance</span>
                        <span className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {attSum}/{totSum}
                        </span>
                      </div>
                      <div className="text-lg font-semibold tabular-nums leading-none">
                        {attPct === null ? '0%' : `${attPct}%`}
                      </div>
                      <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, attPct ?? 0)}%`,
                            backgroundColor: lowCount > 0 ? 'var(--status-err)' : 'var(--status-ok)',
                          }}
                        />
                      </div>
                      {lowCount > 0 ? (
                        <div className="flex items-center gap-1 text-[10px] font-medium" style={{ color: 'var(--status-danger-text)' }}>
                          <AlertTriangle className="w-3 h-3 shrink-0" /> {lowCount} subject(s) below target
                        </div>
                      ) : (
                        <div className="text-[10px]" style={{ color: 'var(--status-success-text)' }}>
                          All subjects on track
                        </div>
                      )}
                    </button>

                    {/* Spent Today + Budget Card */}
                    <button
                      type="button"
                      onClick={() => onSelectTab('money')}
                      className="w-full text-left rounded-xl p-3 space-y-1.5 transition-colors hover:opacity-90"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="meta-label !text-[9px]">Spent Today</span>
                        <Plus className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                      </div>
                      <div className="text-lg font-semibold tabular-nums leading-none">
                        ₹{(spentToday / 100).toLocaleString('en-IN')}
                      </div>
                      {budgetLeft !== null && (
                        <div
                          className="text-[10px] font-mono tabular-nums"
                          style={{ color: budgetLeft < 0 ? 'var(--status-danger-text)' : 'var(--text-muted)' }}
                        >
                          {budgetLeft >= 0
                            ? `₹${Math.round(budgetLeft / 100).toLocaleString('en-IN')} budget left`
                            : `Over by ₹${Math.round(-budgetLeft / 100).toLocaleString('en-IN')}`}
                        </div>
                      )}
                    </button>

                    {/* Today's Focus — saves directly to Notes as Quick Notes · <date> */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!quickFocus.trim()) return;
                        addNote({
                          title: `Quick Notes · ${today}`,
                          body: quickFocus.trim(),
                          category: 'Quick Notes',
                          color: PASTEL_PALETTE.gold,
                          pinned: true,
                        });
                        setQuickFocus('');
                        setFocusSaved(true);
                        setTimeout(() => setFocusSaved(false), 1800);
                      }}
                      className="rounded-xl p-3 space-y-2"
                      style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTab('notes')}
                        className="w-full flex items-center justify-between text-left"
                        title="Open Notes"
                      >
                        <span className="meta-label !text-[9px]">Today's Focus</span>
                        <span className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {today}
                        </span>
                      </button>
                      <textarea
                        rows={2}
                        value={quickFocus}
                        onChange={(e) => setQuickFocus(e.target.value)}
                        placeholder="Quick note for today..."
                        className="input resize-none py-2 px-2.5 text-xs leading-relaxed"
                      />
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] font-medium" style={{ color: 'var(--status-ok)' }}>
                          {focusSaved ? 'Saved to Notes' : ''}
                        </span>
                        <button
                          type="submit"
                          disabled={!quickFocus.trim()}
                          className="btn-primary py-1.5 px-3 text-xs rounded-lg"
                        >
                          Save Note
                        </button>
                      </div>
                    </form>
                  </>
                );
              })()}
            </div>
          ) : (
            <div className="flex-1" />
          )}

        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Mobile top header (safe-area aware) */}
          <header
            className="md:hidden shrink-0 z-20 flex items-center justify-between px-4 pb-3 pt-safe border-b"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2">
              <PixelMascot size={26} variant="ledger" />
              <span className="font-mono text-xs font-semibold tracking-[0.08em] uppercase">DayLedger</span>
            </div>
            <div className="flex items-center gap-2">
              {statusPill}
              <button
                onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
                className="h-7 w-7 rounded-md inline-flex items-center justify-center"
                style={{ border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
                aria-label="Toggle theme"
              >
                {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto subtle-scroll">
            <main className="w-full max-w-5xl mx-auto px-3.5 sm:px-6 md:px-8 py-5 sm:py-6 pb-28 md:pb-10">
              {children}
            </main>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t pb-safe backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 94%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_PRIMARY.map((tabId) => {
            const item = ALL_NAV.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                onClick={() => {
                  setMoreOpen(false);
                  onSelectTab(tabId);
                }}
                className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors"
                style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors"
            style={{
              color: MOBILE_MORE.includes(activeTab) || moreOpen ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <MoreHorizontal className="w-5 h-5" />
            More
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 flex flex-col justify-end"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="rounded-t-2xl p-4 pb-8 space-y-2 border-t"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="font-semibold text-sm">More</span>
              <button onClick={() => setMoreOpen(false)} className="p-2 -mr-1" style={{ color: 'var(--text-muted)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {visibleMore.map((tabId) => {
              const item = ALL_NAV.find((n) => n.id === tabId)!;
              const Icon = item.icon;
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  onClick={() => {
                    onSelectTab(tabId);
                    setMoreOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3.5 min-h-[48px] rounded-xl text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <SquircleIcon color={item.color} size="md">
                    <Icon />
                  </SquircleIcon>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <LevelsModal
        open={levelsOpen}
        onClose={() => setLevelsOpen(false)}
        totalXp={myTotalXp}
        levels={data.xpLevels}
        config={data.xpConfig}
      />
    </div>
  );
};
