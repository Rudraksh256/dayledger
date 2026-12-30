import React, { useRef, useState } from 'react';
import { Plus, Trash2, Check, X, ChevronLeft, ChevronRight, Flame, Pencil } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { addDays, todayIso } from '../../lib/dates';
import { askConfirm } from '../../components/ui/ConfirmModal';
import { DatePicker } from '../../components/ui/DatePicker';

function daysBetween(startIso: string, endIso: string): number {
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  return Math.max(1, Math.round((e - s) / (24 * 60 * 60 * 1000)) + 1);
}

export const ChallengesTab: React.FC = () => {
  const { data, createChallenge, updateChallenge, addChallengeRule, removeChallengeRule, setChallengeLog, deleteChallenge } = useStore();
  const today = todayIso();

  const [activeId, setActiveId] = useState<string>(data.challenges[0]?.id ?? '');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [layoutMode, setLayoutMode] = useState<'table' | 'list'>('table');
  const todayColRef = useRef<HTMLTableCellElement | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [extendDays, setExtendDays] = useState('30');

  // Create form
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 29));
  const [bulkRules, setBulkRules] = useState('');

  // Edit form
  const [editTitle, setEditTitle] = useState('');
  const [editStartDate, setEditStartDate] = useState(today);
  const [editEndDate, setEditEndDate] = useState(addDays(today, 29));
  const [editBulkRules, setEditBulkRules] = useState('');

  // Add single rule
  const [newRule, setNewRule] = useState('');

  const challenges = data.challenges ?? [];
  const active = challenges.find((c) => c.id === activeId) ?? challenges[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const lines = bulkRules
      .split('\n')
      .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    createChallenge(title.trim(), startDate, endDate, lines);
    setTitle('');
    setBulkRules('');
    setShowCreate(false);
  };

  const openEdit = () => {
    if (!active) return;
    setEditTitle(active.title);
    setEditStartDate(active.start_date);
    setEditEndDate(active.end_date);
    setEditBulkRules(active.rules.map((r) => r.label).join('\n'));
    setShowCreate(false);
    setShowEdit(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !editTitle.trim()) return;
    const lines = editBulkRules
      .split('\n')
      .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    updateChallenge(active.id, {
      title: editTitle.trim(),
      start_date: editStartDate,
      end_date: editEndDate,
      rules: lines,
    });
    setShowEdit(false);
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !newRule.trim()) return;
    addChallengeRule(active.id, newRule.trim());
    setNewRule('');
  };

  const totalDays = active ? daysBetween(active.start_date, active.end_date) : 0;
  const clampedDate = active
    ? selectedDate < active.start_date
      ? active.start_date
      : selectedDate > active.end_date
      ? active.end_date
      : selectedDate
    : today;

  const dayNumber = active ? daysBetween(active.start_date, clampedDate) : 1;
  const isLockedDay = clampedDate !== today;
  const dayLogs = active?.logs[clampedDate] ?? {};
  const doneToday = active ? active.rules.filter((r) => dayLogs[r.id] === 'done').length : 0;
  const dayPct = active && active.rules.length > 0 ? Math.round((doneToday / active.rules.length) * 100) : 0;

  // Overall completion across challenge
  const totalPossible = active ? active.rules.length * totalDays : 0;
  const totalDone = active
    ? Object.values(active.logs).reduce(
        (sum, day) => sum + active.rules.filter((r) => day[r.id] === 'done').length,
        0
      )
    : 0;
  const overallPct = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2">
          {challenges.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className="px-3.5 py-2 rounded-full text-xs font-medium shrink-0 transition-colors"
              style={{
                backgroundColor: active?.id === c.id ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
                color: active?.id === c.id ? 'var(--pill-active-text)' : 'var(--pill-text)',
                border: `1px solid ${active?.id === c.id ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
              }}
            >
              {c.title}
            </button>
          ))}
        </div>
        <button onClick={() => setShowCreate((v) => !v)} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" /> New Challenge
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="card p-5 space-y-3">
          <h3 className="font-semibold text-sm">Create Custom Challenge</h3>
          <input
            className="input"
            placeholder="Challenge title (e.g. January Challenge)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Start date</span>
              <DatePicker value={startDate} onChange={(v) => v && setStartDate(v)} />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>End date ({daysBetween(startDate, endDate)} days)</span>
              <DatePicker value={endDate} onChange={(v) => v && setEndDate(v)} />
            </label>
          </div>
          <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
            <span>Challenge habits (one per line, numbers optional)</span>
            <textarea
              rows={5}
              className="input resize-none"
              placeholder={'1. 3L+ Water Daily\n2. 8 Hours Sleep\n3. Read 10 Pages\n4. 10K Steps'}
              value={bulkRules}
              onChange={(e) => setBulkRules(e.target.value)}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Challenge</button>
          </div>
        </form>
      )}

      {showEdit && active && (
        <form onSubmit={handleSaveEdit} className="card p-5 space-y-3">
          <h3 className="font-semibold text-sm">Edit Challenge</h3>
          <input
            className="input"
            placeholder="Challenge title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Start date</span>
              <DatePicker value={editStartDate} onChange={(v) => v && setEditStartDate(v)} />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>End date ({daysBetween(editStartDate, editEndDate)} days)</span>
              <DatePicker value={editEndDate} onChange={(v) => v && setEditEndDate(v)} />
            </label>
          </div>
          <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
            <span>Challenge habits (one per line, numbers optional)</span>
            <textarea
              rows={5}
              className="input resize-none"
              placeholder={'1. 3L+ Water Daily\n2. 8 Hours Sleep\n3. Read 10 Pages\n4. 10K Steps'}
              value={editBulkRules}
              onChange={(e) => setEditBulkRules(e.target.value)}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowEdit(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Changes</button>
          </div>
        </form>
      )}

      {!active ? (
        <div className="card p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          No challenges yet. Click New Challenge to create a custom date-range habit list.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Challenge Header + Progress */}
          <div className="card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="meta-label !text-[10px] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" style={{ color: 'var(--status-warn-text)' }} />
                  {active.start_date} to {active.end_date} · {totalDays} days
                </div>
                <h2 className="text-xl font-semibold mt-1">{active.title}</h2>
                {(active.id === 'ch-jan-30' || active.title === 'Default Challenge (Starter)') && (
                  <p className="text-xs mt-1 max-w-xl" style={{ color: 'var(--text-muted)' }}>
                    This is your starter challenge. You can edit it to match your goals or delete it and create a new challenge that suits you.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openEdit}
                  className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                  title="Edit challenge"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (await askConfirm(`Delete challenge "${active.title}"? You can create a new one anytime.`)) {
                      deleteChallenge(active.id);
                    }
                  }}
                  className="p-2 rounded-lg transition-colors hover:text-rose-500"
                  style={{ color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}
                  title="Delete challenge"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}>
                <div className="meta-label !text-[9px]">Day</div>
                <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                  {dayNumber}/{totalDays}
                </div>
              </div>
              <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}>
                <div className="meta-label !text-[9px]">Today</div>
                <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                  {doneToday}/{active.rules.length}
                </div>
              </div>
              <div className="rounded-lg p-3" style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}>
                <div className="meta-label !text-[9px]">Overall</div>
                <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{overallPct}%</div>
              </div>
            </div>

            <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${dayPct}%`, backgroundColor: 'var(--status-ok)' }}
              />
            </div>

            {(today > active.end_date ||
              (today === active.end_date &&
                active.rules.length > 0 &&
                active.rules.every((r) => Boolean(active.logs[today]?.[r.id])))) && (
              <div
                className="rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--status-success-bg)',
                  border: '1px solid var(--status-success-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: 'var(--status-success-text)' }}>
                    Challenge complete — {totalDays} planned days finished
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Do you want to continue? Pick a new end date to keep your streak and history.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    <span>Days:</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={extendDays}
                      onChange={(e) => setExtendDays(e.target.value.replace(/\D/g, ''))}
                      placeholder="30"
                      className="input w-16 py-1 px-2 text-xs text-center tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={!extendDays || Number(extendDays) < 1}
                    onClick={() => {
                      const days = Math.max(1, Number(extendDays) || 30);
                      const base = today > active.end_date ? today : active.end_date;
                      updateChallenge(active.id, {
                        title: active.title,
                        start_date: active.start_date,
                        end_date: addDays(base, days),
                      });
                    }}
                    className="btn-primary text-xs py-1.5 px-3 shrink-0 disabled:opacity-45"
                  >
                    Continue +{extendDays || '0'}d
                  </button>
                </div>
              </div>
            )}

            {/* Day selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDays(clampedDate, -1))}
                  disabled={clampedDate <= active.start_date}
                  className="btn-secondary p-2"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <DatePicker value={clampedDate} onChange={(v) => v && setSelectedDate(v)} />
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDays(clampedDate, 1))}
                  disabled={clampedDate >= active.end_date}
                  className="btn-secondary p-2"
                  aria-label="Next day"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLayoutMode('table')}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: layoutMode === 'table' ? 'var(--pill-active-bg)' : 'var(--bg-app)',
                    color: layoutMode === 'table' ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  All Days Grid
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('list')}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: layoutMode === 'list' ? 'var(--pill-active-bg)' : 'var(--bg-app)',
                    color: layoutMode === 'list' ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  Day List
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(today);
                    if (layoutMode === 'table') {
                      setTimeout(() => {
                        todayColRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                      }, 0);
                    }
                  }}
                  className="btn-secondary text-xs py-1.5"
                >
                  Today
                </button>
              </div>
            </div>
          </div>

          {/* Notion-style Side-by-Side All-Days Matrix */}
          {layoutMode === 'table' && (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto subtle-scroll">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-app)', borderBottom: '1px solid var(--border-subtle)' }}>
                      <th
                        className="sticky left-0 z-10 px-3 py-2.5 text-left font-mono uppercase text-[10px] min-w-[180px]"
                        style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-muted)', borderRight: '1px solid var(--border-subtle)' }}
                      >
                        Habit
                      </th>
                      {Array.from({ length: totalDays }, (_, i) => {
                        const dIso = addDays(active.start_date, i);
                        const isTodayCol = dIso === today;
                        return (
                          <th
                            key={dIso}
                            ref={isTodayCol ? todayColRef : undefined}
                            title={dIso}
                            className="px-1.5 py-2 text-center font-mono text-[10px] tabular-nums min-w-[34px]"
                            style={{
                              color: isTodayCol ? 'var(--pill-active-text)' : 'var(--text-muted)',
                              backgroundColor: isTodayCol ? 'var(--pill-active-bg)' : 'transparent',
                            }}
                          >
                            D{i + 1}
                          </th>
                        );
                      })}
                      <th
                        className="sticky right-0 z-10 px-3 py-2.5 text-right font-mono uppercase text-[10px] min-w-[60px]"
                        style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-muted)', borderLeft: '1px solid var(--border-subtle)' }}
                      >
                        %
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {active.rules.map((rule, rIdx) => {
                      const ruleDoneCount = Array.from({ length: totalDays }, (_, i) => {
                        const dIso = addDays(active.start_date, i);
                        return active.logs[dIso]?.[rule.id] === 'done' ? 1 : 0;
                      }).reduce<number>((a, b) => a + b, 0);
                      const rulePct = totalDays > 0 ? Math.round((ruleDoneCount / totalDays) * 100) : 0;
                      return (
                        <tr key={rule.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td
                            className="sticky left-0 z-10 px-3 py-2 font-medium truncate max-w-[200px]"
                            style={{ backgroundColor: 'var(--bg-surface)', borderRight: '1px solid var(--border-subtle)' }}
                            title={rule.label}
                          >
                            <span className="font-mono text-[10px] mr-1.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              {rIdx + 1}.
                            </span>
                            {rule.label}
                          </td>
                          {Array.from({ length: totalDays }, (_, i) => {
                            const dIso = addDays(active.start_date, i);
                            const st = active.logs[dIso]?.[rule.id];
                            const isTodayCol = dIso === today;
                            return (
                              <td
                                key={dIso}
                                className="p-1 text-center"
                                style={{
                                  backgroundColor: isTodayCol ? 'var(--accent-soft)' : 'transparent',
                                }}
                              >
                                <button
                                  type="button"
                                  disabled={!isTodayCol}
                                  onClick={() => {
                                    if (!isTodayCol) return;
                                    const next = st === 'done' ? 'missed' : st === 'missed' ? null : 'done';
                                    setChallengeLog(active.id, dIso, rule.id, next);
                                  }}
                                  title={`${rule.label} · ${dIso}${!isTodayCol ? ' (locked)' : ' — click to toggle'}`}
                                  className="w-6 h-6 rounded inline-flex items-center justify-center transition-colors disabled:cursor-not-allowed"
                                  style={{
                                    backgroundColor:
                                      st === 'done'
                                        ? 'var(--status-ok)'
                                        : st === 'missed'
                                        ? 'var(--status-err)'
                                        : 'var(--bg-app)',
                                    color: st === 'done' ? '#0b0c10' : st === 'missed' ? '#ffffff' : 'transparent',
                                    border: `1px solid ${st ? 'transparent' : 'var(--border-subtle)'}`,
                                    opacity: !isTodayCol && !st ? 0.45 : 1,
                                  }}
                                >
                                  {st === 'done' ? <Check className="w-3.5 h-3.5" /> : st === 'missed' ? <X className="w-3.5 h-3.5" /> : null}
                                </button>
                              </td>
                            );
                          })}
                          <td
                            className="sticky right-0 z-10 px-3 py-2 text-right font-mono text-[11px] tabular-nums"
                            style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)', borderLeft: '1px solid var(--border-subtle)' }}
                          >
                            {rulePct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {/* Add rule row below grid */}
              <form onSubmit={handleAddRule} className="p-3 flex gap-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <input
                  className="input py-1.5 text-xs"
                  placeholder="Add another habit to this challenge..."
                  value={newRule}
                  onChange={(e) => setNewRule(e.target.value)}
                />
                <button type="submit" disabled={!newRule.trim()} className="btn-primary py-1.5 text-xs shrink-0">
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </form>
            </div>
          )}

          {/* Numbered Checklist (Day List mode) */}
          {layoutMode === 'list' && (
          <>
          {isLockedDay && (
            <div
              className="rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--status-warn-bg)',
                color: 'var(--status-warn-text)',
                border: '1px solid var(--status-warn-border)',
              }}
            >
              <span>
                {clampedDate < today
                  ? 'Past day is locked. Habits cannot be edited after the day ends.'
                  : 'Future day is locked. Check in on that day.'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className="underline shrink-0"
              >
                Today
              </button>
            </div>
          )}
          <div className="card divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {active.rules.length === 0 ? (
              <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                No habits in this challenge yet. Add one below.
              </div>
            ) : (
              active.rules.map((rule, idx) => {
                const status = dayLogs[rule.id];
                const isDone = status === 'done';
                const isMissed = status === 'missed';
                return (
                  <div key={rule.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-6 text-right text-xs font-mono tabular-nums shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {idx + 1}.
                      </span>
                      <span
                        className={`text-sm font-medium truncate ${isDone ? 'line-through opacity-75' : ''}`}
                        style={{
                          color: isDone
                            ? 'var(--status-success-text)'
                            : isMissed
                            ? 'var(--status-danger-text)'
                            : 'var(--text-primary)',
                        }}
                      >
                        {rule.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isLockedDay}
                        onClick={() => setChallengeLog(active.id, clampedDate, rule.id, isDone ? null : 'done')}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: isDone ? 'var(--status-ok)' : 'var(--bg-app)',
                          color: isDone ? '#0b0c10' : 'var(--status-ok)',
                          border: '1px solid var(--border-subtle)',
                        }}
                        title={isLockedDay ? 'Locked — only today can be edited' : 'Done'}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isLockedDay}
                        onClick={() => setChallengeLog(active.id, clampedDate, rule.id, isMissed ? null : 'missed')}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: isMissed ? 'var(--status-err)' : 'var(--bg-app)',
                          color: isMissed ? '#ffffff' : 'var(--status-err)',
                          border: '1px solid var(--border-subtle)',
                        }}
                        title={isLockedDay ? 'Locked — only today can be edited' : 'Not done'}
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (await askConfirm(`Remove "${rule.label}" from this challenge?`)) {
                            removeChallengeRule(active.id, rule.id);
                          }
                        }}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors hover:text-rose-500"
                        style={{ color: 'var(--text-muted)' }}
                        title="Remove rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* Add new habit to challenge */}
            <form onSubmit={handleAddRule} className="p-3.5 flex gap-2">
              <input
                className="input"
                placeholder="Add another habit to this challenge..."
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
              />
              <button type="submit" disabled={!newRule.trim()} className="btn-primary shrink-0">
                <Plus className="w-4 h-4" /> Add
              </button>
            </form>
          </div>
          </>
          )}
        </div>
      )}
    </div>
  );
};
