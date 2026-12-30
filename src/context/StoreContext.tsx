import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import type {
  AllowedEmail,
  AppData,
  AttendanceLog,
  Budget,
  Challenge,
  TodoItem,
  GroupComment,
  GroupExpense,
  GroupMember,
  GroupReceipt,
  GroupSettlement,
  Habit,
  HabitLog,
  Loan,
  LoanRepayment,
  NoteItem,
  RecurringRule,
  SplitGroup,
  Subject,
  TimetableSlot,
  Transaction,
  TrashItem,
  UserSettings,
  XpActionType,
  XpConfig,
  XpEvent,
  XpLevel,
} from '../types/models';
import { createEmptyUserData, createSeedData, LOCAL_USER_ID } from '../data/seed';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  clearOfflineCache,
  loadCachedState,
  queueMutation,
  listQueuedMutations,
  removeQueuedMutation,
  saveCachedState,
} from '../lib/offline/db';
import { todayIso } from '../lib/dates';
import { canAddAllowedEmail, INVITE_ONLY_MESSAGE, normalizeEmail } from '../lib/userCap';
import {
  computeLevelProgress,
  DEFAULT_XP_CONFIG,
  DEFAULT_XP_LEVELS,
  isEligibleForXpDate,
  sumWeeklyXp,
} from '../lib/xp';

export type SyncStatus = 'saved' | 'syncing' | 'offline';

interface StoreContextValue {
  data: AppData;
  userId: string;
  userEmail: string | null;
  session: Session | null;
  authMode: 'loading' | 'signed-out' | 'supabase' | 'local';
  isOnline: boolean;
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  isAdmin: boolean;
  isLocked: boolean;
  unlockApp: () => void;
  signInWithGoogle: () => Promise<string | null>;
  signInWithEmailLink: (email: string, fullName?: string) => Promise<{ error: string | null }>;
  enterLocalMode: (name?: string) => void;
  signOut: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => void;
  // Habits
  addHabit: (h: Omit<Habit, 'id' | 'user_id' | 'created_at' | 'archived'>) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  upsertHabitLog: (log: Omit<HabitLog, 'id'>) => void;
  // Attendance
  addSubject: (s: Omit<Subject, 'id' | 'user_id' | 'archived'>) => void;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => void;
  deleteTimetableSlot: (id: string) => void;
  markAttendance: (log: Omit<AttendanceLog, 'id'>) => void;
  removeAttendanceLog: (subjectId: string, classDate: string, slotIndex?: number) => void;
  // Money
  addTransaction: (t: Omit<Transaction, 'id' | 'user_id' | 'created_at' | 'source_type'>) => void;
  deleteTransaction: (id: string) => void;
  upsertBudget: (b: Omit<Budget, 'id'>) => void;
  deleteBudget: (id: string) => void;
  addRecurringRule: (r: Omit<RecurringRule, 'id'>) => void;
  deleteRecurringRule: (id: string) => void;
  runRecurringRule: (id: string) => void;
  addLoan: (l: Omit<Loan, 'id' | 'repayments' | 'settled'>) => void;
  addLoanRepayment: (loanId: string, rep: Omit<LoanRepayment, 'id' | 'loan_id'>) => void;
  deleteLoan: (id: string) => void;
  // Notes (strictly private)
  addNote: (n: Omit<NoteItem, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  // Challenges (custom date range habit checklists)
  createChallenge: (title: string, startDate: string, endDate: string, initialRules?: string[]) => void;
  updateChallenge: (challengeId: string, patch: { title: string; start_date: string; end_date: string; rules?: string[] }) => void;
  addChallengeRule: (challengeId: string, label: string) => void;
  removeChallengeRule: (challengeId: string, ruleId: string) => void;
  setChallengeLog: (challengeId: string, dateIso: string, ruleId: string, status: 'done' | 'missed' | null) => void;
  deleteChallenge: (challengeId: string) => void;

  // To-Do List
  addTodo: (text: string, priority: 'low' | 'medium' | 'high', dueDate?: string) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  // Split
  createGroup: (name: string, kind: SplitGroup['kind']) => void;
  addGroupMember: (groupId: string, displayName: string, upiId?: string) => void;
  toggleSimplifyDebts: (groupId: string) => void;
  addGroupExpense: (groupId: string, exp: Omit<GroupExpense, 'id' | 'group_id' | 'created_by' | 'updated_at' | 'comments' | 'receipts'>) => void;
  deleteGroupExpense: (groupId: string, expenseId: string) => void;
  addGroupComment: (groupId: string, expenseId: string, authorMemberId: string, body: string) => void;
  addGroupReceipt: (groupId: string, expenseId: string, name: string, dataUrl: string) => void;
  addGroupSettlement: (groupId: string, st: Omit<GroupSettlement, 'id' | 'group_id' | 'created_by' | 'status'>) => void;
  respondGroupSettlement: (groupId: string, settlementId: string, status: 'confirmed' | 'rejected') => void;
  // Soft Delete Trash (30 days) + Undo Toast
  lastDeleted: TrashItem | null;
  clearLastDeleted: () => void;
  undoLastDelete: () => void;
  restoreTrashItem: (item: TrashItem) => void;
  purgeTrashItem: (item: TrashItem) => void;
  // Admin Invite List (max 30 users)
  addAllowedEmail: (email: string, note?: string) => Promise<string | null>;
  removeAllowedEmail: (email: string) => Promise<string | null>;
  // XP & Levels (completely separate from Split)
  floatingXp: { id: string; amount: number; label: string } | null;
  levelUpEvent: { level: number; title: string } | null;
  dismissLevelUp: () => void;
  setLeaderboardOptIn: (optIn: boolean) => void;
  updateXpConfig: (patch: Partial<XpConfig>) => void;
  updateXpLevelTitle: (level: number, title: string) => void;
  // Backup / Restore / Delete
  restoreBackup: (backup: AppData) => void;
  resetLocalData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authMode, setAuthMode] = useState<'loading' | 'signed-out' | 'supabase' | 'local'>('loading');
  const [data, setData] = useState<AppData>(() => createEmptyUserData());
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lastDeleted, setLastDeleted] = useState<TrashItem | null>(null);
  const [floatingXp, setFloatingXp] = useState<{ id: string; amount: number; label: string } | null>(null);
  const [levelUpEvent, setLevelUpEvent] = useState<{ level: number; title: string } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const xpTimerRef = useRef<number | null>(null);
  const initializedRef = useRef(false);

  const showFloatingXp = useCallback((amount: number, label: string) => {
    setFloatingXp({ id: crypto.randomUUID(), amount, label });
    if (xpTimerRef.current) window.clearTimeout(xpTimerRef.current);
    xpTimerRef.current = window.setTimeout(() => {
      setFloatingXp(null);
      xpTimerRef.current = null;
    }, 2400);
  }, []);

  const awardXp = useCallback(
    (actionType: XpActionType, sourceRefId: string, eventDate: string, amount: number, reason: string, dailyCap: number) => {
      if (amount <= 0 || !isEligibleForXpDate(eventDate)) return;
      setData((prev) => {
        const events = prev.xpEvents ?? [];
        const levels = prev.xpLevels ?? DEFAULT_XP_LEVELS;
        const already = events.some(
          (e) => e.action_type === actionType && e.source_ref_id === sourceRefId && e.event_date === eventDate
        );
        if (already) return prev;
        const countForDay = events.filter((e) => e.action_type === actionType && e.event_date === eventDate).length;
        if (countForDay >= dailyCap) return prev;

        const prevTotal = events.reduce((s, e) => s + e.xp_amount, 0);
        const prevLevel = computeLevelProgress(prevTotal, levels).level;

        const nextEvent: XpEvent = {
          id: crypto.randomUUID(),
          action_type: actionType,
          source_ref_id: sourceRefId,
          event_date: eventDate,
          xp_amount: amount,
          reason,
          created_at: new Date().toISOString(),
        };
        const nextEvents = [nextEvent, ...events];
        const nextTotal = prevTotal + amount;
        const nextProg = computeLevelProgress(nextTotal, levels);

        showFloatingXp(amount, reason);
        if (nextProg.level > prevLevel) {
          setLevelUpEvent({ level: nextProg.level, title: nextProg.title });
        }
        return { ...prev, xpEvents: nextEvents };
      });
    },
    [showFloatingXp]
  );

  const revokeXp = useCallback((actionType: XpActionType, sourceRefId: string, eventDate?: string) => {
    setData((prev) => ({
      ...prev,
      xpEvents: (prev.xpEvents ?? []).filter(
        (e) =>
          !(
            e.action_type === actionType &&
            e.source_ref_id === sourceRefId &&
            (eventDate ? e.event_date === eventDate : true)
          )
      ),
    }));
  }, []);

  const showUndoToast = useCallback((item: TrashItem) => {
    setLastDeleted(item);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setLastDeleted(null);
      undoTimerRef.current = null;
    }, 6000);
  }, []);

  const clearLastDeleted = useCallback(() => {
    setLastDeleted(null);
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  const userId = authMode === 'supabase' && session ? session.user.id : LOCAL_USER_ID;
  const userEmail = authMode === 'supabase' && session ? session.user.email ?? null : null;

  const isAdmin =
    authMode === 'local'
      ? true
      : Boolean(
          userEmail &&
            data.allowedEmails.some(
              (a) => normalizeEmail(a.email) === normalizeEmail(userEmail) && a.is_admin
            )
        );

  const syncStatus: SyncStatus = !isOnline ? 'offline' : isSyncing || pendingSyncCount > 0 ? 'syncing' : 'saved';

  const hydrateFromSupabase = useCallback(async (uid: string) => {
    if (!supabase) return;
    setIsSyncing(true);
    try {
      const [
        habitsRes,
        habitLogsRes,
        subjectsRes,
        timetableRes,
        attLogsRes,
        txnsRes,
        budgetsRes,
        recRes,
        loansRes,
        notesRes,
        challengesRes,
        todosRes,
        allowedRes,
      ] = await Promise.all([
        supabase.from('habits').select('*').is('deleted_at', null),
        supabase.from('habit_logs').select('*'),
        supabase.from('subjects').select('*').is('deleted_at', null),
        supabase.from('timetable_slots').select('*'),
        supabase.from('attendance_logs').select('*'),
        supabase.from('transactions').select('*').is('deleted_at', null),
        supabase.from('budgets').select('*').is('deleted_at', null),
        supabase.from('recurring_rules').select('*').is('deleted_at', null),
        supabase.from('loans').select('*, loan_repayments(*)').is('deleted_at', null),
        supabase.from('notes').select('*').is('deleted_at', null),
        supabase.from('challenges').select('*').is('deleted_at', null),
        supabase.from('todos').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
        supabase.from('allowed_emails').select('*').order('created_at', { ascending: true }),
      ]);

      setData((prev) => ({
        ...prev,
        habits: (habitsRes.data as Habit[]) ?? prev.habits,
        habitLogs: (habitLogsRes.data as HabitLog[]) ?? prev.habitLogs,
        subjects: (subjectsRes.data as Subject[]) ?? prev.subjects,
        timetable: (timetableRes.data as TimetableSlot[]) ?? prev.timetable,
        attendanceLogs: (attLogsRes.data as AttendanceLog[]) ?? prev.attendanceLogs,
        transactions: (txnsRes.data as Transaction[]) ?? prev.transactions,
        budgets: (budgetsRes.data as Budget[]) ?? prev.budgets,
        recurringRules: (recRes.data as RecurringRule[]) ?? prev.recurringRules,
        loans:
          ((loansRes.data as Array<Loan & { loan_repayments?: LoanRepayment[] }>) ?? []).map((l) => ({
            ...l,
            repayments: l.loan_repayments ?? [],
          })) || prev.loans,
        notes: (notesRes.data as NoteItem[]) ?? prev.notes,
        challenges: (challengesRes.data as Challenge[]) ?? prev.challenges,
        todos: (todosRes.data as TodoItem[]) ?? prev.todos ?? [],
        allowedEmails: (allowedRes.data as AllowedEmail[]) ?? prev.allowedEmails,
      }));
    } catch {
      // Fall back to IndexedDB cache silently while offline
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Flush offline outbox quickly in parallel; drop permanently invalid rows so UI never sticks on "Syncing"
  const flushOutbox = useCallback(async () => {
    if (!navigator.onLine || !supabase || authMode !== 'supabase') {
      const queued = await listQueuedMutations().catch(() => []);
      setPendingSyncCount(queued.length);
      return;
    }
    const queued = await listQueuedMutations();
    if (queued.length === 0) {
      setPendingSyncCount(0);
      return;
    }
    setIsSyncing(true);
    try {
      // Deduplicate queued mutations per (table, id) so rapid edits only send the latest state
      const latestByKey = new Map<string, (typeof queued)[number]>();
      const supersededIds: string[] = [];
      for (const m of queued) {
        const key = `${m.table}:${String(m.payload.id ?? '')}`;
        const prev = latestByKey.get(key);
        if (prev) supersededIds.push(prev.id);
        latestByKey.set(key, m);
      }
      if (supersededIds.length > 0) {
        await Promise.all(supersededIds.map((id) => removeQueuedMutation(id)));
      }
      const deduped = Array.from(latestByKey.values());

      await Promise.all(
        deduped.map(async (m) => {
          const { error } =
            m.op === 'upsert'
              ? await supabase!.from(m.table).upsert(m.payload, { onConflict: 'id' })
              : await supabase!
                  .from(m.table)
                  .update({ deleted_at: new Date().toISOString() })
                  .eq('id', String(m.payload.id));
          if (!error) {
            await removeQueuedMutation(m.id);
          } else {
            const code = error.code ?? '';
            // Drop permanently rejected schema/UUID/RLS mutations so the queue never deadlocks
            if (
              code.startsWith('22') ||
              code.startsWith('23') ||
              code.startsWith('42') ||
              code.startsWith('PGRST')
            ) {
              await removeQueuedMutation(m.id);
            }
          }
        })
      );
    } finally {
      const remaining = await listQueuedMutations().catch(() => []);
      setPendingSyncCount(remaining.length);
      setIsSyncing(false);
    }
  }, [authMode]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void flushOutbox();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    void flushOutbox();

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushOutbox]);

  // Boot auth session & IndexedDB cache
  useEffect(() => {
    let settled = false;
    const safetyTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        initializedRef.current = true;
        setAuthMode(localStorage.getItem('dayledger_local_mode') === '1' ? 'local' : 'signed-out');
      }
    }, 4000);

    const boot = async () => {
      try {
        if (isSupabaseConfigured && supabase) {
          // Subscribe BEFORE getSession() so OAuth callbacks (?code= or #access_token=) are never missed
          const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
            setSession(nextSession);
            if (nextSession) {
              settled = true;
              clearTimeout(safetyTimer);
              initializedRef.current = true;
              setAuthMode('supabase');
              void hydrateFromSupabase(nextSession.user.id);
            }
          });

          const hasOAuthParams =
            window.location.search.includes('code=') ||
            window.location.hash.includes('access_token=');

          const { data: sessData } = await supabase.auth.getSession();
          if (sessData.session) {
            setSession(sessData.session);
            setAuthMode('supabase');
            const cached = await loadCachedState(sessData.session.user.id).catch(() => null);
            if (cached) {
              setData({ ...cached, trash: cached.trash ?? [], allowedEmails: cached.allowedEmails ?? [] });
              if (cached.settings.pin_hash) setIsLocked(true);
            } else {
              const name =
                sessData.session.user.user_metadata?.full_name ??
                sessData.session.user.email?.split('@')[0] ??
                'Student';
              setData(createEmptyUserData(name));
            }
            void hydrateFromSupabase(sessData.session.user.id);
          } else if (hasOAuthParams) {
            // Wait briefly for Supabase to finish exchanging the OAuth code/token
            // instead of flashing the sign-in screen.
          } else if (localStorage.getItem('dayledger_local_mode') === '1') {
            const cached = await loadCachedState(LOCAL_USER_ID).catch(() => null);
            if (cached) {
              setData({ ...cached, trash: cached.trash ?? [], allowedEmails: cached.allowedEmails ?? [] });
              if (cached.settings.pin_hash) setIsLocked(true);
            }
            setAuthMode('local');
          } else {
            setAuthMode('signed-out');
          }

          if (!hasOAuthParams || sessData.session) {
            settled = true;
            clearTimeout(safetyTimer);
            initializedRef.current = true;
          }
          return () => listener.subscription.unsubscribe();
        } else {
          const cached = await loadCachedState(LOCAL_USER_ID).catch(() => null);
          if (cached) {
            setData({ ...cached, trash: cached.trash ?? [], allowedEmails: cached.allowedEmails ?? [] });
            if (cached.settings.pin_hash) setIsLocked(true);
            setAuthMode('local');
          } else {
            setAuthMode('signed-out');
          }
          settled = true;
          clearTimeout(safetyTimer);
          initializedRef.current = true;
        }
      } catch {
        settled = true;
        clearTimeout(safetyTimer);
        initializedRef.current = true;
        setAuthMode(localStorage.getItem('dayledger_local_mode') === '1' ? 'local' : 'signed-out');
      }
    };
    void boot();
    return () => clearTimeout(safetyTimer);
  }, [hydrateFromSupabase]);

  // Persist to IndexedDB whenever data changes
  useEffect(() => {
    if (!initializedRef.current) return;
    if (authMode === 'signed-out' || authMode === 'loading') return;
    void saveCachedState(userId, data);
  }, [data, userId, authMode]);

  // Auto-post due recurring rules (expense/income) and advance next_run_date safely
  useEffect(() => {
    if (!initializedRef.current) return;
    if (authMode === 'signed-out' || authMode === 'loading') return;
    const today = todayIso();
    const dueRules = (data.recurringRules ?? []).filter(
      (r) => r.active && r.next_run_date <= today
    );
    if (dueRules.length === 0) return;

    const advanceDate = (iso: string, cadence: string): string => {
      const [y, m, d] = iso.split('-').map(Number);
      const next = cadence === 'weekly' ? new Date(y, m - 1, d + 7) : new Date(y, m, d);
      return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
    };

    const newTxns: Transaction[] = [];
    const updatedRules = data.recurringRules.map((r) => {
      if (!r.active || r.next_run_date > today) return r;
      let nextDate = r.next_run_date;
      let guard = 0;
      while (nextDate <= today && guard < 12) {
        const txn: Transaction = {
          id: crypto.randomUUID(),
          user_id: userId,
          type: r.type,
          amount_paise: r.amount_paise,
          txn_date: nextDate,
          category_name: r.category_name,
          mode: r.mode,
          description: r.description || `${r.category_name} (Recurring)`,
          source_type: 'manual',
          source_ref_id: r.id,
          created_at: new Date().toISOString(),
        };
        newTxns.push(txn);
        nextDate = advanceDate(nextDate, r.cadence);
        guard += 1;
      }
      return { ...r, next_run_date: nextDate };
    });

    if (newTxns.length === 0) return;
    setData((prev) => ({
      ...prev,
      transactions: [...newTxns, ...prev.transactions],
      recurringRules: updatedRules,
    }));
    for (const t of newTxns) {
      void enqueueSync('transactions', 'upsert', t as unknown as Record<string, unknown>);
    }
    for (const r of updatedRules) {
      if (dueRules.some((d) => d.id === r.id)) {
        void enqueueSync('recurring_rules', 'upsert', r as unknown as Record<string, unknown>);
      }
    }
  }, [authMode, data.recurringRules, userId]);

  const applyTheme = useCallback((pref: UserSettings['theme']) => {
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark = pref === 'dark' || (pref === 'system' && prefersDark);
    root.classList.toggle('dark', useDark);
    root.classList.toggle('light', !useDark);
    root.setAttribute('data-theme', useDark ? 'dark' : 'light');
  }, []);

  // Apply theme (obsidian dark-first parity with light mode)
  useEffect(() => {
    applyTheme(data.settings.theme);
  }, [data.settings.theme, applyTheme]);

  const enqueueSync = useCallback(
    async (table: string, op: 'upsert' | 'delete', payload: Record<string, unknown>) => {
      if (authMode !== 'supabase') return;
      const mutation = {
        id: crypto.randomUUID(),
        idempotency_key: crypto.randomUUID(),
        table,
        op,
        payload: { ...payload, user_id: userId },
        created_at: new Date().toISOString(),
      };
      await queueMutation(mutation);
      const q = await listQueuedMutations();
      setPendingSyncCount(q.length);
      if (navigator.onLine && supabase) {
        setIsSyncing(true);
        try {
          const { error } =
            op === 'upsert'
              ? await supabase.from(table).upsert(mutation.payload, { onConflict: 'id' })
              : await supabase
                  .from(table)
                  .update({ deleted_at: new Date().toISOString() })
                  .eq('id', String(payload.id));
          if (!error) {
            await removeQueuedMutation(mutation.id);
          } else {
            const code = error.code ?? '';
            // Drop permanently rejected schema/UUID/RLS errors immediately so no user ever sticks on "Syncing"
            if (
              code.startsWith('22') ||
              code.startsWith('23') ||
              code.startsWith('42') ||
              code.startsWith('PGRST')
            ) {
              await removeQueuedMutation(mutation.id);
            }
          }
        } finally {
          const rem = await listQueuedMutations();
          setPendingSyncCount(rem.length);
          setIsSyncing(false);
        }
      }
    },
    [authMode, userId]
  );

  const signInWithGoogle = async (): Promise<string | null> => {
    if (!supabase) return 'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      if (error.message.toLowerCase().includes('invite') || error.message.toLowerCase().includes('database')) {
        return INVITE_ONLY_MESSAGE;
      }
      return error.message;
    }
    return null;
  };

  const signInWithEmailLink = async (email: string, fullName?: string): Promise<{ error: string | null }> => {
    if (!supabase) {
      return { error: 'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.' };
    }
    const cleanName = fullName?.trim();
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizeEmail(email),
      options: {
        emailRedirectTo: window.location.origin,
        data: cleanName ? { full_name: cleanName } : undefined,
      },
    });
    if (error) {
      if (error.message.toLowerCase().includes('invite') || error.message.toLowerCase().includes('database') || error.message.toLowerCase().includes('signup')) {
        return { error: INVITE_ONLY_MESSAGE };
      }
      return { error: error.message };
    }
    return { error: null };
  };

  const enterLocalMode = (name?: string) => {
    localStorage.setItem('dayledger_local_mode', '1');
    setData(createSeedData(name?.trim() || 'Student'));
    setAuthMode('local');
  };

  const signOut = async () => {
    if (supabase && authMode === 'supabase') {
      await supabase.auth.signOut();
    }
    await clearOfflineCache();
    setSession(null);
    setData(createSeedData());
    setIsLocked(false);
    setPendingSyncCount(0);
    setAuthMode('signed-out');
  };

  const updateSettings = (patch: Partial<UserSettings>) => {
    if (patch.theme) applyTheme(patch.theme);
    setData((prev) => {
      const next = { ...prev.settings, ...patch };
      void enqueueSync('user_settings', 'upsert', {
        theme: next.theme,
        currency: next.currency,
        week_start: next.week_start,
        pin_hash: next.pin_hash,
        pin_salt: next.pin_salt,
        notify_classes: next.notify_classes,
        notify_habits: next.notify_habits,
        notify_budgets: next.notify_budgets,
        notify_dues: next.notify_dues,
      });
      return { ...prev, settings: next };
    });
  };

  // --- Habits (soft delete) ---
  const addHabit = (h: Omit<Habit, 'id' | 'user_id' | 'created_at' | 'archived'>) => {
    const habit: Habit = {
      ...h,
      id: crypto.randomUUID(),
      user_id: userId,
      archived: false,
      deleted_at: null,
      created_at: todayIso(),
    };
    setData((prev) => ({ ...prev, habits: [habit, ...prev.habits] }));
    void enqueueSync('habits', 'upsert', habit as unknown as Record<string, unknown>);
  };

  const updateHabit = (id: string, patch: Partial<Habit>) => {
    setData((prev) => {
      const nextHabits = prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h));
      const updated = nextHabits.find((h) => h.id === id);
      if (updated) void enqueueSync('habits', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, habits: nextHabits };
    });
  };

  const deleteHabit = (id: string) => {
    const deletedAt = new Date().toISOString();
    const target = data.habits.find((h) => h.id === id);
    if (!target) return;
    const item: TrashItem = { id, entity: 'habit', label: target.name, deleted_at: deletedAt };
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, deleted_at: deletedAt } : h)),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('habits', 'delete', { id });
  };

  const upsertHabitLog = (log: Omit<HabitLog, 'id'>) => {
    // Only today's habit status can be edited; past/future days are locked
    if (log.log_date !== todayIso()) return;
    const cfg = data.xpConfig ?? DEFAULT_XP_CONFIG;
    const habit = data.habits.find((h) => h.id === log.habit_id);
    const isCompleted = habit && log.status === 'done' && log.count >= habit.target_count;
    setData((prev) => {
      const idx = prev.habitLogs.findIndex((l) => l.habit_id === log.habit_id && l.log_date === log.log_date);
      let saved: HabitLog;
      let nextLogs: HabitLog[];
      if (idx >= 0) {
        saved = { ...prev.habitLogs[idx], ...log };
        nextLogs = [...prev.habitLogs];
        nextLogs[idx] = saved;
      } else {
        saved = { ...log, id: crypto.randomUUID() };
        nextLogs = [...prev.habitLogs, saved];
      }
      void enqueueSync('habit_logs', 'upsert', saved as unknown as Record<string, unknown>);
      return { ...prev, habitLogs: nextLogs };
    });

    if (habit) {
      if (isCompleted) {
        awardXp('habit', habit.id, log.log_date, cfg.habit_xp, `Habit: ${habit.name}`, cfg.habit_daily_cap);
        // Check all-habits-completed bonus (minimum 3 habits)
        const activeHabits = data.habits.filter((h) => !h.archived && !h.deleted_at);
        if (activeHabits.length >= cfg.all_habits_min_count) {
          const doneCount = activeHabits.filter((h) => {
            if (h.id === log.habit_id) return true;
            const hl = data.habitLogs.find((x) => x.habit_id === h.id && x.log_date === log.log_date);
            return hl && hl.status === 'done' && hl.count >= h.target_count;
          }).length;
          if (doneCount === activeHabits.length) {
            awardXp('all_habits_bonus', `all-${log.log_date}`, log.log_date, cfg.all_habits_bonus_xp, 'All daily habits done!', 1);
          }
        }
      } else {
        revokeXp('habit', habit.id, log.log_date);
        revokeXp('all_habits_bonus', `all-${log.log_date}`, log.log_date);
      }
    }
  };

  // --- Attendance (soft delete on subjects) ---
  const addSubject = (s: Omit<Subject, 'id' | 'user_id' | 'archived'>) => {
    const subj: Subject = { ...s, id: crypto.randomUUID(), user_id: userId, archived: false, deleted_at: null };
    setData((prev) => ({ ...prev, subjects: [...prev.subjects, subj] }));
    void enqueueSync('subjects', 'upsert', subj as unknown as Record<string, unknown>);
  };

  const updateSubject = (id: string, patch: Partial<Subject>) => {
    setData((prev) => {
      const next = prev.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s));
      const updated = next.find((s) => s.id === id);
      if (updated) void enqueueSync('subjects', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, subjects: next };
    });
  };

  const deleteSubject = (id: string) => {
    const deletedAt = new Date().toISOString();
    const target = data.subjects.find((s) => s.id === id);
    if (!target) return;
    const item: TrashItem = { id, entity: 'subject', label: target.name, deleted_at: deletedAt };
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, deleted_at: deletedAt } : s)),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('subjects', 'delete', { id });
  };

  const addTimetableSlot = (slot: Omit<TimetableSlot, 'id'>) => {
    const full: TimetableSlot = { ...slot, id: crypto.randomUUID() };
    setData((prev) => ({ ...prev, timetable: [...prev.timetable, full] }));
    void enqueueSync('timetable_slots', 'upsert', full as unknown as Record<string, unknown>);
  };

  const deleteTimetableSlot = (id: string) => {
    setData((prev) => ({ ...prev, timetable: prev.timetable.filter((t) => t.id !== id) }));
  };

  const markAttendance = (log: Omit<AttendanceLog, 'id'>) => {
    const cfg = data.xpConfig ?? DEFAULT_XP_CONFIG;
    const refId = `${log.subject_id}:${log.class_date}:${log.slot_index}`;
    setData((prev) => {
      const idx = prev.attendanceLogs.findIndex(
        (l) => l.subject_id === log.subject_id && l.class_date === log.class_date && l.slot_index === log.slot_index
      );
      let saved: AttendanceLog;
      let next: AttendanceLog[];
      if (idx >= 0) {
        saved = { ...prev.attendanceLogs[idx], ...log };
        next = [...prev.attendanceLogs];
        next[idx] = saved;
      } else {
        saved = { ...log, id: crypto.randomUUID() };
        next = [...prev.attendanceLogs, saved];
      }
      void enqueueSync('attendance_logs', 'upsert', saved as unknown as Record<string, unknown>);
      return { ...prev, attendanceLogs: next };
    });
    if (log.status === 'present') {
      const subName = data.subjects.find((s) => s.id === log.subject_id)?.name ?? 'Class';
      awardXp('class', refId, log.class_date, cfg.class_xp, `Attended ${subName}`, cfg.class_daily_cap);
    } else {
      revokeXp('class', refId, log.class_date);
    }
  };

  const removeAttendanceLog = (subjectId: string, classDate: string, slotIndex = 1) => {
    revokeXp('class', `${subjectId}:${classDate}:${slotIndex}`, classDate);
    setData((prev) => ({
      ...prev,
      attendanceLogs: prev.attendanceLogs.filter(
        (l) => !(l.subject_id === subjectId && l.class_date === classDate && l.slot_index === slotIndex)
      ),
    }));
  };

  // --- Money (soft delete; manual expenses earn XP, split-synced expenses NEVER earn XP) ---
  const addTransaction = (t: Omit<Transaction, 'id' | 'user_id' | 'created_at' | 'source_type'>) => {
    const cfg = data.xpConfig ?? DEFAULT_XP_CONFIG;
    const txn: Transaction = {
      ...t,
      id: crypto.randomUUID(),
      user_id: userId,
      source_type: 'manual',
      deleted_at: null,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, transactions: [txn, ...prev.transactions] }));
    void enqueueSync('transactions', 'upsert', txn as unknown as Record<string, unknown>);
    if (txn.type === 'expense') {
      awardXp('expense', txn.id, txn.txn_date, cfg.expense_xp, 'Logged personal expense', cfg.expense_daily_cap);
    }
  };

  const deleteTransaction = (id: string) => {
    const deletedAt = new Date().toISOString();
    const target = data.transactions.find((t) => t.id === id);
    if (!target) return;
    if (target.source_type !== 'group_split') {
      revokeXp('expense', id);
    }
    const item: TrashItem = {
      id,
      entity: 'transaction',
      label: `${target.description || target.category_name}`,
      deleted_at: deletedAt,
    };
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, deleted_at: deletedAt } : t)),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('transactions', 'delete', { id });
  };

  const upsertBudget = (b: Omit<Budget, 'id'>) => {
    setData((prev) => {
      const idx = prev.budgets.findIndex((x) => x.month === b.month && x.category_name === b.category_name);
      if (idx >= 0) {
        const next = [...prev.budgets];
        next[idx] = { ...next[idx], limit_paise: b.limit_paise };
        void enqueueSync('budgets', 'upsert', next[idx] as unknown as Record<string, unknown>);
        return { ...prev, budgets: next };
      }
      const created: Budget = { ...b, id: crypto.randomUUID() };
      void enqueueSync('budgets', 'upsert', created as unknown as Record<string, unknown>);
      return { ...prev, budgets: [...prev.budgets, created] };
    });
  };

  const deleteBudget = (id: string) => {
    setData((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }));
    void enqueueSync('budgets', 'delete', { id });
  };

  const addRecurringRule = (r: Omit<RecurringRule, 'id'>) => {
    const full: RecurringRule = { ...r, id: crypto.randomUUID() };
    setData((prev) => ({ ...prev, recurringRules: [full, ...prev.recurringRules] }));
    void enqueueSync('recurring_rules', 'upsert', full as unknown as Record<string, unknown>);
  };

  const deleteRecurringRule = (id: string) => {
    setData((prev) => ({ ...prev, recurringRules: prev.recurringRules.filter((r) => r.id !== id) }));
    void enqueueSync('recurring_rules', 'delete', { id });
  };

  const runRecurringRule = (id: string) => {
    setData((prev) => {
      const rule = prev.recurringRules.find((r) => r.id === id);
      if (!rule) return prev;
      const txn: Transaction = {
        id: crypto.randomUUID(),
        user_id: userId,
        type: rule.type,
        amount_paise: rule.amount_paise,
        txn_date: todayIso(),
        category_name: rule.category_name,
        mode: rule.mode,
        description: rule.description,
        source_type: 'recurring',
        source_ref_id: rule.id,
        deleted_at: null,
        created_at: new Date().toISOString(),
      };
      void enqueueSync('transactions', 'upsert', txn as unknown as Record<string, unknown>);
      return { ...prev, transactions: [txn, ...prev.transactions] };
    });
  };

  const addLoan = (l: Omit<Loan, 'id' | 'repayments' | 'settled'>) => {
    const loan: Loan = { ...l, id: crypto.randomUUID(), settled: false, deleted_at: null, repayments: [] };
    setData((prev) => ({ ...prev, loans: [loan, ...prev.loans] }));
    void enqueueSync('loans', 'upsert', {
      id: loan.id,
      direction: loan.direction,
      person_name: loan.person_name,
      principal_paise: loan.principal_paise,
      loan_date: loan.loan_date,
      due_date: loan.due_date,
      note: loan.note,
      settled: false,
    });
  };

  const addLoanRepayment = (loanId: string, rep: Omit<LoanRepayment, 'id' | 'loan_id'>) => {
    const full: LoanRepayment = { ...rep, id: crypto.randomUUID(), loan_id: loanId };
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        const repayments = [...l.repayments, full];
        const repaid = repayments.reduce((s, r) => s + r.amount_paise, 0);
        return { ...l, repayments, settled: repaid >= l.principal_paise };
      }),
    }));
    void enqueueSync('loan_repayments', 'upsert', full as unknown as Record<string, unknown>);
  };

  const deleteLoan = (id: string) => {
    const deletedAt = new Date().toISOString();
    const target = data.loans.find((l) => l.id === id);
    if (!target) return;
    const item: TrashItem = { id, entity: 'loan', label: `${target.person_name} (${target.direction})`, deleted_at: deletedAt };
    setData((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === id ? { ...l, deleted_at: deletedAt } : l)),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('loans', 'delete', { id });
  };

  const undoLastDelete = () => {
    if (!lastDeleted) return;
    restoreTrashItem(lastDeleted);
    clearLastDeleted();
  };

  // --- Soft Delete Trash Restore / Purge ---
  const restoreTrashItem = (item: TrashItem) => {
    setData((prev) => ({
      ...prev,
      trash: prev.trash.filter((t) => t.id !== item.id),
      habits:
        item.entity === 'habit' ? prev.habits.map((h) => (h.id === item.id ? { ...h, deleted_at: null } : h)) : prev.habits,
      subjects:
        item.entity === 'subject' ? prev.subjects.map((s) => (s.id === item.id ? { ...s, deleted_at: null } : s)) : prev.subjects,
      transactions:
        item.entity === 'transaction'
          ? prev.transactions.map((t) => (t.id === item.id ? { ...t, deleted_at: null } : t))
          : prev.transactions,
      loans:
        item.entity === 'loan' ? prev.loans.map((l) => (l.id === item.id ? { ...l, deleted_at: null } : l)) : prev.loans,
      notes:
        item.entity === 'note' ? (prev.notes ?? []).map((n) => (n.id === item.id ? { ...n, deleted_at: null } : n)) : prev.notes ?? [],
      challenges:
        item.entity === 'challenge' && item.snapshot
          ? [item.snapshot as Challenge, ...(prev.challenges ?? []).filter((c) => c.id !== item.id)]
          : prev.challenges ?? [],
      todos:
        item.entity === 'todo' && item.snapshot
          ? [item.snapshot as TodoItem, ...(prev.todos ?? []).filter((t) => t.id !== item.id)]
          : prev.todos ?? [],
    }));
    const tableMap = {
      habit: 'habits',
      subject: 'subjects',
      transaction: 'transactions',
      loan: 'loans',
      note: 'notes',
      challenge: 'challenges',
      todo: 'todos',
    } as const;
    const payload = item.snapshot
      ? { ...(item.snapshot as Record<string, unknown>), deleted_at: null }
      : { id: item.id, deleted_at: null };
    void enqueueSync(tableMap[item.entity], 'upsert', payload);
  };

  const purgeTrashItem = (item: TrashItem) => {
    setData((prev) => ({
      ...prev,
      trash: prev.trash.filter((t) => t.id !== item.id),
      habits: item.entity === 'habit' ? prev.habits.filter((h) => h.id !== item.id) : prev.habits,
      subjects: item.entity === 'subject' ? prev.subjects.filter((s) => s.id !== item.id) : prev.subjects,
      transactions: item.entity === 'transaction' ? prev.transactions.filter((t) => t.id !== item.id) : prev.transactions,
      loans: item.entity === 'loan' ? prev.loans.filter((l) => l.id !== item.id) : prev.loans,
      notes: item.entity === 'note' ? (prev.notes ?? []).filter((n) => n.id !== item.id) : prev.notes ?? [],
    }));
  };

  // --- Notes (strictly private, soft delete + 10s undo) ---
  const addNote = (n: Omit<NoteItem, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => {
    const now = new Date().toISOString();
    const note: NoteItem = {
      ...n,
      id: crypto.randomUUID(),
      user_id: userId,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };
    setData((prev) => ({ ...prev, notes: [note, ...(prev.notes ?? [])] }));
    void enqueueSync('notes', 'upsert', note as unknown as Record<string, unknown>);
  };

  const updateNote = (id: string, patch: Partial<NoteItem>) => {
    const now = new Date().toISOString();
    setData((prev) => {
      const next = (prev.notes ?? []).map((n) => (n.id === id ? { ...n, ...patch, updated_at: now } : n));
      const updated = next.find((n) => n.id === id);
      if (updated) void enqueueSync('notes', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, notes: next };
    });
  };

  const deleteNote = (id: string) => {
    const deletedAt = new Date().toISOString();
    const target = (data.notes ?? []).find((n) => n.id === id);
    if (!target) return;
    const item: TrashItem = { id, entity: 'note', label: target.title || 'Untitled note', deleted_at: deletedAt };
    setData((prev) => ({
      ...prev,
      notes: (prev.notes ?? []).map((n) => (n.id === id ? { ...n, deleted_at: deletedAt } : n)),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('notes', 'delete', { id });
  };

  // --- Challenges (custom date range habit checklists) ---
  const createChallenge = (title: string, startDate: string, endDate: string, initialRules: string[] = []) => {
    const start = startDate <= endDate ? startDate : endDate;
    const end = endDate >= startDate ? endDate : startDate;
    const ch: Challenge = {
      id: crypto.randomUUID(),
      title: title.trim(),
      start_date: start,
      end_date: end,
      rules: initialRules
        .map((r) => r.trim())
        .filter(Boolean)
        .map((label) => ({ id: crypto.randomUUID(), label })),
      logs: {},
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, challenges: [ch, ...(prev.challenges ?? [])] }));
    void enqueueSync('challenges', 'upsert', ch as unknown as Record<string, unknown>);
  };

  const updateChallenge = (
    challengeId: string,
    patch: { title: string; start_date: string; end_date: string; rules?: string[] }
  ) => {
    const cleanTitle = patch.title.trim();
    if (!cleanTitle) return;
    setData((prev) => {
      const next = (prev.challenges ?? []).map((c) => {
        if (c.id !== challengeId) return c;
        let nextRules = c.rules;
        if (patch.rules) {
          const byLabel = new Map(c.rules.map((r) => [r.label.toLowerCase(), r]));
          nextRules = patch.rules
            .map((l) => l.trim())
            .filter(Boolean)
            .map((label) => byLabel.get(label.toLowerCase()) ?? { id: crypto.randomUUID(), label });
        }
        return {
          ...c,
          title: cleanTitle,
          start_date: patch.start_date,
          end_date: patch.end_date,
          rules: nextRules,
        };
      });
      const updated = next.find((c) => c.id === challengeId);
      if (updated) void enqueueSync('challenges', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, challenges: next };
    });
  };

  const addChallengeRule = (challengeId: string, label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setData((prev) => {
      const next = (prev.challenges ?? []).map((c) =>
        c.id !== challengeId
          ? c
          : { ...c, rules: [...c.rules, { id: crypto.randomUUID(), label: clean }] }
      );
      const updated = next.find((c) => c.id === challengeId);
      if (updated) void enqueueSync('challenges', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, challenges: next };
    });
  };

  const removeChallengeRule = (challengeId: string, ruleId: string) => {
    setData((prev) => {
      const next = (prev.challenges ?? []).map((c) =>
        c.id !== challengeId
          ? c
          : { ...c, rules: c.rules.filter((r) => r.id !== ruleId) }
      );
      const updated = next.find((c) => c.id === challengeId);
      if (updated) void enqueueSync('challenges', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, challenges: next };
    });
  };

  const setChallengeLog = (
    challengeId: string,
    dateIso: string,
    ruleId: string,
    status: 'done' | 'missed' | null
  ) => {
    // Only today's challenge status can be edited; past/future days are locked
    if (dateIso !== todayIso()) return;
    setData((prev) => {
      const next = (prev.challenges ?? []).map((c) => {
        if (c.id !== challengeId) return c;
        const dayLogs = { ...(c.logs[dateIso] ?? {}) };
        if (status === null) delete dayLogs[ruleId];
        else dayLogs[ruleId] = status;
        return { ...c, logs: { ...c.logs, [dateIso]: dayLogs } };
      });
      const updated = next.find((c) => c.id === challengeId);
      if (updated) void enqueueSync('challenges', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, challenges: next };
    });
  };

  const deleteChallenge = (challengeId: string) => {
    const target = (data.challenges ?? []).find((c) => c.id === challengeId);
    if (!target) return;
    const item: TrashItem = {
      id: challengeId,
      entity: 'challenge',
      label: target.title,
      deleted_at: new Date().toISOString(),
      snapshot: target,
    };
    setData((prev) => ({
      ...prev,
      challenges: (prev.challenges ?? []).filter((c) => c.id !== challengeId),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('challenges', 'delete', { id: challengeId });
  };

  // --- To-Do List (synced to Supabase public.todos) ---
  const addTodo = (text: string, priority: 'low' | 'medium' | 'high', dueDate?: string) => {
    const clean = text.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    const item: TodoItem = {
      id: crypto.randomUUID(),
      text: clean,
      done: false,
      priority,
      due_date: dueDate || null,
      created_at: now,
      updated_at: now,
    };
    setData((prev) => ({ ...prev, todos: [item, ...(prev.todos ?? [])] }));
    void enqueueSync('todos', 'upsert', item as unknown as Record<string, unknown>);
  };

  const toggleTodo = (id: string) => {
    const now = new Date().toISOString();
    setData((prev) => {
      const next = (prev.todos ?? []).map((t) =>
        t.id === id ? { ...t, done: !t.done, updated_at: now } : t
      );
      const updated = next.find((t) => t.id === id);
      if (updated) void enqueueSync('todos', 'upsert', updated as unknown as Record<string, unknown>);
      return { ...prev, todos: next };
    });
  };

  const deleteTodo = (id: string) => {
    const target = (data.todos ?? []).find((t) => t.id === id);
    if (!target) return;
    const item: TrashItem = {
      id,
      entity: 'todo',
      label: target.text,
      deleted_at: new Date().toISOString(),
      snapshot: target,
    };
    setData((prev) => ({
      ...prev,
      todos: (prev.todos ?? []).filter((t) => t.id !== id),
      trash: [item, ...prev.trash],
    }));
    showUndoToast(item);
    void enqueueSync('todos', 'delete', { id });
  };

  // --- Admin Invite List (capped at 30) ---
  const addAllowedEmail = async (email: string, note?: string): Promise<string | null> => {
    const check = canAddAllowedEmail(
      data.allowedEmails.map((a) => a.email),
      email
    );
    if (!check.allowed) return check.message ?? 'Cannot add email';

    const normalized = normalizeEmail(email);
    const entry: AllowedEmail = {
      email: normalized,
      is_admin: false,
      note: note?.trim() || undefined,
      created_at: new Date().toISOString(),
    };

    if (authMode === 'supabase' && supabase) {
      const { error } = await supabase.from('allowed_emails').insert({
        email: normalized,
        is_admin: false,
        note: entry.note ?? null,
        invited_by: userId,
      });
      if (error) return error.message;
    }

    setData((prev) => ({ ...prev, allowedEmails: [...prev.allowedEmails, entry] }));
    return null;
  };

  const removeAllowedEmail = async (email: string): Promise<string | null> => {
    const normalized = normalizeEmail(email);
    const target = data.allowedEmails.find((a) => normalizeEmail(a.email) === normalized);
    if (target?.is_admin && data.allowedEmails.filter((a) => a.is_admin).length <= 1) {
      return 'Cannot remove the last admin.';
    }

    if (authMode === 'supabase' && supabase) {
      const { error } = await supabase.from('allowed_emails').delete().eq('email', normalized);
      if (error) return error.message;
    }

    setData((prev) => ({
      ...prev,
      allowedEmails: prev.allowedEmails.filter((a) => normalizeEmail(a.email) !== normalized),
    }));
    return null;
  };

  // --- Split ---
  const createGroup = (name: string, kind: SplitGroup['kind']) => {
    const gid = crypto.randomUUID();
    const myMember: GroupMember = {
      id: crypto.randomUUID(),
      group_id: gid,
      user_id: userId,
      display_name: data.settings.display_name || 'Me',
      role: 'admin',
    };
    const group: SplitGroup = {
      id: gid,
      name,
      kind,
      currency: data.settings.currency,
      simplify_debts: true,
      invite_token: crypto.randomUUID().slice(0, 12),
      members: [myMember],
      expenses: [],
      settlements: [],
      activity: [
        {
          id: crypto.randomUUID(),
          group_id: gid,
          actor_name: myMember.display_name,
          action: 'group.created',
          summary: `${myMember.display_name} created "${name}"`,
          created_at: new Date().toISOString(),
        },
      ],
    };
    setData((prev) => ({ ...prev, groups: [group, ...prev.groups] }));
  };

  const addGroupMember = (groupId: string, displayName: string, upiId?: string) => {
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => {
        if (g.id !== groupId) return g;
        const member: GroupMember = {
          id: crypto.randomUUID(),
          group_id: groupId,
          user_id: null,
          display_name: displayName,
          upi_id: upiId || undefined,
          role: 'member',
        };
        return {
          ...g,
          members: [...g.members, member],
          activity: [
            {
              id: crypto.randomUUID(),
              group_id: groupId,
              actor_name: data.settings.display_name,
              action: 'member.added',
              summary: `Added ${displayName} to group`,
              created_at: new Date().toISOString(),
            },
            ...g.activity,
          ],
        };
      }),
    }));
  };

  const toggleSimplifyDebts = (groupId: string) => {
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? { ...g, simplify_debts: !g.simplify_debts } : g)),
    }));
  };

  const addGroupExpense = (
    groupId: string,
    exp: Omit<GroupExpense, 'id' | 'group_id' | 'created_by' | 'updated_at' | 'comments' | 'receipts'>
  ) => {
    const expId = crypto.randomUUID();
    setData((prev) => {
      const targetGroup = prev.groups.find((g) => g.id === groupId);
      if (!targetGroup) return prev;
      const myMember = targetGroup.members.find((m) => m.user_id === userId);
      const myShare = myMember ? exp.shares.find((s) => s.member_id === myMember.id)?.share_paise ?? 0 : 0;

      const fullExp: GroupExpense = {
        ...exp,
        id: expId,
        group_id: groupId,
        created_by: userId,
        updated_at: new Date().toISOString(),
        comments: [],
        receipts: [],
      };

      let nextTransactions = prev.transactions.filter(
        (t) => !(t.source_type === 'group_split' && t.source_ref_id === expId)
      );
      if (myShare > 0) {
        const shareTxn: Transaction = {
          id: crypto.randomUUID(),
          user_id: userId,
          type: 'expense',
          amount_paise: myShare,
          txn_date: exp.expense_date,
          category_name: exp.category_name,
          mode: 'upi',
          description: `${exp.description} (${targetGroup.name} share)`,
          note: exp.note,
          source_type: 'group_split',
          source_ref_id: expId,
          deleted_at: null,
          created_at: new Date().toISOString(),
        };
        nextTransactions = [shareTxn, ...nextTransactions];
        void enqueueSync('transactions', 'upsert', shareTxn as unknown as Record<string, unknown>);
      }

      return {
        ...prev,
        transactions: nextTransactions,
        groups: prev.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                expenses: [fullExp, ...g.expenses],
                activity: [
                  {
                    id: crypto.randomUUID(),
                    group_id: groupId,
                    actor_name: prev.settings.display_name,
                    action: 'expense.created',
                    summary: `${prev.settings.display_name} added "${exp.description}"`,
                    created_at: new Date().toISOString(),
                  },
                  ...g.activity,
                ],
              }
        ),
      };
    });
  };

  const deleteGroupExpense = (groupId: string, expenseId: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter(
        (t) => !(t.source_type === 'group_split' && t.source_ref_id === expenseId)
      ),
      groups: prev.groups.map((g) => {
        if (g.id !== groupId) return g;
        const exp = g.expenses.find((e) => e.id === expenseId);
        return {
          ...g,
          expenses: g.expenses.filter((e) => e.id !== expenseId),
          activity: [
            {
              id: crypto.randomUUID(),
              group_id: groupId,
              actor_name: prev.settings.display_name,
              action: 'expense.deleted',
              summary: `${prev.settings.display_name} deleted "${exp?.description ?? 'expense'}"`,
              created_at: new Date().toISOString(),
            },
            ...g.activity,
          ],
        };
      }),
    }));
  };

  const addGroupComment = (groupId: string, expenseId: string, authorMemberId: string, body: string) => {
    const comment: GroupComment = {
      id: crypto.randomUUID(),
      expense_id: expenseId,
      author_member_id: authorMemberId,
      body,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              expenses: g.expenses.map((e) =>
                e.id !== expenseId ? e : { ...e, comments: [...e.comments, comment] }
              ),
            }
      ),
    }));
  };

  const addGroupReceipt = (groupId: string, expenseId: string, name: string, dataUrl: string) => {
    const receipt: GroupReceipt = {
      id: crypto.randomUUID(),
      expense_id: expenseId,
      name,
      data_url: dataUrl,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              expenses: g.expenses.map((e) =>
                e.id !== expenseId ? e : { ...e, receipts: [...e.receipts, receipt] }
              ),
            }
      ),
    }));
  };

  const addGroupSettlement = (
    groupId: string,
    st: Omit<GroupSettlement, 'id' | 'group_id' | 'created_by' | 'status'>
  ) => {
    const settlement: GroupSettlement = {
      ...st,
      id: crypto.randomUUID(),
      group_id: groupId,
      created_by: userId,
      status: 'pending',
    };
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              settlements: [settlement, ...g.settlements],
              activity: [
                {
                  id: crypto.randomUUID(),
                  group_id: groupId,
                  actor_name: prev.settings.display_name,
                  action: 'settlement.recorded',
                  summary: `${prev.settings.display_name} recorded a settlement (pending confirmation)`,
                  created_at: new Date().toISOString(),
                },
                ...g.activity,
              ],
            }
      ),
    }));
  };

  const respondGroupSettlement = (groupId: string, settlementId: string, status: 'confirmed' | 'rejected') => {
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              settlements: g.settlements.map((s) =>
                s.id === settlementId ? { ...s, status, confirmed_at: new Date().toISOString() } : s
              ),
              activity: [
                {
                  id: crypto.randomUUID(),
                  group_id: groupId,
                  actor_name: prev.settings.display_name,
                  action: `settlement.${status}`,
                  summary: `Settlement ${status}`,
                  created_at: new Date().toISOString(),
                },
                ...g.activity,
              ],
            }
      ),
    }));
  };

  const restoreBackup = (backup: AppData) => {
    const normalized: AppData = {
      ...backup,
      trash: backup.trash ?? [],
      allowedEmails: backup.allowedEmails ?? data.allowedEmails,
    };
    setData(normalized);
    // Sync restored items to Supabase when signed in
    if (authMode === 'supabase') {
      for (const h of normalized.habits) void enqueueSync('habits', 'upsert', h as unknown as Record<string, unknown>);
      for (const s of normalized.subjects) void enqueueSync('subjects', 'upsert', s as unknown as Record<string, unknown>);
      for (const t of normalized.transactions) void enqueueSync('transactions', 'upsert', t as unknown as Record<string, unknown>);
    }
  };

  const resetLocalData = () => {
    setData(createSeedData(data.settings.display_name));
  };

  const setLeaderboardOptIn = (optIn: boolean) => {
    setData((prev) => ({ ...prev, leaderboardOptIn: optIn }));
    if (authMode === 'supabase' && supabase) {
      void supabase.rpc('set_leaderboard_opt_in', { p_opt_in: optIn });
    }
  };

  const updateXpConfig = (patch: Partial<XpConfig>) => {
    setData((prev) => {
      const next = { ...(prev.xpConfig ?? DEFAULT_XP_CONFIG), ...patch };
      if (authMode === 'supabase' && supabase) {
        void supabase.from('xp_config').update(next).eq('id', 1);
      }
      return { ...prev, xpConfig: next };
    });
  };

  const updateXpLevelTitle = (level: number, title: string) => {
    setData((prev) => {
      const levels = (prev.xpLevels ?? DEFAULT_XP_LEVELS).map((l) =>
        l.level === level ? { ...l, title: title.trim() || l.title } : l
      );
      if (authMode === 'supabase' && supabase) {
        void supabase.from('xp_levels').update({ title: title.trim() }).eq('level', level);
      }
      return { ...prev, xpLevels: levels };
    });
  };

  // Filter out soft-deleted items from active views cleanly via derived object
  const safeXpEvents = data.xpEvents ?? [];
  const activeData: AppData = {
    ...data,
    habits: data.habits.filter((h) => !h.deleted_at),
    subjects: data.subjects.filter((s) => !s.deleted_at),
    transactions: data.transactions.filter((t) => !t.deleted_at),
    loans: data.loans.filter((l) => !l.deleted_at),
    xpConfig: data.xpConfig ?? DEFAULT_XP_CONFIG,
    xpLevels: data.xpLevels ?? DEFAULT_XP_LEVELS,
    xpEvents: safeXpEvents,
    leaderboardOptIn: data.leaderboardOptIn ?? true,
    squadProfiles: data.squadProfiles ?? [],
    notes: (data.notes ?? []).filter((n) => !n.deleted_at),
    challenges: data.challenges ?? [],
    todos: data.todos ?? [],
  };

  return (
    <StoreContext.Provider
      value={{
        data: activeData,
        userId,
        userEmail,
        session,
        authMode,
        isOnline,
        syncStatus,
        pendingSyncCount,
        isAdmin,
        isLocked,
        unlockApp: () => setIsLocked(false),
        signInWithGoogle,
        signInWithEmailLink,
        enterLocalMode,
        signOut,
        updateSettings,
        addHabit,
        updateHabit,
        deleteHabit,
        upsertHabitLog,
        addSubject,
        updateSubject,
        deleteSubject,
        addTimetableSlot,
        deleteTimetableSlot,
        markAttendance,
        removeAttendanceLog,
        addTransaction,
        deleteTransaction,
        upsertBudget,
        deleteBudget,
        addRecurringRule,
        deleteRecurringRule,
        runRecurringRule,
        addLoan,
        addLoanRepayment,
        deleteLoan,
        addNote,
        updateNote,
        deleteNote,
        createChallenge,
        updateChallenge,
        addChallengeRule,
        removeChallengeRule,
        setChallengeLog,
        deleteChallenge,
        addTodo,
        toggleTodo,
        deleteTodo,
        createGroup,
        addGroupMember,
        toggleSimplifyDebts,
        addGroupExpense,
        deleteGroupExpense,
        addGroupComment,
        addGroupReceipt,
        addGroupSettlement,
        respondGroupSettlement,
        lastDeleted,
        clearLastDeleted,
        undoLastDelete,
        restoreTrashItem,
        purgeTrashItem,
        addAllowedEmail,
        removeAllowedEmail,
        floatingXp,
        levelUpEvent,
        dismissLevelUp: () => setLevelUpEvent(null),
        setLeaderboardOptIn,
        updateXpConfig,
        updateXpLevelTitle,
        restoreBackup,
        resetLocalData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
