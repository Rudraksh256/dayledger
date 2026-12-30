import React, { useEffect, useState } from 'react';
import { askConfirm } from '../../components/ui/ConfirmModal';
import { ShieldCheck, Trash2, Lock, Check } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { MAX_USERS } from '../../lib/userCap';

export const AdminPage: React.FC = () => {
  const { data, isAdmin, removeAllowedEmail, updateXpConfig, updateXpLevelTitle } = useStore();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [titleDrafts, setTitleDrafts] = useState<Record<number, string>>(() =>
    Object.fromEntries(data.xpLevels.map((l) => [l.level, l.title]))
  );
  const [titlesSaved, setTitlesSaved] = useState(false);

  useEffect(() => {
    setTitleDrafts(Object.fromEntries(data.xpLevels.map((l) => [l.level, l.title])));
  }, [data.xpLevels]);

  const handleSaveTitles = () => {
    data.xpLevels.forEach((lvl) => {
      const next = (titleDrafts[lvl.level] ?? lvl.title).trim();
      if (next && next !== lvl.title) {
        updateXpLevelTitle(lvl.level, next);
      }
    });
    setTitlesSaved(true);
    setTimeout(() => setTitlesSaved(false), 2000);
  };

  if (!isAdmin) {
    return (
      <div className="card p-8 text-center text-sm text-slate-500">
        Admin access required.
      </div>
    );
  }

  const used = data.allowedEmails.length;
  const pct = Math.min(100, Math.round((used / MAX_USERS) * 100));
  const atCap = used >= MAX_USERS;

  const handleRemove = async (targetEmail: string) => {
    setError('');
    setMessage('');
    const err = await removeAllowedEmail(targetEmail);
    if (err) setError(err);
    else setMessage(`Removed ${targetEmail}.`);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-6 h-6" style={{ color: 'var(--status-ok)' }} /> Admin - Invite List
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Invite-only access capped at {MAX_USERS} registered users, enforced on the server.
        </p>
      </div>

      {/* Strict Privacy Notice */}
      <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-4 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
        <Lock className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Privacy enforced:</strong> As admin, you can only add/remove invited email addresses and see seat usage. You <strong>cannot</strong> view other users' habits, attendance, personal money, budgets, or loans.
        </span>
      </div>

      {/* Capacity Meter */}
      <section className="card p-5 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Registered User Capacity</span>
          <span
            className="font-mono font-bold tabular-nums"
            style={{ color: atCap ? 'var(--status-danger-text)' : 'var(--status-ok)' }}
          >
            {used} / {MAX_USERS} places used
          </span>
        </div>
        <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              backgroundColor: atCap ? 'var(--status-err)' : pct >= 80 ? 'var(--status-warn-text)' : 'var(--status-ok)',
            }}
          />
        </div>
        <p className="text-xs text-slate-500">
          {atCap
            ? 'All 30 seats are used. Anyone else attempting to sign up sees: "This app is invite-only. Ask the admin for access."'
            : `${MAX_USERS - used} seat(s) remaining. Group invite links cannot bypass this limit.`}
        </p>
      </section>

      {/* Invite List */}
      <section className="card divide-y divide-slate-100 dark:divide-slate-800">
        {data.allowedEmails.map((entry) => (
          <div key={entry.email} className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium text-sm truncate flex items-center gap-2">
                {entry.email}
                {entry.is_admin && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                    Admin
                  </span>
                )}
              </div>
              {entry.note && <div className="text-xs text-slate-500">{entry.note}</div>}
            </div>
            <button
              onClick={async () => {
                if (await askConfirm(`Remove "${entry.email}" from the invite list?`)) {
                  void handleRemove(entry.email);
                }
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              title="Remove from invite list"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </section>

      {/* Admin XP Rules Editor (no code changes needed) */}
      <section className="card p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-sm">XP Rules (Admin Configurable)</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Split expenses and settlements never earn or remove XP.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              ['habit_xp', 'Habit XP'],
              ['habit_daily_cap', 'Habit cap / day'],
              ['all_habits_bonus_xp', 'All habits bonus'],
              ['all_habits_min_count', 'Min habits for bonus'],
              ['class_xp', 'Class XP'],
              ['class_daily_cap', 'Class cap / day'],
              ['expense_xp', 'Expense XP'],
              ['expense_daily_cap', 'Expense cap / day'],
              ['streak_7_xp', '7-day streak XP'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>{label}</span>
              <input
                type="number"
                min={0}
                className="input tabular-nums"
                value={data.xpConfig[key]}
                onChange={(e) => updateXpConfig({ [key]: Math.max(0, Number(e.target.value)) })}
              />
            </label>
          ))}
        </div>
      </section>

      {/* Admin Level Titles Editor */}
      <section className="card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-sm">Level Titles (1 to 12)</h2>
          <button
            type="button"
            onClick={handleSaveTitles}
            className="btn-primary text-xs px-3 py-1.5"
          >
            {titlesSaved ? (
              <>
                <Check className="w-3.5 h-3.5" /> Saved
              </>
            ) : (
              'Save Titles'
            )}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {data.xpLevels.map((lvl) => (
            <div key={lvl.level} className="flex items-center gap-2">
              <span
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-mono font-semibold tabular-nums text-[#0a0a0a] shrink-0 w-14"
                style={{ backgroundColor: lvl.badge_color }}
              >
                Lv {lvl.level}
              </span>
              <input
                className="input py-1.5 text-xs flex-1 min-w-0"
                value={titleDrafts[lvl.level] ?? lvl.title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitleDrafts((prev) => ({ ...prev, [lvl.level]: val }));
                  setTitlesSaved(false);
                }}
              />
              <span className="text-[10px] font-mono tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                {lvl.min_xp.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
