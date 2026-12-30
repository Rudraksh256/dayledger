import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Download,
  FileText,
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  CalendarCheck,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  HandCoins,
  Users,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { addDays, startOfWeek, todayIso } from '../../lib/dates';
import { computeAttendanceStats } from '../../lib/attendance';
import { computeMemberBalances, formatPaise } from '../../lib/money';
import { exportReportPdf, exportTransactionsCsv } from '../../lib/export';
import { DatePicker } from '../../components/ui/DatePicker';

const PIE_COLORS = ['#6366f1', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#14b8a6'];

const tooltipStyle = {
  backgroundColor: 'rgba(17, 24, 39, 0.95)',
  border: '1px solid rgba(148, 163, 184, 0.2)',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
};

function daysBetweenInclusive(start: string, end: string): number {
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  return Math.max(1, Math.round((e - s) / (24 * 60 * 60 * 1000)) + 1);
}

export const ReportsPage: React.FC = () => {
  const { data, userId } = useStore();
  const [range, setRange] = useState<'week' | 'month' | 'custom'>('month');
  const [section, setSection] = useState<'all' | 'spending' | 'habits' | 'attendance' | 'split'>('all');
  const today = todayIso();
  const [customStart, setCustomStart] = useState(addDays(today, -30));
  const [customEnd, setCustomEnd] = useState(today);

  const currency = data.settings.currency;
  let start = `${today.slice(0, 7)}-01`;
  let end = today;
  if (range === 'week') {
    start = startOfWeek(today, data.settings.week_start);
    end = addDays(start, 6);
  } else if (range === 'custom') {
    start = customStart <= customEnd ? customStart : customEnd;
    end = customEnd >= customStart ? customEnd : customStart;
  }

  const periodDays = daysBetweenInclusive(start, end);
  const prevEnd = addDays(start, -1);
  const prevStart = addDays(prevEnd, -(periodDays - 1));

  const inRange = (d: string) => d >= start && d <= end;
  const inPrev = (d: string) => d >= prevStart && d <= prevEnd;

  const periodTxns = data.transactions.filter((t) => inRange(t.txn_date));
  const prevTxns = data.transactions.filter((t) => inPrev(t.txn_date));

  const totalIncome = periodTxns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount_paise, 0);
  const totalExpense = periodTxns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount_paise, 0);
  const prevIncome = prevTxns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount_paise, 0);
  const prevExpense = prevTxns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount_paise, 0);

  const netSaved = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round((netSaved / totalIncome) * 100) : null;
  const avgDailySpend = Math.round(totalExpense / periodDays);
  const expenseDeltaPct = prevExpense > 0 ? Math.round(((totalExpense - prevExpense) / prevExpense) * 100) : null;
  const incomeDeltaPct = prevIncome > 0 ? Math.round(((totalIncome - prevIncome) / prevIncome) * 100) : null;

  // Daily income vs expense trend
  const trendMap = new Map<string, { income: number; expense: number }>();
  for (const t of periodTxns) {
    const cur = trendMap.get(t.txn_date) ?? { income: 0, expense: 0 };
    if (t.type === 'income') cur.income += t.amount_paise / 100;
    else cur.expense += t.amount_paise / 100;
    trendMap.set(t.txn_date, cur);
  }
  const trendData = Array.from(trendMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => ({
      date: date.slice(5),
      Income: Number(vals.income.toFixed(2)),
      Spending: Number(vals.expense.toFixed(2)),
    }));

  // Category breakdown (sorted largest first)
  const catMap = new Map<string, number>();
  for (const t of periodTxns.filter((x) => x.type === 'expense')) {
    catMap.set(t.category_name, (catMap.get(t.category_name) ?? 0) + t.amount_paise);
  }
  const catData = Array.from(catMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, paise]) => ({
      name,
      paise,
      value: Number((paise / 100).toFixed(2)),
      pct: totalExpense > 0 ? Math.round((paise / totalExpense) * 100) : 0,
    }));

  // Payment mode breakdown
  const modeMap = new Map<string, number>();
  for (const t of periodTxns.filter((x) => x.type === 'expense')) {
    modeMap.set(t.mode.toUpperCase(), (modeMap.get(t.mode.toUpperCase()) ?? 0) + t.amount_paise);
  }
  const modeData = Array.from(modeMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([mode, paise]) => ({
      mode,
      paise,
      amount: Number((paise / 100).toFixed(2)),
      pct: totalExpense > 0 ? Math.round((paise / totalExpense) * 100) : 0,
    }));

  // Budget vs actual
  const budgetData = data.budgets.map((b) => {
    const actualPaise = periodTxns
      .filter((t) => t.type === 'expense' && (b.category_name === null || t.category_name === b.category_name))
      .reduce((s, t) => s + t.amount_paise, 0);
    return {
      name: b.category_name ?? 'Overall',
      limitPaise: b.limit_paise,
      actualPaise,
      Budget: Math.round(b.limit_paise / 100),
      Actual: Math.round(actualPaise / 100),
      pct: Math.round((actualPaise / b.limit_paise) * 100),
    };
  });

  // Top expenses table
  const topExpenses = periodTxns
    .filter((t) => t.type === 'expense')
    .sort((a, b) => b.amount_paise - a.amount_paise)
    .slice(0, 6);

  // Habits report in period
  const habitReport = data.habits
    .filter((h) => !h.archived)
    .map((h) => {
      const logs = data.habitLogs.filter((l) => l.habit_id === h.id && inRange(l.log_date));
      const done = logs.filter((l) => l.status === 'done' && l.count >= h.target_count).length;
      const skipped = logs.filter((l) => l.status === 'skipped').length;
      const effectiveDays = Math.max(1, periodDays - skipped);
      const pct = Math.min(100, Math.round((done / effectiveDays) * 100));
      return { habit: h, done, skipped, pct };
    });

  // Attendance report
  const attendanceReport = data.subjects
    .filter((s) => !s.archived)
    .map((s) => {
      const logs = data.attendanceLogs.filter(
        (l) => l.subject_id === s.id && (l.status === 'present' || l.status === 'absent')
      );
      const stats = computeAttendanceStats(
        s.initial_attended + logs.filter((l) => l.status === 'present').length,
        s.initial_total + logs.length,
        s.target_pct
      );
      return {
        subject: s,
        stats,
        label: s.name.length > 14 ? `${s.name.slice(0, 12)}…` : s.name,
        fullName: s.code ? `${s.name} (${s.code})` : s.name,
        pct: stats.percentage ?? 0,
        target: s.target_pct,
      };
    });

  const overallAtt = attendanceReport.reduce((a, b) => a + b.stats.attended, 0);
  const overallTot = attendanceReport.reduce((a, b) => a + b.stats.total, 0);
  const overallStats = computeAttendanceStats(overallAtt, overallTot, 75);
  const lowAttCount = attendanceReport.filter((r) => !r.stats.isMeetingTarget).length;

  // Group balances + loans (strictly separated from income/spending)
  const groupBalances = data.groups.map((g) => {
    const my = g.members.find((m) => m.user_id === userId);
    const bals = computeMemberBalances(g.members, g.expenses, g.settlements);
    return { id: g.id, name: g.name, balance: my ? bals[my.id] ?? 0 : 0 };
  });

  const totalLentRemaining = data.loans
    .filter((l) => l.direction === 'lent' && !l.settled)
    .reduce((sum, l) => sum + Math.max(0, l.principal_paise - l.repayments.reduce((s, r) => s + r.amount_paise, 0)), 0);
  const totalBorrowedRemaining = data.loans
    .filter((l) => l.direction === 'borrowed' && !l.settled)
    .reduce((sum, l) => sum + Math.max(0, l.principal_paise - l.repayments.reduce((s, r) => s + r.amount_paise, 0)), 0);

  // Smart insights
  const insights: string[] = [];
  if (catData.length > 0) {
    insights.push(
      `Top category is ${catData[0].name} at ${formatPaise(catData[0].paise, currency)} (${catData[0].pct}% of spending).`
    );
  }
  if (totalExpense > 0) {
    insights.push(`Average daily spend in this ${periodDays}-day range is ${formatPaise(avgDailySpend, currency)}/day.`);
  }
  if (lowAttCount > 0) {
    insights.push(`${lowAttCount} subject${lowAttCount > 1 ? 's are' : ' is'} below target attendance — check the Attendance table below.`);
  } else if (attendanceReport.length > 0) {
    insights.push('All tracked subjects are meeting their attendance targets.');
  }

  const rangeLabel = `${start} to ${end}`;
  const show = (key: typeof section) => section === 'all' || section === key;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
          <p className="text-sm text-slate-500">
            Strictly private analytics · {rangeLabel} ({periodDays} days)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportTransactionsCsv(periodTxns, currency, `dayledger-${start}-${end}.csv`)}
            className="btn-secondary"
          >
            <Download className="w-4 h-4" /> CSV
          </button>
          <button
            onClick={() =>
              exportReportPdf({
                title: `${range.toUpperCase()} Summary`,
                rangeLabel,
                currency,
                totalIncome,
                totalExpense,
                transactions: periodTxns,
              })
            }
            className="btn-primary"
          >
            <FileText className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      {/* Controls: Range + Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['week', 'month', 'custom'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                range === r
                  ? 'bg-gradient-to-r from-brand-600 to-violet-600 text-white shadow-glow'
                  : 'btn-secondary'
              }`}
            >
              {r === 'week' ? 'Weekly (Mon–Sun)' : r === 'month' ? 'This Month' : 'Custom'}
            </button>
          ))}
          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <DatePicker value={customStart} onChange={(v) => v && setCustomStart(v)} className="w-auto" />
              <span className="text-xs text-slate-500">to</span>
              <DatePicker value={customEnd} onChange={(v) => v && setCustomEnd(v)} className="w-auto" />
            </div>
          )}
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 w-full sm:w-auto pb-0.5">
          {(
            [
              ['all', 'Overview'],
              ['spending', 'Spending'],
              ['habits', 'Habits'],
              ['attendance', 'Attendance'],
              ['split', 'Split & Loans'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className="px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors shrink-0"
              style={{
                backgroundColor: section === id ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
                color: section === id ? 'var(--pill-active-text)' : 'var(--pill-text)',
                border: `1px solid ${section === id ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row (shown only on Overview, Spending & Split tabs — hidden on Habits/Attendance) */}
      {(section === 'all' || section === 'spending' || section === 'split') && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs uppercase text-slate-500 font-medium">
            <span>Income</span>
            <Wallet className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatPaise(totalIncome, currency)}
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-1">
            {incomeDeltaPct !== null ? (
              <>
                {incomeDeltaPct >= 0 ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-500" />}
                <span>{incomeDeltaPct >= 0 ? `+${incomeDeltaPct}%` : `${incomeDeltaPct}%`} vs prev period</span>
              </>
            ) : (
              'No previous period data'
            )}
          </div>
        </div>

        <div className="card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs uppercase text-slate-500 font-medium">
            <span>Spending</span>
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold">{formatPaise(totalExpense, currency)}</div>
          <div className="text-xs text-slate-500">
            {formatPaise(avgDailySpend, currency)}/day
            {expenseDeltaPct !== null && (
              <span className={`ml-1.5 font-medium ${expenseDeltaPct > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                ({expenseDeltaPct > 0 ? `+${expenseDeltaPct}%` : `${expenseDeltaPct}%`})
              </span>
            )}
          </div>
        </div>

        <div className="card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs uppercase text-slate-500 font-medium">
            <span>Net Saved</span>
            <PiggyBank className="w-4 h-4 text-brand-500" />
          </div>
          <div className={`text-2xl font-bold ${netSaved >= 0 ? 'text-brand-600 dark:text-brand-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {formatPaise(netSaved, currency)}
          </div>
          <div className="text-xs text-slate-500">
            {savingsRate !== null ? `${savingsRate}% savings rate` : 'Add income to compute rate'}
          </div>
        </div>

        <div className="card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs uppercase text-slate-500 font-medium">
            <span>Overall Attendance</span>
            <CalendarCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold">
            {overallStats.percentage === null ? '—' : `${overallStats.percentage}%`}
          </div>
          <div className={`text-xs font-medium ${lowAttCount > 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {overallStats.attended}/{overallStats.total} · {lowAttCount > 0 ? `${lowAttCount} below target` : 'All on track'}
          </div>
        </div>
      </div>
      )}

      {/* Doing Well vs Needs Improvement (data-driven across all sections) */}
      {show('all') && (() => {
        const doingWell: string[] = [];
        const needsImprovement: string[] = [];

        if (habitReport.length > 0) {
          const sortedHabits = [...habitReport].sort((a, b) => b.pct - a.pct);
          const bestH = sortedHabits[0];
          const worstH = sortedHabits[sortedHabits.length - 1];
          if (bestH.pct >= 50) {
            doingWell.push(`Habits: "${bestH.habit.name}" is your strongest at ${bestH.pct}%.`);
          }
          if (worstH.pct < 50 && worstH.habit.id !== bestH.habit.id) {
            needsImprovement.push(`Habits: "${worstH.habit.name}" is at ${worstH.pct}% — try smaller daily check-ins.`);
          } else if (bestH.pct < 50) {
            needsImprovement.push(`Habits: Average completion is low (${bestH.pct}% best). Start with 1 core habit daily.`);
          }
        }

        if (attendanceReport.length > 0) {
          const onTrack = attendanceReport.filter((r) => r.stats.isMeetingTarget);
          const behind = attendanceReport.filter((r) => !r.stats.isMeetingTarget);
          if (onTrack.length > 0) {
            doingWell.push(`Attendance: ${onTrack.length}/${attendanceReport.length} subject${onTrack.length > 1 ? 's' : ''} meeting target.`);
          }
          if (behind.length > 0) {
            needsImprovement.push(`Attendance: ${behind.map((b) => `${b.subject.name} (${b.pct}%)`).join(', ')} below target.`);
          }
        }

        if (totalIncome > 0 && netSaved >= 0) {
          doingWell.push(`Money: Positive net savings of ${formatPaise(netSaved, currency)} in this period.`);
        } else if (totalExpense > 0 && netSaved < 0) {
          needsImprovement.push(`Money: Spending exceeds income by ${formatPaise(Math.abs(netSaved), currency)}.`);
        }
        if (catData.length > 0) {
          needsImprovement.push(`Money: Top spend category is ${catData[0].name} (${catData[0].pct}% · ${formatPaise(catData[0].paise, currency)}).`);
        }

        if (doingWell.length === 0 && needsImprovement.length === 0) return null;

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className="rounded-xl p-4 space-y-2"
              style={{
                backgroundColor: 'var(--status-success-bg)',
                border: '1px solid var(--status-success-border)',
              }}
            >
              <div className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--status-success-text)' }}>
                <Sparkles className="w-3.5 h-3.5" /> Doing Well
              </div>
              {doingWell.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Log more habits, classes, or income to see strengths.</p>
              ) : (
                <ul className="text-xs space-y-1.5 list-disc list-inside" style={{ color: 'var(--text-primary)' }}>
                  {doingWell.map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              )}
            </div>
            <div
              className="rounded-xl p-4 space-y-2"
              style={{
                backgroundColor: 'var(--status-warn-bg)',
                border: '1px solid var(--status-warn-border)',
              }}
            >
              <div className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--status-warn-text)' }}>
                <AlertTriangle className="w-3.5 h-3.5" /> Needs Improvement
              </div>
              {needsImprovement.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Everything looks on track for this period.</p>
              ) : (
                <ul className="text-xs space-y-1.5 list-disc list-inside" style={{ color: 'var(--text-primary)' }}>
                  {needsImprovement.map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              )}
            </div>
          </div>
        );
      })()}

      {/* SPENDING SECTION */}
      {show('spending') && (
        <div className="space-y-6">
          {(() => {
            const overallBudget = data.budgets.find((b) => !b.category_name)?.limit_paise ?? 0;
            const underBudget = overallBudget > 0 && totalExpense <= overallBudget;
            const overBudget = overallBudget > 0 && totalExpense > overallBudget;
            const pctUsed = overallBudget > 0 ? Math.round((totalExpense / overallBudget) * 100) : 0;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-success-bg)', border: '1px solid var(--status-success-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-success-text)' }}>Doing well:</span>
                  <span>
                    {underBudget
                      ? `Within budget — ${pctUsed}% used (${formatPaise(overallBudget - totalExpense, currency)} remaining).`
                      : netSaved >= 0 && totalIncome > 0
                      ? `Positive net savings of ${formatPaise(netSaved, currency)} in this period.`
                      : 'Set a monthly budget in Money to track your target.'}
                  </span>
                </div>
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-warn-bg)', border: '1px solid var(--status-warn-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-warn-text)' }}>Needs focus:</span>
                  <span>
                    {overBudget
                      ? `Over budget by ${formatPaise(totalExpense - overallBudget, currency)} (${pctUsed}% used).`
                      : catData.length > 0
                      ? `Highest spend: ${catData[0].name} at ${formatPaise(catData[0].paise, currency)} (${catData[0].pct}%).`
                      : 'No spending logged in this period yet.'}
                  </span>
                </div>
              </div>
            );
          })()}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5 space-y-3">
              <h2 className="font-semibold text-sm">Income vs Spending Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="incFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    <Area type="monotone" dataKey="Income" stroke="#10b981" strokeWidth={2} fill="url(#incFill)" />
                    <Area type="monotone" dataKey="Spending" stroke="#6366f1" strokeWidth={2.5} fill="url(#spendFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 space-y-3">
              <h2 className="font-semibold text-sm">Spending by Category</h2>
              {catData.length === 0 ? (
                <p className="text-sm text-slate-500 py-16 text-center">No expenses recorded in this period.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={catData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2}>
                          {catData.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => formatPaise(val * 100, currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 text-xs">
                    {catData.map((c, i) => (
                      <div key={c.name} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 min-w-0 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                          <span className="truncate">{c.name}</span>
                        </span>
                        <span className="font-semibold shrink-0">
                          {formatPaise(c.paise, currency)} <span className="text-slate-400 font-normal">({c.pct}%)</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="card p-5 space-y-3">
              <h2 className="font-semibold text-sm">Budget vs Actual</h2>
              {budgetData.length === 0 ? (
                <div
                  className="h-56 flex items-center justify-center rounded-xl p-4 text-center text-xs"
                  style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}
                >
                  Set a monthly budget in Money to compare Budget vs Actual.
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={budgetData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                      <XAxis dataKey="name" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip cursor={{ fill: 'var(--accent-soft)' }} contentStyle={tooltipStyle} />
                      <Legend />
                      <Bar dataKey="Budget" fill="#475569" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Actual" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="space-y-2 pt-1">
                {budgetData.map((b) => (
                  <div key={b.name} className="text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{b.name}</span>
                      <span className={b.pct >= 100 ? 'text-rose-500 font-semibold' : b.pct >= 80 ? 'text-amber-500 font-semibold' : 'text-slate-500'}>
                        {formatPaise(b.actualPaise, currency)} / {formatPaise(b.limitPaise, currency)} ({b.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${b.pct >= 100 ? 'bg-rose-500' : b.pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(100, b.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-5 space-y-4">
              <h2 className="font-semibold text-sm">Payment Mode Breakdown</h2>
              {modeData.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No expenses in this period.</p>
              ) : (
                <div className="space-y-3">
                  {modeData.map((m, i) => (
                    <div key={m.mode} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold">{m.mode}</span>
                        <span>
                          {formatPaise(m.paise, currency)} <span className="text-slate-400">({m.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${m.pct}%`, backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {topExpenses.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold uppercase text-slate-500">Top Expenses</div>
                  {topExpenses.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-xs gap-2">
                      <span className="truncate">
                        {t.description || t.category_name}{' '}
                        <span className="text-slate-400">· {t.txn_date}</span>
                      </span>
                      <span className="font-semibold shrink-0">{formatPaise(t.amount_paise, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* HABITS SECTION */}
      {show('habits') && (
        <div className="space-y-4">
          {habitReport.length > 0 && (() => {
            const sortedHabits = [...habitReport].sort((a, b) => b.pct - a.pct);
            const bestH = sortedHabits[0];
            const worstH = sortedHabits[sortedHabits.length - 1];
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-success-bg)', border: '1px solid var(--status-success-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-success-text)' }}>Doing well:</span>
                  <span>{bestH.pct >= 50 ? `"${bestH.habit.name}" is your strongest habit at ${bestH.pct}%.` : 'Keep building daily check-ins to unlock a strong streak.'}</span>
                </div>
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-warn-bg)', border: '1px solid var(--status-warn-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-warn-text)' }}>Needs focus:</span>
                  <span>{worstH.pct < 50 ? `"${worstH.habit.name}" is at ${worstH.pct}% — try lowering friction for daily check-ins.` : 'Every habit is at 50% or higher! Keep it steady.'}</span>
                </div>
              </div>
            );
          })()}
          {habitReport.length > 0 && (() => {
            const totalDone = habitReport.reduce((s, r) => s + r.done, 0);
            const totalSkipped = habitReport.reduce((s, r) => s + r.skipped, 0);
            const avgPct = Math.round(habitReport.reduce((s, r) => s + r.pct, 0) / habitReport.length);
            const best = [...habitReport].sort((a, b) => b.pct - a.pct)[0];
            return (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="card p-4">
                  <div className="meta-label !text-[10px]">Avg Completion</div>
                  <div className="text-2xl font-semibold tabular-nums mt-1">{avgPct}%</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>across {habitReport.length} habits</div>
                </div>
                <div className="card p-4">
                  <div className="meta-label !text-[10px]">Total Check-ins</div>
                  <div className="text-2xl font-semibold tabular-nums mt-1" style={{ color: 'var(--status-ok)' }}>{totalDone}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>completed in {periodDays}d</div>
                </div>
                <div className="card p-4">
                  <div className="meta-label !text-[10px]">Skipped Days</div>
                  <div className="text-2xl font-semibold tabular-nums mt-1" style={{ color: 'var(--status-warn-text)' }}>{totalSkipped}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>rest / travel days</div>
                </div>
                <div className="card p-4">
                  <div className="meta-label !text-[10px]">Best Habit</div>
                  <div className="text-sm font-semibold truncate mt-1.5">{best.habit.name}</div>
                  <div className="text-[11px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--status-ok)' }}>{best.pct}% consistent</div>
                </div>
              </div>
            );
          })()}

          <div className="card p-5 space-y-4">
            <h2 className="font-semibold text-sm">Habit Completion Report ({periodDays} days)</h2>
            {habitReport.length === 0 ? (
              <p className="text-sm text-slate-500">No active habits yet.</p>
            ) : (
              <>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={habitReport.map(({ habit, pct, done, skipped }) => ({
                        name: habit.name.length > 16 ? `${habit.name.slice(0, 15)}...` : habit.name,
                        fullName: habit.name,
                        pct,
                        done,
                        skipped,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                      <XAxis dataKey="name" fontSize={11} />
                      <YAxis domain={[0, 100]} fontSize={11} />
                      <Tooltip
                        cursor={{ fill: 'var(--accent-soft)' }}
                        contentStyle={tooltipStyle}
                        labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName ?? _label}
                        formatter={(value: number) => [`${value}%`, 'Completion']}
                      />
                      <Bar dataKey="pct" name="Completion %" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {habitReport.map(({ habit, done, skipped, pct }) => {
                  const unlogged = Math.max(0, periodDays - done - skipped);
                  return (
                    <div key={habit.id} className="rounded-xl p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold flex items-center gap-2 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: habit.color }} />
                          <span className="truncate">{habit.name}</span>
                        </span>
                        <span className="text-xs font-mono font-bold tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
                        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: habit.color }} />
                      </div>
                      <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {done} done · {skipped} skipped · {unlogged} unlogged
                      </div>
                    </div>
                  );
                })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ATTENDANCE SECTION */}
      {show('attendance') && (
        <div className="space-y-4">
          {attendanceReport.length > 0 && (() => {
            const onTrack = attendanceReport.filter((r) => r.stats.isMeetingTarget);
            const behind = attendanceReport.filter((r) => !r.stats.isMeetingTarget);
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-success-bg)', border: '1px solid var(--status-success-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-success-text)' }}>Doing well:</span>
                  <span>{onTrack.length > 0 ? `${onTrack.length}/${attendanceReport.length} subject${onTrack.length > 1 ? 's are' : ' is'} meeting target attendance.` : 'No subjects are meeting their target yet.'}</span>
                </div>
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-warn-bg)', border: '1px solid var(--status-warn-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-warn-text)' }}>Needs focus:</span>
                  <span>{behind.length > 0 ? `${behind.map((b) => `${b.subject.name} (${b.pct}%)`).join(', ')} below target.` : 'All tracked subjects are safely above target.'}</span>
                </div>
              </div>
            );
          })()}
          {attendanceReport.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="card p-4">
                <div className="meta-label !text-[10px]">Overall Attendance</div>
                <div className="text-2xl font-semibold tabular-nums mt-1">
                  {overallStats.percentage === null ? '—' : `${overallStats.percentage}%`}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  across {attendanceReport.length} subjects
                </div>
              </div>
              <div className="card p-4">
                <div className="meta-label !text-[10px]">Classes Attended</div>
                <div className="text-2xl font-semibold tabular-nums mt-1" style={{ color: 'var(--status-ok)' }}>
                  {overallStats.attended}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  out of {overallStats.total} total
                </div>
              </div>
              <div className="card p-4">
                <div className="meta-label !text-[10px]">Classes Missed</div>
                <div className="text-2xl font-semibold tabular-nums mt-1" style={{ color: 'var(--status-err)' }}>
                  {Math.max(0, overallStats.total - overallStats.attended)}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  recorded absences
                </div>
              </div>
              <div className="card p-4">
                <div className="meta-label !text-[10px]">Below Target</div>
                <div
                  className="text-2xl font-semibold tabular-nums mt-1"
                  style={{ color: lowAttCount > 0 ? 'var(--status-err)' : 'var(--status-ok)' }}
                >
                  {lowAttCount}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {lowAttCount > 0 ? 'need attention' : 'all on track'}
                </div>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 space-y-3">
            <h2 className="font-semibold text-sm">Attendance vs Target (%)</h2>
            {attendanceReport.length === 0 ? (
              <div
                className="h-64 flex items-center justify-center rounded-xl text-xs"
                style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}
              >
                No active subjects yet.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceReport}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip
                      cursor={{ fill: 'var(--accent-soft)' }}
                      contentStyle={tooltipStyle}
                      labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName ?? _label}
                    />
                    <Legend />
                    <Bar dataKey="target" name="Target %" fill="#475569" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="pct" name="Actual %" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {attendanceReport.map(({ subject }) => (
                <span
                  key={subject.id}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: subject.color }} />
                  {subject.code ? <strong className="font-mono">{subject.code}</strong> : null}
                  <span>{subject.name}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h2 className="font-semibold text-sm">Subject-wise Status</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendanceReport.map(({ subject, stats }) => (
                <div key={subject.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: subject.color }} />
                      <span className="truncate">{subject.name}</span>
                      {subject.code && (
                        <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                          {subject.code}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {stats.attended}/{stats.total} · Target {subject.target_pct}%
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold">{stats.percentage === null ? '—' : `${stats.percentage}%`}</div>
                    <div className={`text-[11px] font-medium flex items-center justify-end gap-1 ${stats.isMeetingTarget ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {stats.isMeetingTarget ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                      {stats.statusMessage}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* SPLIT & LOANS SECTION */}
      {show('split') && (
        <div className="space-y-4">
          {(() => {
            const unsettledGroups = groupBalances.filter((g) => g.balance !== 0);
            const settledGroups = groupBalances.filter((g) => g.balance === 0);
            const netLoan = totalLentRemaining - totalBorrowedRemaining;
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-success-bg)', border: '1px solid var(--status-success-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-success-text)' }}>Doing well:</span>
                  <span>
                    {settledGroups.length > 0
                      ? `${settledGroups.length}/${groupBalances.length} group${settledGroups.length > 1 ? 's are' : ' is'} completely settled.`
                      : netLoan >= 0
                      ? 'No outstanding personal debt to repay.'
                      : 'Tracking all shared bills cleanly inside Split.'}
                  </span>
                </div>
                <div className="rounded-xl p-3.5 text-xs" style={{ backgroundColor: 'var(--status-warn-bg)', border: '1px solid var(--status-warn-border)' }}>
                  <span className="font-semibold uppercase tracking-wide mr-1.5" style={{ color: 'var(--status-warn-text)' }}>Needs focus:</span>
                  <span>
                    {unsettledGroups.length > 0
                      ? `${unsettledGroups.length} group${unsettledGroups.length > 1 ? 's have' : ' has'} pending balances to settle.`
                      : totalBorrowedRemaining > 0
                      ? `Pending borrowed amount: ${formatPaise(totalBorrowedRemaining, currency)} to repay.`
                      : 'All group balances and personal loans are clear.'}
                  </span>
                </div>
              </div>
            );
          })()}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 space-y-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-brand-500" /> Group Balances Summary
            </h2>
            {groupBalances.length === 0 ? (
              <p className="text-sm text-slate-500">No split groups yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {groupBalances.map((gb) => (
                  <div key={gb.id} className="flex items-center justify-between text-sm py-2.5">
                    <span className="font-medium">{gb.name}</span>
                    <span className={gb.balance > 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : gb.balance < 0 ? 'text-rose-500 font-semibold' : 'text-slate-500'}>
                      {gb.balance > 0 ? `Owed ${formatPaise(gb.balance, currency)}` : gb.balance < 0 ? `You owe ${formatPaise(-gb.balance, currency)}` : 'Settled'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5 space-y-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <HandCoins className="w-4 h-4 text-amber-500" /> Personal Loans (Excluded from Spending)
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 p-4">
                <div className="text-xs text-emerald-700 dark:text-emerald-300">Lent (to receive)</div>
                <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                  {formatPaise(totalLentRemaining, currency)}
                </div>
              </div>
              <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 p-4">
                <div className="text-xs text-rose-700 dark:text-rose-300">Borrowed (to pay)</div>
                <div className="text-xl font-bold text-rose-700 dark:text-rose-300 mt-1">
                  {formatPaise(totalBorrowedRemaining, currency)}
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      )}
    </div>
  );
};
