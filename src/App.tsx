import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { getTabDirection, MOTION_EASE, MOTION_SPRING } from './lib/motion';
import { StoreProvider, useStore } from './context/StoreContext';
import { Layout } from './components/Layout';
import { AuthScreen } from './components/AuthScreen';
import { PinLock } from './components/PinLock';
import { HomePage } from './features/home/HomePage';

const HabitsPage = lazy(() => import('./features/habits/HabitsPage').then((m) => ({ default: m.HabitsPage })));
const AttendancePage = lazy(() => import('./features/attendance/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const MoneyPage = lazy(() => import('./features/money/MoneyPage').then((m) => ({ default: m.MoneyPage })));
const SplitPage = lazy(() => import('./features/split/SplitPage').then((m) => ({ default: m.SplitPage })));
const ReportsPage = lazy(() => import('./features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./features/admin/AdminPage').then((m) => ({ default: m.AdminPage })));
const SquadPage = lazy(() => import('./features/squad/SquadPage').then((m) => ({ default: m.SquadPage })));
const NotesPage = lazy(() => import('./features/notes/NotesPage').then((m) => ({ default: m.NotesPage })));
import { UndoToast } from './components/UndoToast';
import { XpFeedback } from './components/XpFeedback';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FormValidationGuard } from './components/FormValidationGuard';
import { CommandPalette } from './components/ui/CommandPalette';
import { ConfirmHost } from './components/ui/ConfirmModal';
import type { NavTab } from './types/models';

const SHORTCUTS: Record<string, NavTab> = {
  '1': 'home',
  '2': 'habits',
  '3': 'attendance',
  '4': 'money',
  '5': 'split',
  '6': 'notes',
  '7': 'squad',
  '8': 'reports',
  '9': 'settings',
  '0': 'admin',
};

const AppInner: React.FC = () => {
  const { authMode, isLocked, isAdmin } = useStore();
  const [tab, setTabState] = useState<NavTab>('home');
  const [direction, setDirection] = useState<1 | -1>(1);
  const scrollPositionsRef = useRef<Partial<Record<NavTab, number>>>({});
  const prevAuthRef = useRef(authMode);

  // Always land on Home when a user signs in
  useEffect(() => {
    if (prevAuthRef.current === 'signed-out' && (authMode === 'supabase' || authMode === 'local')) {
      setTabState('home');
    }
    prevAuthRef.current = authMode;
  }, [authMode]);

  const setTab = useCallback(
    (next: NavTab) => {
      const scroller = document.querySelector<HTMLElement>('main.overflow-y-auto, main .overflow-y-auto');
      if (scroller) {
        scrollPositionsRef.current[tab] = scroller.scrollTop;
      }
      setDirection(getTabDirection(tab, next));
      setTabState(next);
    },
    [tab]
  );

  useEffect(() => {
    const saved = scrollPositionsRef.current[tab] ?? 0;
    const raf = window.requestAnimationFrame(() => {
      const scroller = document.querySelector<HTMLElement>('main.overflow-y-auto, main .overflow-y-auto');
      if (scroller) scroller.scrollTop = saved;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [tab]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && SHORTCUTS[e.key]) {
        const mapped = SHORTCUTS[e.key];
        if (mapped === 'admin' && !isAdmin) return;
        e.preventDefault();
        setTab(mapped);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setShortcutsOpen(false);
        return;
      }
      const mapped = SHORTCUTS[e.key];
      if (mapped && (mapped !== 'admin' || isAdmin)) setTab(mapped);
    };
    window.addEventListener('keydown', onKeyDown);
    const onWheel = () => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement && el.type === 'number') {
        el.blur();
      }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [isAdmin]);

  if (authMode === 'loading') {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-sm"
        style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-muted)' }}
      >
        Loading DayLedger...
      </div>
    );
  }
  if (authMode === 'signed-out') return <AuthScreen />;
  if (isLocked) return <PinLock />;

  return (
    <MotionConfig reducedMotion="user">
    <Layout activeTab={tab} onSelectTab={setTab} onOpenPalette={() => setPaletteOpen(true)}>
      <motion.div
        key={tab}
        initial={{ opacity: 0, x: direction * 14, y: 4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{
          opacity: { duration: 0.16, ease: MOTION_EASE },
          default: MOTION_SPRING,
        }}
        className="pb-4 will-change-transform"
      >
        <Suspense
          fallback={
            <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Loading...
            </div>
          }
        >
          {tab === 'home' && <HomePage onNavigate={setTab} />}
          {tab === 'habits' && <HabitsPage />}
          {tab === 'attendance' && <AttendancePage />}
          {tab === 'money' && <MoneyPage />}
          {tab === 'split' && <SplitPage />}
          {tab === 'notes' && <NotesPage />}
          {tab === 'squad' && <SquadPage />}
          {tab === 'reports' && <ReportsPage />}
          {tab === 'settings' && <SettingsPage />}
          {tab === 'admin' && isAdmin && <AdminPage />}
        </Suspense>
      </motion.div>
      <UndoToast />
      <XpFeedback />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} isAdmin={isAdmin} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={setTab} />
      <ConfirmHost />
    </Layout>
    </MotionConfig>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppInner />
        <FormValidationGuard />
      </StoreProvider>
    </ErrorBoundary>
  );
}
