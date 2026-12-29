import React, { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Layout } from './components/Layout';
import { AuthScreen } from './components/AuthScreen';
import { PinLock } from './components/PinLock';
import { HomePage } from './features/home/HomePage';
import { HabitsPage } from './features/habits/HabitsPage';
import { AttendancePage } from './features/attendance/AttendancePage';
import { MoneyPage } from './features/money/MoneyPage';
import { SplitPage } from './features/split/SplitPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { AdminPage } from './features/admin/AdminPage';
import { SquadPage } from './features/squad/SquadPage';
import { NotesPage } from './features/notes/NotesPage';
import { UndoToast } from './components/UndoToast';
import { XpFeedback } from './components/XpFeedback';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FormValidationGuard } from './components/FormValidationGuard';
import { CommandPalette } from './components/ui/CommandPalette';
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
  const [tab, setTab] = useState<NavTab>('home');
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
    return () => window.removeEventListener('keydown', onKeyDown);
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
    <Layout activeTab={tab} onSelectTab={setTab} onOpenPalette={() => setPaletteOpen(true)}>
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
      <UndoToast />
      <XpFeedback />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} isAdmin={isAdmin} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={setTab} />
    </Layout>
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
