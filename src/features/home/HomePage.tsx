import React, { useState } from 'react';
import {
  Check,
  AlertTriangle,
  Plus,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  CalendarCheck,
  CheckSquare,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { todayIso, currentMonthIso } from '../../lib/dates';
import { computeAttendanceStats } from '../../lib/attendance';
import { computeMemberBalances, formatPaise, parseRupeesToPaise } from '../../lib/money';
import type { NavTab } from '../../types/models';
import { XpBar } from '../../components/XpBar';

export const HomePage: React.FC<{ onNavigate: (tab: NavTab) => void }> = ({ onNavigate }) => {
  const { data, userId, upsertHabitLog, markAttendance, addTransaction, addHabit, addSubject } = useStore();
  const [quickOpen, setQuickOpen] = useState<'expense' | 'habit' | 'class' | null>(null);
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expCat, setExpCat] = useState('Food');
  const [habName, setHabName] = useState('');
  const [subName, setSubName] = useState('');

  const today = todayIso();
  const todayWd = new Date().getDay();
  const monthPrefix = today.slice(0, 7);
  const currency = data.settings.currency;
  const totalXp = data.xpEvents.reduce((s, e) => s + e.xp_amount, 0);

  const activeHabits = data.habits.filter((h) => !h.archived);
  const dueHabits = activeHabits.filter((h) => {
    if (h.frequency === 'weekdays' && h.weekdays.length > 0) return h.weekdays.includes(todayWd);
    return true;
  });

  const todaySlots = data.timetable
    .filter((s) => s.weekday === todayWd)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  // Subject attendance stats
  const subjectStats = data.subjects
    .filter((s) => !s.archived)
    .map((s) => {
      const logs = data.attendanceLogs.filter(
        (l) => l.subject_id === s.id && (l.status === 'present' || l.status === 'absent')
      );
      const attended = s.initial_attended + logs.filter((l) => l.status === 'present').length;
      const total = s.initial_total + logs.length;
      return { subject: s, stats: computeAttendanceStats(attended, total, s.target_pct) };
    });

  const totalAttended = subjectStats.reduce((sum, x) => sum + x.stats.attended, 0);
  const totalClasses = subjectStats.reduce((sum, x) => sum + x.stats.total, 0);
  const overallStats = computeAttendanceStats(totalAttended, totalClasses, 75);
  const lowAttendance = subjectStats.filter((x) => !x.stats.isMeetingTarget);

  // Money stats
  const spentToday = data.transactions
    .filter((t) => t.type === 'expense' && t.txn_date === today)
    .reduce((s, t) => s + t.amount_paise, 0);
  const spentMonth = data.transactions
    .filter((t) => t.type === 'expense' && t.txn_date.startsWith(monthPrefix))
    .reduce((s, t) => s + t.amount_paise, 0);
  const overallBudget = data.budgets.find((b) => b.month === currentMonthIso() && b.category_name === null);
  const budgetLeft = overallBudget ? overallBudget.limit_paise - spentMonth : null;

  // Split balances (across all groups)
  let netOwed = 0;
  let netAreOwed = 0;
  for (const g of data.groups) {
    const myMember = g.members.find((m) => m.user_id === userId);
    if (!myMember) continue;
    const bals = computeMemberBalances(g.members, g.expenses, g.settlements);
    const mine = bals[myMember.id] ?? 0;
    if (mine > 0) netAreOwed += mine;
    if (mine < 0) netOwed += -mine;
  }

  const handleQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const paise = parseRupeesToPaise(expAmt);
    if (!paise) return;
    addTransaction({
      type: 'expense',
      amount_paise: paise,
      txn_date: today,
      category_name: expCat,
      mode: 'upi',
      description: expDesc.trim() || expCat,
    });
    setExpDesc('');
    setExpAmt('');
    setQuickOpen(null);
  };

  const handleQuickHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habName.trim()) return;
    addHabit({
      name: habName.trim(),
      kind: 'boolean',
      target_count: 1,
      frequency: 'daily',
      weekdays: [],
      color: '#6366f1',
    });
    setHabName('');
    setQuickOpen(null);
  };

  const handleQuickClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    addSubject({
      name: subName.trim(),
      color: '#0ea5e9',
      target_pct: 75,
      initial_attended: 0,
      initial_total: 0,
    });
    setSubName('');
    setQuickOpen(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Hi, {data.settings.display_name}
          </h1>
          <p className="text-sm text-slate-500">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full sm:w-auto">
          <button onClick={() => setQuickOpen('expense')} className="btn-primary text-xs sm:text-sm px-2.5 sm:px-4">
            <Plus className="w-4 h-4 shrink-0" /> Expense
          </button>
          <button onClick={() => setQuickOpen('habit')} className="btn-secondary text-xs sm:text-sm px-2.5 sm:px-3.5">
            <CheckSquare className="w-4 h-4 shrink-0" /> Habit
          </button>
          <button onClick={() => setQuickOpen('class')} className="btn-secondary text-xs sm:text-sm px-2.5 sm:px-3.5">
            <CalendarCheck className="w-4 h-4 shrink-0" /> Subject
          </button>
        </div>
      </div>

      {/* XP Progress Bar */}
      <XpBar totalXp={totalXp} levels={data.xpLevels} config={data.xpConfig} />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button onClick={() => onNavigate('attendance')} className="card p-5 text-left relative overflow-hidden hover:opacity-95 transition">
          <div className="meta-label !text-[10px]">Overall Attendance</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums tracking-[-0.02em]">
              {overallStats.percentage === null ? '—' : `${overallStats.percentage}%`}
            </span>
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {overallStats.attended}/{overallStats.total}
            </span>
          </div>
          {lowAttendance.length > 0 ? (
            <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium tabular-nums" style={{ color: 'var(--status-danger-text)' }}>
              <AlertTriangle className="w-3.5 h-3.5" /> {lowAttendance.length} subject(s) below target
            </div>
          ) : (
            <div className="mt-2 text-xs font-medium" style={{ color: 'var(--status-success-text)' }}>
              All subjects on track
            </div>
          )}
        </button>

        <button onClick={() => onNavigate('money')} className="card p-5 text-left relative overflow-hidden hover:opacity-95 transition">
          <div className="meta-label !text-[10px]">Today's Spending</div>
          <div className="mt-2 text-3xl font-semibold tabular-nums tracking-[-0.02em]">
            {formatPaise(spentToday, currency)}
          </div>
          <div className="mt-2 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {budgetLeft !== null ? (
              <span style={{ color: budgetLeft < 0 ? 'var(--status-danger-text)' : undefined }}>
                {budgetLeft >= 0
                  ? `${formatPaise(budgetLeft, currency)} budget left`
                  : `Over budget by ${formatPaise(-budgetLeft, currency)}`}
              </span>
            ) : (
              `${formatPaise(spentMonth, currency)} this month`
            )}
          </div>
        </button>

        <button onClick={() => onNavigate('split')} className="card p-5 text-left relative overflow-hidden hover:opacity-95 transition">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[11px]">
            <div className="absolute right-2 bottom-2 h-14 w-14 rounded-xl" style={{ border: '1px solid var(--border-deco-strong)' }} />
            <div className="absolute right-0 bottom-0 h-20 w-20 rounded-tl-2xl" style={{ borderTop: '1px solid var(--border-deco)', borderLeft: '1px solid var(--border-deco)' }} />
          </div>
          <div className="meta-label !text-[10px]">Group Split Balances</div>
          <div className="mt-2 flex items-center gap-4 tabular-nums">
            <div>
              <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--status-success-text)' }}>
                <ArrowDownLeft className="w-3.5 h-3.5" /> Owed to you
              </div>
              <div className="text-xl font-semibold" style={{ color: 'var(--status-success-text)' }}>
                {formatPaise(netAreOwed, currency)}
              </div>
            </div>
            <div>
              <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--status-danger-text)' }}>
                <ArrowUpRight className="w-3.5 h-3.5" /> You owe
              </div>
              <div className="text-xl font-semibold" style={{ color: 'var(--status-danger-text)' }}>
                {formatPaise(netOwed, currency)}
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Low attendance warning banner */}
      {lowAttendance.length > 0 && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold text-rose-800 dark:text-rose-200">Attendance Warning</div>
            <ul className="mt-1 space-y-0.5 text-rose-700 dark:text-rose-300 text-xs">
              {lowAttendance.map((x) => (
                <li key={x.subject.id}>
                  <strong>{x.subject.name}</strong>: {x.stats.percentage}% (target {x.subject.target_pct}%) — {x.stats.statusMessage}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Habits */}
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Today's Habits</h2>
            <button onClick={() => onNavigate('habits')} className="text-xs text-brand-600 font-medium hover:underline">
              View all
            </button>
          </div>
          {dueHabits.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No habits scheduled for today.</p>
          ) : (
            <div className="space-y-2">
              {dueHabits.map((h) => {
                const log = data.habitLogs.find((l) => l.habit_id === h.id && l.log_date === today);
                const count = log?.count ?? 0;
                const done = log?.status === 'done' && count >= h.target_count;
                return (
                  <div key={h.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: h.color }} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{h.name}</div>
                        <div className="text-xs text-slate-500">
                          {h.kind === 'count' ? `${count} / ${h.target_count} ${h.unit ?? ''}` : done ? 'Done' : log?.status === 'skipped' ? 'Skipped' : 'Pending'}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        if (h.kind === 'count') {
                          const next = Math.min(h.target_count, count + 1);
                          upsertHabitLog({ habit_id: h.id, log_date: today, status: 'done', count: next });
                        } else {
                          upsertHabitLog({ habit_id: h.id, log_date: today, status: done ? 'skipped' : 'done', count: done ? 0 : 1 });
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition ${
                        done
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-brand-400'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" /> {h.kind === 'count' ? '+1' : done ? 'Done' : 'Check'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Today's Classes */}
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Today's Classes</h2>
            <button onClick={() => onNavigate('attendance')} className="text-xs text-brand-600 font-medium hover:underline">
              Timetable
            </button>
          </div>
          {todaySlots.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No classes on today's timetable.</p>
          ) : (
            <div className="space-y-2">
              {todaySlots.map((slot, idx) => {
                const sub = data.subjects.find((s) => s.id === slot.subject_id);
                if (!sub) return null;
                const existing = data.attendanceLogs.find(
                  (l) => l.subject_id === sub.id && l.class_date === today && l.slot_index === idx + 1
                );
                return (
                  <div key={slot.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sub.color }} />
                        {sub.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {slot.start_time}–{slot.end_time} {slot.room ? `· ${slot.room}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['present', 'absent', 'cancelled'] as const).map((status) => (
                        <button
                          key={status}
                          onClick={() =>
                            markAttendance({
                              subject_id: sub.id,
                              timetable_slot_id: slot.id,
                              class_date: today,
                              slot_index: idx + 1,
                              status,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                            existing?.status === status
                              ? status === 'present'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : status === 'absent'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-slate-600 text-white border-slate-600'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {status === 'present' ? 'P' : status === 'absent' ? 'A' : 'C'}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Quick-add modal */}
      {quickOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setQuickOpen(null)}>
          <div className="card w-full max-w-sm p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2">
                {quickOpen === 'expense' && <><Wallet className="w-4 h-4" /> Quick Add Expense</>}
                {quickOpen === 'habit' && <><CheckSquare className="w-4 h-4" /> Quick Add Habit</>}
                {quickOpen === 'class' && <><CalendarCheck className="w-4 h-4" /> Quick Add Subject</>}
              </h3>
              <button onClick={() => setQuickOpen(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            {quickOpen === 'expense' && (
              <form onSubmit={handleQuickExpense} className="space-y-3">
                <input className="input" placeholder="Description (e.g. Tea & samosa)" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} required />
                <input className="input" type="number" step="0.01" placeholder="Amount (₹)" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} required />
                <select className="input" value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                  {['Food', 'Transport', 'Books & Study', 'Hostel', 'Fun', 'Subscriptions', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button type="submit" className="btn-primary w-full">Save Expense</button>
              </form>
            )}
            {quickOpen === 'habit' && (
              <form onSubmit={handleQuickHabit} className="space-y-3">
                <input className="input" placeholder="Habit name (e.g. Read 20 mins)" value={habName} onChange={(e) => setHabName(e.target.value)} required />
                <button type="submit" className="btn-primary w-full">Add Habit</button>
              </form>
            )}
            {quickOpen === 'class' && (
              <form onSubmit={handleQuickClass} className="space-y-3">
                <input className="input" placeholder="Subject name (e.g. Linear Algebra)" value={subName} onChange={(e) => setSubName(e.target.value)} required />
                <button type="submit" className="btn-primary w-full">Add Subject</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
