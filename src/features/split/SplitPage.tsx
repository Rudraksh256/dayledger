import React, { useState } from 'react';
import {
  Plus,
  QrCode,
  UserPlus,
  Trash2,
  MessageSquare,
  Paperclip,
  CheckCircle2,
  ExternalLink,
  Copy,
  History,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useStore } from '../../context/StoreContext';
import {
  buildUpiLink,
  calculateShares,
  computeMemberBalances,
  formatPaise,
  parseRupeesToPaise,
  simplifyDebts,
} from '../../lib/money';
import { todayIso } from '../../lib/dates';
import { computeLevelProgress } from '../../lib/xp';
import { askConfirm } from '../../components/ui/ConfirmModal';
import { DatePicker } from '../../components/ui/DatePicker';
import type { SplitGroup, SplitMethod } from '../../types/models';

const SPLIT_CATEGORIES = ['Food', 'Hostel', 'Travel', 'Utilities', 'Fun', 'Other'];

export const SplitPage: React.FC = () => {
  const {
    data,
    userId,
    createGroup,
    addGroupMember,
    toggleSimplifyDebts,
    addGroupExpense,
    deleteGroupExpense,
    addGroupComment,
    addGroupReceipt,
    addGroupSettlement,
    respondGroupSettlement,
  } = useStore();

  const [activeGroupId, setActiveGroupId] = useState<string>(data.groups[0]?.id ?? '');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupError, setNewGroupError] = useState('');
  const [newGroupKind, setNewGroupKind] = useState<SplitGroup['kind']>('hostel');
  const [showInvite, setShowInvite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Add member
  const [memberName, setMemberName] = useState('');
  const [memberUpi, setMemberUpi] = useState('');

  // Add expense
  const [showExpForm, setShowExpForm] = useState(false);
  const [expDesc, setExpDesc] = useState('');
  const [expTotal, setExpTotal] = useState('');
  const [expDate, setExpDate] = useState(todayIso());
  const [expCat, setExpCat] = useState('Food');
  const [customExpCat, setCustomExpCat] = useState('');
  const splitCustomCategories = Array.from(
    new Set(
      data.groups
        .flatMap((g) => g.expenses.map((e) => e.category_name))
        .filter((c): c is string => Boolean(c) && !SPLIT_CATEGORIES.includes(c))
    )
  );
  const allSplitCategories = [
    ...splitCustomCategories,
    ...SPLIT_CATEGORIES.filter((c) => c !== 'Other'),
    'Other',
  ];
  const [expPayerId, setExpPayerId] = useState('');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [splitInputs, setSplitInputs] = useState<Record<string, string>>({});
  const [expError, setExpError] = useState('');

  // Comments
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  // Settle form
  const [settleFrom, setSettleFrom] = useState('');
  const [settleTo, setSettleTo] = useState('');
  const [settleAmt, setSettleAmt] = useState('');

  const group = data.groups.find((g) => g.id === activeGroupId) ?? data.groups[0];
  const currency = group?.currency ?? data.settings.currency;

  const balances = group ? computeMemberBalances(group.members, group.expenses, group.settlements) : {};
  const simplified = group && group.simplify_debts ? simplifyDebts(balances) : simplifyDebts(balances);
  const myMember = group?.members.find((m) => m.user_id === userId);

  const memberNameById = (id: string) => group?.members.find((m) => m.id === id)?.display_name ?? 'Member';
  const inviteUrl = group ? `${window.location.origin}/?join=${group.invite_token}` : '';

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!group) return;
    const totalPaise = parseRupeesToPaise(expTotal);
    const participants = selectedIds.length > 0 ? selectedIds : group.members.map((m) => m.id);
    const payer = expPayerId || myMember?.id || group.members[0]?.id;
    if (!totalPaise || !payer) return;

    if (totalPaise > 100000000) {
      setExpError('Maximum amount allowed is ₹10,00,000 (10 lakh).');
      return;
    }

    const rawInputs = participants.map((id) => {
      const val = Number(splitInputs[id] ?? (splitMethod === 'equal' ? 1 : 0));
      return {
        member_id: id,
        value: splitMethod === 'exact' ? Math.round(val * 100) : val,
      };
    });

    const calc = calculateShares(totalPaise, splitMethod, rawInputs);
    if (calc.error) {
      setExpError(calc.error);
      return;
    }

    const finalExpCat = expCat === '__custom__' ? customExpCat.trim() || 'Other' : expCat;
    setExpError('');
    addGroupExpense(group.id, {
      description: expDesc.trim(),
      total_paise: totalPaise,
      expense_date: expDate,
      category_name: finalExpCat,
      split_method: splitMethod,
      payers: [{ member_id: payer, amount_paise: totalPaise }],
      shares: calc.shares,
    });
    setExpDesc('');
    setExpTotal('');
    setSplitInputs({});
    if (expCat === '__custom__') {
      setExpCat(finalExpCat);
      setCustomExpCat('');
    }
    setShowExpForm(false);
  };

  const handleReceiptUpload = (expenseId: string, file?: File) => {
    if (!file || !group) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        addGroupReceipt(group.id, expenseId, file.name, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Split with Friends</h1>
          <p className="text-sm text-slate-500">
            Friends see <strong>only</strong> this group's Split data — never your private tabs
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newGroupName.trim()) {
              setNewGroupError('Group name is required.');
              return;
            }
            setNewGroupError('');
            createGroup(newGroupName.trim(), newGroupKind);
            setNewGroupName('');
          }}
          className="flex flex-col items-end gap-1"
        >
          <div className="flex gap-2">
            <input
              className="input w-40"
              style={newGroupError ? { borderColor: 'var(--status-danger-border)' } : undefined}
              placeholder="New group..."
              value={newGroupName}
              onChange={(e) => {
                setNewGroupName(e.target.value);
                if (newGroupError) setNewGroupError('');
              }}
            />
            <select className="input w-auto" value={newGroupKind} onChange={(e) => setNewGroupKind(e.target.value as SplitGroup['kind'])}>
              <option value="hostel">Hostel</option>
              <option value="trip">Trip</option>
              <option value="project">Project</option>
            </select>
            <button type="submit" className="btn-primary shrink-0"><Plus className="w-4 h-4" /> Group</button>
          </div>
          {newGroupError && (
            <span className="text-[11px] font-medium" style={{ color: 'var(--status-danger-text)' }}>
              {newGroupError}
            </span>
          )}
        </form>
      </div>

      {/* Group selector pills (scrollable single row on mobile) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 pb-1 -mx-1 px-1">
        {data.groups.map((g) => (
          <button
            key={g.id}
            onClick={() => setActiveGroupId(g.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition shrink-0 ${
              group?.id === g.id
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {g.name} ({g.members.length})
          </button>
        ))}
      </div>

      {!group ? (
        <div className="card p-10 text-center text-sm text-slate-500">Create a group to start splitting bills.</div>
      ) : (
        <div className="space-y-6">
          {/* Group Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(() => {
              const totalSpend = group.expenses.reduce((s, e) => s + e.total_paise, 0);
              const myBal = myMember ? balances[myMember.id] ?? 0 : 0;
              const pendingSt = group.settlements.filter((s) => s.status === 'pending').length;
              return [
                { label: 'Total Group Spend', value: formatPaise(totalSpend, currency), color: 'var(--text-primary)', sub: `${group.expenses.length} expenses` },
                { label: 'Your Net Balance', value: myBal > 0 ? `+${formatPaise(myBal, currency)}` : formatPaise(myBal, currency), color: myBal > 0 ? 'var(--status-success-text)' : myBal < 0 ? 'var(--status-danger-text)' : 'var(--text-primary)', sub: myBal > 0 ? 'Owed to you' : myBal < 0 ? 'You owe' : 'Settled' },
                { label: 'Pending Settles', value: String(pendingSt), color: pendingSt > 0 ? 'var(--status-warn-text)' : 'var(--text-primary)', sub: 'Awaiting confirm' },
                { label: 'Members', value: String(group.members.length), color: 'var(--text-primary)', sub: 'XP excluded' },
              ].map((k) => (
                <div key={k.label} className="card p-4">
                  <div className="meta-label !text-[10px]">{k.label}</div>
                  <div className="text-xl sm:text-2xl font-semibold tabular-nums mt-1 tracking-[-0.02em]" style={{ color: k.color }}>
                    {k.value}
                  </div>
                  <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{k.sub}</div>
                </div>
              ));
            })()}
          </div>

          {/* Group Header Actions */}
          <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{group.name}</h2>
              <p className="text-xs text-slate-500 capitalize">
                {group.kind} · {group.members.length} members · Integer paise rounding
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  const lines = [
                    `DayLedger Split Summary: ${group.name}`,
                    `Total spent: ${formatPaise(group.expenses.reduce((s, e) => s + e.total_paise, 0), currency)}`,
                    '',
                    ...group.members.map((m) => {
                      const b = balances[m.id] ?? 0;
                      return b > 0
                        ? `- ${m.display_name}: gets ${formatPaise(b, currency)}`
                        : b < 0
                        ? `- ${m.display_name}: owes ${formatPaise(-b, currency)}`
                        : `- ${m.display_name}: settled`;
                    }),
                  ];
                  if (simplified.length > 0) {
                    lines.push('', 'Who pays whom:');
                    for (const d of simplified) {
                      lines.push(`- ${memberNameById(d.from_member_id)} -> ${memberNameById(d.to_member_id)}: ${formatPaise(d.amount_paise, currency)}`);
                    }
                  }
                  void navigator.clipboard.writeText(lines.join('\n'));
                  setCopiedSummary(true);
                  setTimeout(() => setCopiedSummary(false), 1800);
                }}
                className="btn-secondary"
              >
                <Copy className="w-4 h-4" /> {copiedSummary ? 'Copied!' : 'Copy Summary'}
              </button>
              <button onClick={() => setShowInvite(true)} className="btn-secondary">
                <QrCode className="w-4 h-4" /> Invite / QR
              </button>
              <button onClick={() => toggleSimplifyDebts(group.id)} className="btn-secondary">
                Simplify debts: {group.simplify_debts ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => {
                  setSelectedIds(group.members.map((m) => m.id));
                  setExpPayerId(myMember?.id ?? group.members[0]?.id ?? '');
                  setShowExpForm((v) => !v);
                }}
                className="btn-primary"
              >
                <Plus className="w-4 h-4" /> Add Expense
              </button>
            </div>
          </div>

          {/* Add Expense Form */}
          {showExpForm && (
            <form onSubmit={handleAddExpense} className="card p-5 space-y-4">
              <h3 className="font-semibold">New Group Expense</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input className="input sm:col-span-2" placeholder="Description (e.g. Grocery run)" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} required />
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  min="0"
                  max="1000000"
                  placeholder="Total (max ₹10L)"
                  value={expTotal}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '' || Number(v) <= 1000000) setExpTotal(v);
                  }}
                  required
                />
                <DatePicker value={expDate} onChange={(v) => v && setExpDate(v)} title="Expense date" />
                <select className="input" value={expPayerId} onChange={(e) => setExpPayerId(e.target.value)}>
                  {group.members.map((m) => <option key={m.id} value={m.id}>Paid by {m.display_name}</option>)}
                </select>
                <select className="input" value={splitMethod} onChange={(e) => setSplitMethod(e.target.value as SplitMethod)}>
                  <option value="equal">Equal</option>
                  <option value="exact">Exact amounts (₹)</option>
                  <option value="percentage">Percentage (%)</option>
                  <option value="shares">By shares</option>
                </select>
                <select className="input min-w-0 truncate" value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                  {allSplitCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="__custom__">+ Custom…</option>
                </select>
                {expCat === '__custom__' && (
                  <input
                    className="input sm:col-span-2"
                    placeholder="Type custom category (e.g. Tickets, Snacks)..."
                    value={customExpCat}
                    onChange={(e) => setCustomExpCat(e.target.value)}
                    required
                  />
                )}
              </div>
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">Split between:</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {group.members.map((m) => {
                    const checked = selectedIds.includes(m.id);
                    return (
                      <div key={m.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                            )
                          }
                        />
                        <span className="text-sm flex-1 truncate">{m.display_name}</span>
                        {splitMethod !== 'equal' && checked && (
                          <input
                            type="number"
                            step="0.01"
                            className="input w-20 py-1 text-xs"
                            placeholder={splitMethod === 'percentage' ? '%' : splitMethod === 'exact' ? '₹' : 'wt'}
                            value={splitInputs[m.id] ?? ''}
                            onChange={(e) => setSplitInputs((p) => ({ ...p, [m.id]: e.target.value }))}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              {expError && <p className="text-xs text-rose-600 font-medium">{expError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowExpForm(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Save & Sync Share</button>
              </div>
            </form>
          )}

          {/* Balances & Who pays whom */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="card p-5 space-y-3">
              <h3 className="font-semibold">Member Balances</h3>
              <div className="space-y-2">
                {group.members.map((m) => {
                  const bal = balances[m.id] ?? 0;
                  const memberXp =
                    m.user_id === userId
                      ? data.xpEvents.reduce((s, e) => s + e.xp_amount, 0)
                      : data.squadProfiles.find((p) => p.user_id === m.user_id)?.total_xp ?? null;
                  const lvl = memberXp !== null ? computeLevelProgress(memberXp, data.xpLevels) : null;
                  return (
                    <div key={m.id} className="flex items-center justify-between text-sm p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium truncate">{m.display_name}</span>
                        {lvl && (
                          <span
                            className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums text-[#0a0a0a] shrink-0"
                            style={{ backgroundColor: lvl.badgeColor }}
                            title={lvl.title}
                          >
                            Lv {lvl.level}
                          </span>
                        )}
                        {!m.user_id && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">Unjoined</span>}
                      </div>
                      <span className={`font-semibold ${bal > 0 ? 'text-emerald-600' : bal < 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                        {bal > 0 ? `gets ${formatPaise(bal, currency)}` : bal < 0 ? `owes ${formatPaise(-bal, currency)}` : 'settled'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!memberName.trim()) return;
                  addGroupMember(group.id, memberName.trim(), memberUpi.trim() || undefined);
                  setMemberName('');
                  setMemberUpi('');
                }}
                className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
              >
                <input className="input flex-1 min-w-[120px]" placeholder="Add friend name" value={memberName} onChange={(e) => setMemberName(e.target.value)} />
                <input className="input w-32" placeholder="UPI ID (opt)" value={memberUpi} onChange={(e) => setMemberUpi(e.target.value)} />
                <button type="submit" className="btn-secondary"><UserPlus className="w-4 h-4" /> Add</button>
              </form>
            </section>

            <section className="card p-5 space-y-3">
              <h3 className="font-semibold">Who Should Pay Whom</h3>
              {simplified.length === 0 ? (
                <p className="text-sm text-slate-500 py-3">Everyone is settled up!</p>
              ) : (
                <div className="space-y-2">
                  {simplified.map((d, i) => {
                    const payee = group.members.find((m) => m.id === d.to_member_id);
                    const upiHref = payee?.upi_id
                      ? buildUpiLink(payee.upi_id, payee.display_name, d.amount_paise, `${group.name} settle`)
                      : null;
                    return (
                      <div
                        key={i}
                        className="p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-sm"
                        style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}
                      >
                        <span className="min-w-0">
                          <strong>{memberNameById(d.from_member_id)}</strong> → <strong>{memberNameById(d.to_member_id)}</strong>:{' '}
                          <span className="font-bold font-mono tabular-nums" style={{ color: 'var(--status-ok)' }}>
                            {formatPaise(d.amount_paise, currency)}
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {upiHref && (
                            <a href={upiHref} className="btn-secondary py-1 px-2.5 text-xs">
                              <ExternalLink className="w-3 h-3" /> UPI
                            </a>
                          )}
                          <button
                            onClick={() =>
                              addGroupSettlement(group.id, {
                                from_member_id: d.from_member_id,
                                to_member_id: d.to_member_id,
                                amount_paise: d.amount_paise,
                                settled_date: todayIso(),
                              })
                            }
                            className="btn-primary py-1 px-2.5 text-xs"
                          >
                            Settle
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pending / recent settlements */}
              {group.settlements.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase">Settlements</div>
                  {group.settlements.map((st) => (
                    <div key={st.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        {memberNameById(st.from_member_id)} paid {memberNameById(st.to_member_id)}{' '}
                        <strong>{formatPaise(st.amount_paise, currency)}</strong> ({st.status})
                      </span>
                      {st.status === 'pending' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => respondGroupSettlement(group.id, st.id, 'confirmed')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white font-medium"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Confirm
                          </button>
                          <button
                            onClick={() => respondGroupSettlement(group.id, st.id, 'rejected')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-600/90 text-white font-medium"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Manual partial settlement */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const paise = parseRupeesToPaise(settleAmt);
                  if (!paise || !settleFrom || !settleTo || settleFrom === settleTo) return;
                  addGroupSettlement(group.id, {
                    from_member_id: settleFrom,
                    to_member_id: settleTo,
                    amount_paise: paise,
                    settled_date: todayIso(),
                  });
                  setSettleAmt('');
                }}
                className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
              >
                <select className="input w-auto" value={settleFrom} onChange={(e) => setSettleFrom(e.target.value)}>
                  <option value="">From...</option>
                  {group.members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
                </select>
                <select className="input w-auto" value={settleTo} onChange={(e) => setSettleTo(e.target.value)}>
                  <option value="">To...</option>
                  {group.members.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}
                </select>
                <input className="input w-24" type="number" step="0.01" placeholder="₹" value={settleAmt} onChange={(e) => setSettleAmt(e.target.value)} />
                <button type="submit" className="btn-secondary">Record</button>
              </form>
            </section>
          </div>

          {/* Expenses list with comments & receipts */}
          <section className="space-y-3">
            <h3 className="font-semibold">Shared Expenses</h3>
            {group.expenses.map((exp) => (
              <div key={exp.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{exp.description}</div>
                    <div className="text-xs text-slate-500">
                      {exp.expense_date} · {exp.category_name} · {exp.split_method} split · Paid by{' '}
                      {exp.payers.map((p) => `${memberNameById(p.member_id)} (${formatPaise(p.amount_paise, currency)})`).join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-base">{formatPaise(exp.total_paise, currency)}</span>
                    <button
                      onClick={async () => {
                        if (await askConfirm(`Delete group expense "${exp.description}"? This will also remove your synced share from Personal Money.`)) {
                          deleteGroupExpense(group.id, exp.id);
                        }
                      }}
                      className="text-slate-400 hover:text-rose-600"
                      title="Delete expense"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {exp.shares.map((s) => (
                    <span key={s.member_id} className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                      {memberNameById(s.member_id)}: {formatPaise(s.share_paise, currency)}
                    </span>
                  ))}
                </div>

                {/* Receipts */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="btn-secondary py-1 px-2.5 text-xs cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5" /> Attach receipt
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleReceiptUpload(exp.id, e.target.files?.[0])} />
                  </label>
                  {exp.receipts.map((r) => (
                    <a key={r.id} href={r.data_url} target="_blank" rel="noreferrer" className="text-xs text-brand-600 hover:underline">
                      {r.name}
                    </a>
                  ))}
                </div>

                {/* Comments */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {exp.comments.map((c) => (
                    <div key={c.id} className="text-xs flex items-center gap-1.5">
                      <MessageSquare className="w-3 h-3 text-slate-400" />
                      <strong>{memberNameById(c.author_member_id)}:</strong> {c.body}
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input
                      className="input py-1.5 text-xs"
                      placeholder="Add a comment..."
                      value={commentText[exp.id] ?? ''}
                      onChange={(e) => setCommentText((p) => ({ ...p, [exp.id]: e.target.value }))}
                    />
                    <button
                      onClick={() => {
                        const body = (commentText[exp.id] ?? '').trim();
                        if (!body) return;
                        addGroupComment(group.id, exp.id, myMember?.id ?? group.members[0].id, body);
                        setCommentText((p) => ({ ...p, [exp.id]: '' }));
                      }}
                      className="btn-secondary py-1.5 text-xs shrink-0"
                    >
                      Post
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Activity log */}
          <section className="card p-5 space-y-2.5">
            <h3 className="font-semibold flex items-center gap-2 text-sm">
              <History className="w-4 h-4 text-slate-500" /> Activity Log
            </h3>
            {group.activity.map((a) => (
              <div key={a.id} className="text-xs text-slate-600 dark:text-slate-400 flex justify-between gap-2">
                <span>{a.summary}</span>
                <span className="text-slate-400 shrink-0">{new Date(a.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* Invite / QR Modal */}
      {showInvite && group && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowInvite(false)}>
          <div className="card w-full max-w-sm p-6 space-y-4 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Invite to {group.name}</h3>
              <button onClick={() => setShowInvite(false)} className="text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="bg-white p-4 rounded-2xl inline-block mx-auto border border-slate-100">
              <QRCodeSVG value={inviteUrl} size={180} />
            </div>
            <div className="flex gap-2">
              <input className="input text-xs" readOnly value={inviteUrl} />
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(inviteUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="btn-primary shrink-0"
              >
                <Copy className="w-4 h-4" /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Unjoined friends can claim their placeholder name when they open this invite link.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
