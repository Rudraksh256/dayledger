import React, { useState } from 'react';
import { Plus, Trash2, Search, AlertTriangle, HandCoins, Repeat, Play, Download } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatPaise, parseRupeesToPaise } from '../../lib/money';
import { addDays, currentMonthIso, formatDisplayDate, todayIso } from '../../lib/dates';
import { exportTransactionsCsv } from '../../lib/export';
import { DatePicker } from '../../components/ui/DatePicker';
import { askConfirm } from '../../components/ui/ConfirmModal';
import type { LoanDirection, PaymentMode, RecurringCadence, TxnType } from '../../types/models';

const CATEGORIES = ['Food', 'Transport', 'Books & Study', 'Hostel', 'Fun', 'Subscriptions', 'Allowance', 'Salary', 'Other'];

export const MoneyPage: React.FC = () => {
  const {
    data,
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
  } = useStore();

  const [tab, setTab] = useState<'txns' | 'budgets' | 'loans' | 'recurring'>('txns');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | TxnType>('all');
  const [filterMode, setFilterMode] = useState<'all' | PaymentMode>('all');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'week' | 'month'>('all');

  // Transaction form
  const [tType, setTType] = useState<TxnType>('expense');
  const [tAmt, setTAmt] = useState('');
  const [tDate, setTDate] = useState(todayIso());
  const [tCat, setTCat] = useState('Food');
  const [customCat, setCustomCat] = useState('');
  const customCategories = Array.from(
    new Set(
      data.transactions
        .map((t) => t.category_name)
        .filter((c): c is string => Boolean(c) && !CATEGORIES.includes(c))
    )
  );
  const allCategories = [...customCategories, ...CATEGORIES.filter((c) => c !== 'Other'), 'Other'];
  const [tMode, setTMode] = useState<PaymentMode>('upi');
  const [tDesc, setTDesc] = useState('');

  // Budget form
  const [bCat, setBCat] = useState('ALL');
  const [bAmt, setBAmt] = useState('');

  // Loan form
  const [lDir, setLDir] = useState<LoanDirection>('lent');
  const [lPerson, setLPerson] = useState('');
  const [lAmt, setLAmt] = useState('');
  const [lDue, setLDue] = useState('');
  const [lNote, setLNote] = useState('');
  const [repAmtMap, setRepAmtMap] = useState<Record<string, string>>({});

  // Recurring form
  const [rDesc, setRDesc] = useState('');
  const [rAmt, setRAmt] = useState('');
  const [rCat, setRCat] = useState('Subscriptions');
  const [rCadence, setRCadence] = useState<RecurringCadence>('monthly');

  const currency = data.settings.currency;
  const month = currentMonthIso();
  const monthPrefix = month.slice(0, 7);

  const monthTxns = data.transactions.filter((t) => t.txn_date.startsWith(monthPrefix));
  const totalIncome = monthTxns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount_paise, 0);
  const totalExpense = monthTxns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount_paise, 0);

  const today = todayIso();
  const weekAgo = addDays(today, -6);

  const filteredTxns = data.transactions
    .filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (filterMode !== 'all' && t.mode !== filterMode) return false;
      if (filterCat !== 'all' && t.category_name !== filterCat) return false;
      if (datePreset === 'today' && t.txn_date !== today) return false;
      if (datePreset === 'week' && t.txn_date < weekAgo) return false;
      if (datePreset === 'month' && !t.txn_date.startsWith(monthPrefix)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return t.description.toLowerCase().includes(q) || t.category_name.toLowerCase().includes(q);
      }
      return true;
    })
    .sort((a, b) => b.txn_date.localeCompare(a.txn_date));

  const budgetAlerts = data.budgets
    .filter((b) => b.month === month)
    .map((b) => {
      const spent = monthTxns
        .filter((t) => t.type === 'expense' && (b.category_name === null || t.category_name === b.category_name))
        .reduce((s, t) => s + t.amount_paise, 0);
      const pct = Math.round((spent / b.limit_paise) * 100);
      return { budget: b, spent, pct };
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Personal Money</h1>
          <p className="text-sm text-slate-500">Private to you · Loans never count as income or expense</p>
        </div>
        <div className="flex gap-3 text-sm">
          <div className="card px-3.5 py-2">
            <span className="text-slate-500 mr-1.5">Income</span>
            <strong className="text-emerald-600">{formatPaise(totalIncome, currency)}</strong>
          </div>
          <div className="card px-3.5 py-2">
            <span className="text-slate-500 mr-1.5">Spent</span>
            <strong className="text-rose-600">{formatPaise(totalExpense, currency)}</strong>
          </div>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Income (Month)', value: formatPaise(totalIncome, currency), color: 'var(--status-success-text)', sub: `${monthTxns.filter((t) => t.type === 'income').length} entries` },
          { label: 'Spent (Month)', value: formatPaise(totalExpense, currency), color: 'var(--status-danger-text)', sub: `${monthTxns.filter((t) => t.type === 'expense').length} entries` },
          { label: 'Net Balance', value: formatPaise(totalIncome - totalExpense, currency), color: 'var(--text-primary)', sub: 'Income minus spend' },
          { label: 'Active Loans', value: String(data.loans.filter((l) => !l.settled).length), color: 'var(--status-warn-text)', sub: 'Excluded from spend' },
        ].map((k) => (
          <div key={k.label} className="card p-4">
            <div className="meta-label !text-[10px]">{k.label}</div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums mt-1 tracking-[-0.02em]" style={{ color: k.color }}>
              {k.value}
            </div>
            <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Budget alerts banner at 80% / 100% */}
      {budgetAlerts
        .filter((x) => x.pct >= 80)
        .map((x) => (
          <div
            key={x.budget.id}
            className={`rounded-2xl border p-3.5 flex items-center gap-2.5 text-sm ${
              x.pct >= 100
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>{x.budget.category_name ?? 'Monthly'} budget</strong> at <strong>{x.pct}%</strong> ({formatPaise(x.spent, currency)} / {formatPaise(x.budget.limit_paise, currency)})
            </span>
          </div>
        ))}

      {/* Sub-tabs (scrollable single row on mobile) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
        {(
          [
            { id: 'txns', label: 'Transactions' },
            { id: 'budgets', label: 'Budgets' },
            { id: 'loans', label: 'Lent & Borrowed' },
            { id: 'recurring', label: 'Recurring' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition shrink-0 ${
              tab === t.id
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'txns' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const paise = parseRupeesToPaise(tAmt);
              if (!paise) return;
              if (paise > 100000000) {
                alert('Maximum amount allowed is ₹10,00,000 (10 lakh).');
                return;
              }
              const finalCat = tCat === '__custom__' ? customCat.trim() || 'Other' : tCat;
              addTransaction({
                type: tType,
                amount_paise: paise,
                txn_date: tDate,
                category_name: finalCat,
                mode: tMode,
                description: tDesc.trim() || finalCat,
              });
              setTAmt('');
              setTDesc('');
              if (tCat === '__custom__') {
                setTCat(finalCat);
                setCustomCat('');
              }
            }}
            className="card p-4 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-center"
          >
            <div
              role="group"
              aria-label="Transaction type"
              className="relative col-span-2 sm:col-span-2 grid grid-cols-2 rounded-lg p-1 select-none"
              style={{
                backgroundColor: 'var(--bg-app)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-md will-change-transform"
                style={{
                  transform: tType === 'expense' ? 'translateX(0%)' : 'translateX(100%)',
                  transition:
                    'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 220ms ease, border-color 220ms ease',
                  backgroundColor: tType === 'expense' ? 'var(--status-danger-bg)' : 'var(--status-success-bg)',
                  border: `1px solid ${tType === 'expense' ? 'var(--status-danger-border)' : 'var(--status-success-border)'}`,
                }}
              />
              <button
                type="button"
                onClick={() => setTType('expense')}
                className="relative z-10 h-7 rounded-md text-xs font-semibold transition-colors duration-150"
                style={{
                  color: tType === 'expense' ? 'var(--status-danger-text)' : 'var(--text-muted)',
                }}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setTType('income')}
                className="relative z-10 h-7 rounded-md text-xs font-semibold transition-colors duration-150"
                style={{
                  color: tType === 'income' ? 'var(--status-success-text)' : 'var(--text-muted)',
                }}
              >
                Income
              </button>
            </div>
            <input
              className="input"
              type="number"
              step="0.01"
              min="0"
              max="1000000"
              placeholder="Amount (max ₹10L)"
              value={tAmt}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || Number(v) <= 1000000) setTAmt(v);
              }}
              required
            />
            <DatePicker value={tDate} onChange={(v) => v && setTDate(v)} title="Transaction date" />
            <select className="input min-w-0 truncate" value={tCat} onChange={(e) => setTCat(e.target.value)}>
              {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              <option value="__custom__">+ Custom…</option>
            </select>
            {tCat === '__custom__' && (
              <input
                className="input col-span-2 sm:col-span-2"
                placeholder="Type custom category (e.g. Gym, Chai)..."
                value={customCat}
                onChange={(e) => setCustomCat(e.target.value)}
                required
              />
            )}
            <select className="input" value={tMode} onChange={(e) => setTMode(e.target.value as PaymentMode)}>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
            <input className="input col-span-2 sm:col-span-5" placeholder="Description / note" value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
            <button type="submit" className="btn-primary col-span-2 sm:col-span-1">
              <Plus className="w-4 h-4" /> Add
            </button>
            <div className="col-span-2 sm:col-span-6 flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] font-mono uppercase tracking-wider mr-1" style={{ color: 'var(--text-muted)' }}>
                Quick:
              </span>
              {[50, 100, 200, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTAmt(String(Math.min(1000000, (Number(tAmt) || 0) + amt)))}
                  className="px-2.5 py-1 rounded-full text-[11px] font-mono font-medium tabular-nums transition-colors hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  +₹{amt}
                </button>
              ))}
              {tAmt && (
                <button
                  type="button"
                  onClick={() => setTAmt('')}
                  className="px-2 py-1 text-[11px] font-mono transition-colors hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Clear
                </button>
              )}
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input className="input pl-10" placeholder="Search description or category..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="input w-auto" value={datePreset} onChange={(e) => setDatePreset(e.target.value as 'all' | 'today' | 'week' | 'month')}>
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="week">Last 7 days</option>
              <option value="month">This month</option>
            </select>
            <select className="input w-auto" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
              <option value="all">All categories</option>
              {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="input w-auto" value={filterType} onChange={(e) => setFilterType(e.target.value as 'all' | TxnType)}>
              <option value="all">All types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </select>
            <select className="input w-auto" value={filterMode} onChange={(e) => setFilterMode(e.target.value as 'all' | PaymentMode)}>
              <option value="all">All modes</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </select>
            <button
              type="button"
              onClick={() => exportTransactionsCsv(filteredTxns, currency, `dayledger-money-${today}.csv`)}
              className="btn-secondary shrink-0"
              title="Export filtered transactions as CSV"
            >
              <Download className="w-4 h-4" /> CSV
            </button>
          </div>

          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTxns.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No matching transactions.</div>
            ) : (
              filteredTxns.map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-sm truncate flex items-center gap-2">
                      {t.description || t.category_name}
                      {t.source_type === 'group_split' && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                          Split share
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDisplayDate(t.txn_date)} · {t.category_name} · {t.mode.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`font-semibold text-sm ${t.type === 'income' ? 'text-emerald-600' : 'text-slate-900 dark:text-slate-100'}`}>
                      {t.type === 'income' ? '+' : '-'}{formatPaise(t.amount_paise, currency)}
                    </span>
                    <button
                      onClick={async () => {
                        const ok = await askConfirm(
                          `Delete "${t.description || t.category_name}"? You can undo or restore it from Trash for 30 days.`
                        );
                        if (ok) deleteTransaction(t.id);
                      }}
                      className="text-slate-400 hover:text-rose-600"
                      title="Delete transaction"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const paise = parseRupeesToPaise(bAmt);
              if (!paise) return;
              if (paise > 100000000) {
                alert('Maximum budget allowed is ₹10,00,000 (10 lakh).');
                return;
              }
              upsertBudget({ month, category_name: bCat === 'ALL' ? null : bCat, limit_paise: paise });
              setBAmt('');
            }}
            className="card p-4 flex flex-wrap gap-2.5"
          >
            <select className="input w-auto" value={bCat} onChange={(e) => setBCat(e.target.value)}>
              <option value="ALL">Overall monthly budget</option>
              {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              className="input w-40"
              type="number"
              step="0.01"
              min="0"
              max="1000000"
              placeholder="Limit (₹)"
              value={bAmt}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || Number(v) <= 1000000) setBAmt(v);
              }}
              required
            />
            <button type="submit" className="btn-primary">Save Budget</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {budgetAlerts.map(({ budget, spent, pct }) => (
              <div key={budget.id} className="card p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">{budget.category_name ?? 'Overall Monthly'}</div>
                  <button
                    onClick={async () => {
                      if (await askConfirm(`Delete ${budget.category_name ?? 'Overall Monthly'} budget?`)) {
                        deleteBudget(budget.id);
                      }
                    }}
                    className="text-slate-400 hover:text-rose-600"
                    title="Delete budget"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{formatPaise(spent, currency)} spent</span>
                  <span className="text-slate-500">of {formatPaise(budget.limit_paise, currency)} ({pct}%)</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'loans' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const paise = parseRupeesToPaise(lAmt);
              if (!paise || !lPerson.trim()) return;
              addLoan({
                direction: lDir,
                person_name: lPerson.trim(),
                principal_paise: paise,
                loan_date: todayIso(),
                due_date: lDue || undefined,
                note: lNote.trim() || undefined,
              });
              setLPerson('');
              setLAmt('');
              setLDue('');
              setLNote('');
            }}
            className="card p-4 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-center"
          >
            <select className="input" value={lDir} onChange={(e) => setLDir(e.target.value as LoanDirection)}>
              <option value="lent">I lent</option>
              <option value="borrowed">I borrowed</option>
            </select>
            <input className="input" placeholder="Person name" value={lPerson} onChange={(e) => setLPerson(e.target.value)} required />
            <input
              className="input"
              type="number"
              step="0.01"
              min="0"
              max="1000000"
              placeholder="Amount (₹)"
              value={lAmt}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || Number(v) <= 1000000) setLAmt(v);
              }}
              required
            />
            <DatePicker value={lDue} onChange={setLDue} placeholder="Due date" title="Due date" />
            <input className="input" placeholder="Note" value={lNote} onChange={(e) => setLNote(e.target.value)} />
            <button type="submit" className="btn-primary"><HandCoins className="w-4 h-4" /> Save</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.loans.map((loan) => {
              const repaid = loan.repayments.reduce((s, r) => s + r.amount_paise, 0);
              const left = Math.max(0, loan.principal_paise - repaid);
              return (
                <div key={loan.id} className="card p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold">
                        {loan.person_name}{' '}
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${loan.direction === 'lent' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                          {loan.direction === 'lent' ? 'Owes you' : 'You owe'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Total {formatPaise(loan.principal_paise, currency)} · Remaining {formatPaise(left, currency)}
                        {loan.due_date ? ` · Due ${loan.due_date}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        if (await askConfirm(`Delete loan with "${loan.person_name}"? You can undo or restore it from Trash for 30 days.`)) {
                          deleteLoan(loan.id);
                        }
                      }}
                      className="text-slate-400 hover:text-rose-600"
                      title="Delete loan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {!loan.settled && (
                    <div className="flex gap-2">
                      <input
                        className="input"
                        type="number"
                        step="0.01"
                        placeholder="Repayment (₹)"
                        min="0"
                        max="1000000"
                        value={repAmtMap[loan.id] ?? ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === '' || Number(v) <= 1000000) {
                            setRepAmtMap((m) => ({ ...m, [loan.id]: v }));
                          }
                        }}
                      />
                      <button
                        onClick={() => {
                          const paise = parseRupeesToPaise(repAmtMap[loan.id] ?? '');
                          if (!paise) return;
                          addLoanRepayment(loan.id, { amount_paise: paise, repaid_date: todayIso(), mode: 'upi' });
                          setRepAmtMap((m) => ({ ...m, [loan.id]: '' }));
                        }}
                        className="btn-secondary shrink-0"
                      >
                        Record
                      </button>
                    </div>
                  )}
                  {loan.settled && <div className="text-xs font-medium text-emerald-600">Fully settled</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'recurring' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const paise = parseRupeesToPaise(rAmt);
              if (!paise || !rDesc.trim()) return;
              addRecurringRule({
                type: 'expense',
                amount_paise: paise,
                category_name: rCat,
                mode: 'upi',
                description: rDesc.trim(),
                cadence: rCadence,
                next_run_date: todayIso(),
                active: true,
              });
              setRDesc('');
              setRAmt('');
            }}
            className="card p-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5"
          >
            <input className="input" placeholder="Description" value={rDesc} onChange={(e) => setRDesc(e.target.value)} required />
            <input
              className="input"
              type="number"
              step="0.01"
              min="0"
              max="1000000"
              placeholder="Amount (₹)"
              value={rAmt}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || Number(v) <= 1000000) setRAmt(v);
              }}
              required
            />
            <select className="input" value={rCat} onChange={(e) => setRCat(e.target.value)}>
              {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="input" value={rCadence} onChange={(e) => setRCadence(e.target.value as RecurringCadence)}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
            <button type="submit" className="btn-primary"><Repeat className="w-4 h-4" /> Add Rule</button>
          </form>

          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            {data.recurringRules.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium text-sm">{r.description}</div>
                  <div className="text-xs text-slate-500">
                    {formatPaise(r.amount_paise, currency)} · {r.cadence} · {r.category_name} · Next {r.next_run_date}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => runRecurringRule(r.id)} className="btn-secondary">
                    <Play className="w-3.5 h-3.5" /> Log now
                  </button>
                  <button
                    onClick={async () => {
                      if (await askConfirm(`Delete recurring rule "${r.description}"?`)) {
                        deleteRecurringRule(r.id);
                      }
                    }}
                    className="text-slate-400 hover:text-rose-600"
                    title="Delete rule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
