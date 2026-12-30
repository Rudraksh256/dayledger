import React, { useState } from 'react';
import { askConfirm } from '../../components/ui/ConfirmModal';
import { Plus, Flame, Award, SkipForward, Archive, Trash2, Check, Minus, Pencil, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { addDays, todayIso, WEEKDAY_LABELS } from '../../lib/dates';
import type { Habit, HabitFrequency, HabitKind } from '../../types/models';
import { ChallengesTab } from './ChallengesTab';

function computeStreaks(habit: Habit, logs: Array<{ log_date: string; status: string; count: number }>) {
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  const today = todayIso();
  let current = 0;
  let best = 0;
  let running = 0;
  let doneDays = 0;

  // Walk last 90 days forward for best streak & completion %
  for (let i = 89; i >= 0; i--) {
    const d = addDays(today, -i);
    const l = byDate.get(d);
    const isDone = l && l.status === 'done' && l.count >= habit.target_count;
    const isSkipped = l && l.status === 'skipped';
    if (isDone) {
      running += 1;
      doneDays += 1;
      if (running > best) best = running;
    } else if (isSkipped) {
      // Skip preserves streak without incrementing count
    } else if (d !== today) {
      running = 0;
    }
  }

  // Walk backwards from today for current streak
  for (let i = 0; i < 90; i++) {
    const d = addDays(today, -i);
    const l = byDate.get(d);
    const isDone = l && l.status === 'done' && l.count >= habit.target_count;
    const isSkipped = l && l.status === 'skipped';
    if (isDone) current += 1;
    else if (isSkipped) continue;
    else if (i === 0) continue; // today not yet completed doesn't break streak
    else break;
  }

  const completionPct = Math.round((doneDays / 30) * 100);
  return { current, best, completionPct: Math.min(100, completionPct) };
}

export const HabitsPage: React.FC = () => {
  const { data, addHabit, updateHabit, deleteHabit, upsertHabitLog } = useStore();
  const [view, setView] = useState<'habits' | 'challenges'>('habits');
  const [showArchived, setShowArchived] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<HabitKind>('boolean');
  const [targetCount, setTargetCount] = useState(8);
  const [unit, setUnit] = useState('glasses');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [timesPerWeek, setTimesPerWeek] = useState(4);
  const [color, setColor] = useState('#6366f1');
  const [notes, setNotes] = useState('');
  const [reminder, setReminder] = useState('');
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [editName, setEditName] = useState('');
  const [editTarget, setEditTarget] = useState(1);
  const [editUnit, setEditUnit] = useState('');
  const [editReminder, setEditReminder] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [noteInputMap, setNoteInputMap] = useState<Record<string, string>>({});

  const openEditHabit = (h: Habit) => {
    setEditingHabit(h);
    setEditName(h.name);
    setEditTarget(h.target_count);
    setEditUnit(h.unit ?? '');
    setEditReminder(h.reminder_time ?? '');
    setEditNotes(h.notes ?? '');
  };

  const handleSaveEditHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabit || !editName.trim()) return;
    updateHabit(editingHabit.id, {
      name: editName.trim(),
      target_count: editingHabit.kind === 'count' ? Math.max(1, editTarget) : 1,
      unit: editingHabit.kind === 'count' ? editUnit.trim() || undefined : undefined,
      reminder_time: editReminder || undefined,
      notes: editNotes.trim() || undefined,
    });
    setEditingHabit(null);
  };

  const today = todayIso();
  const heatmapDays = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));
  const visible = data.habits.filter((h) => Boolean(h.archived) === showArchived);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addHabit({
      name: name.trim(),
      kind,
      target_count: kind === 'count' ? Math.max(1, targetCount) : 1,
      unit: kind === 'count' ? unit : undefined,
      frequency,
      weekdays: frequency === 'weekdays' ? weekdays : [],
      times_per_week: frequency === 'times_per_week' ? timesPerWeek : undefined,
      color,
      notes: notes.trim() || undefined,
      reminder_time: reminder || undefined,
    });
    setName('');
    setNotes('');
    setReminder('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Habits</h1>
          <p className="text-sm text-slate-500">Private to you · Streaks, skip days, and 28-day heatmap</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowArchived((v) => !v)} className="btn-secondary">
            <Archive className="w-4 h-4" /> {showArchived ? 'Active' : 'Archived'}
          </button>
          <button onClick={() => setShowForm((v) => !v)} className="btn-primary">
            <Plus className="w-4 h-4" /> New Habit
          </button>
        </div>
      </div>

      {/* Sub-tab switcher: Daily Habits | Custom Challenges */}
      <div className="flex gap-2">
        <button
          onClick={() => setView('habits')}
          className="px-4 py-2 rounded-full text-xs font-medium transition-colors"
          style={{
            backgroundColor: view === 'habits' ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
            color: view === 'habits' ? 'var(--pill-active-text)' : 'var(--pill-text)',
            border: `1px solid ${view === 'habits' ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
          }}
        >
          Daily Habits
        </button>
        <button
          onClick={() => setView('challenges')}
          className="px-4 py-2 rounded-full text-xs font-medium transition-colors"
          style={{
            backgroundColor: view === 'challenges' ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
            color: view === 'challenges' ? 'var(--pill-active-text)' : 'var(--pill-text)',
            border: `1px solid ${view === 'challenges' ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
          }}
        >
          Challenges ({data.challenges?.length ?? 0})
        </button>
      </div>

      {view === 'challenges' ? (
        <ChallengesTab />
      ) : (
        <>
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(() => {
          const activeList = data.habits.filter((h) => !h.archived);
          const doneToday = activeList.filter((h) => {
            const l = data.habitLogs.find((x) => x.habit_id === h.id && x.log_date === today);
            return l && l.status === 'done' && l.count >= h.target_count;
          }).length;
          const stats = activeList.map((h) => computeStreaks(h, data.habitLogs.filter((l) => l.habit_id === h.id)));
          const bestStreak = stats.reduce((m, s) => Math.max(m, s.best), 0);
          const avgPct = stats.length ? Math.round(stats.reduce((sum, s) => sum + s.completionPct, 0) / stats.length) : 0;
          return [
            { label: 'Active Habits', value: String(activeList.length), sub: 'Tracked' },
            { label: 'Done Today', value: `${doneToday}/${activeList.length}`, sub: 'Check-ins' },
            { label: 'Best Streak', value: `${bestStreak}d`, sub: 'All time' },
            { label: '30d Completion', value: `${avgPct}%`, sub: 'Average' },
          ].map((k) => (
            <div key={k.label} className="card p-4">
              <div className="meta-label !text-[10px]">{k.label}</div>
              <div className="text-2xl font-semibold tabular-nums mt-1 tracking-[-0.02em]">{k.value}</div>
              <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{k.sub}</div>
            </div>
          ));
        })()}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input className="input" placeholder="Habit name (e.g. Drink 8 glasses of water)" value={name} onChange={(e) => setName(e.target.value)} required />
            <div className="flex gap-2">
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as HabitKind)}>
                <option value="boolean">Yes / No</option>
                <option value="count">Count target</option>
              </select>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-12 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer" />
            </div>
            {kind === 'count' && (
              <>
                <input className="input" type="number" min={1} value={targetCount} onChange={(e) => setTargetCount(Number(e.target.value))} placeholder="Target count" />
                <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit (glasses, pages, mins)" />
              </>
            )}
            <select className="input" value={frequency} onChange={(e) => setFrequency(e.target.value as HabitFrequency)}>
              <option value="daily">Every day</option>
              <option value="weekdays">Specific weekdays</option>
              <option value="times_per_week">X times per week</option>
            </select>
            {frequency === 'times_per_week' && (
              <input className="input" type="number" min={1} max={7} value={timesPerWeek} onChange={(e) => setTimesPerWeek(Number(e.target.value))} />
            )}
            <input className="input" type="time" value={reminder} onChange={(e) => setReminder(e.target.value)} title="Reminder time" />
            <input className="input" placeholder="Optional note" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {frequency === 'weekdays' && (
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_LABELS.map((lbl, idx) => (
                <button
                  type="button"
                  key={lbl}
                  onClick={() => setWeekdays((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    weekdays.includes(idx)
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Habit</button>
          </div>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          {showArchived ? 'No archived habits.' : 'No habits yet. Create your first habit to start building streaks.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((h) => {
            const logs = data.habitLogs.filter((l) => l.habit_id === h.id);
            const todayLog = logs.find((l) => l.log_date === today);
            const count = todayLog?.count ?? 0;
            const isDone = todayLog?.status === 'done' && count >= h.target_count;
            const isSkipped = todayLog?.status === 'skipped';
            const streaks = computeStreaks(h, logs);

            return (
              <div key={h.id} className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-semibold">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: h.color }} />
                      {h.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {h.frequency === 'daily' ? 'Daily' : h.frequency === 'times_per_week' ? `${h.times_per_week}× / week` : h.weekdays.map((d) => WEEKDAY_LABELS[d]).join(', ')}
                      {h.reminder_time ? ` · Reminder ${h.reminder_time}` : ''}
                    </div>
                    {h.notes && <p className="text-xs text-slate-400 mt-1">{h.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEditHabit(h)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400" title="Edit habit">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => updateHabit(h.id, { archived: !h.archived })} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400" title={h.archived ? 'Restore' : 'Archive'}>
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (await askConfirm(`Delete habit "${h.name}"? You can undo or restore it from Trash for 30 days.`)) {
                          deleteHabit(h.id);
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-600"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {h.kind === 'count' ? (
                      <>
                        <button
                          onClick={() => upsertHabitLog({ habit_id: h.id, log_date: today, status: 'done', count: Math.max(0, count - 1) })}
                          className="btn-secondary p-2"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-sm font-semibold min-w-[80px] text-center">
                          {count} / {h.target_count} {h.unit}
                        </span>
                        <button
                          onClick={() => upsertHabitLog({ habit_id: h.id, log_date: today, status: 'done', count: count + 1 })}
                          className="btn-primary py-1.5 px-3"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => upsertHabitLog({ habit_id: h.id, log_date: today, status: 'done', count: isDone ? 0 : 1 })}
                        className={isDone ? 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium bg-emerald-600 text-white' : 'btn-primary'}
                      >
                        <Check className="w-4 h-4" /> {isDone ? 'Completed' : 'Mark Done'}
                      </button>
                    )}
                    <button
                      onClick={() => upsertHabitLog({ habit_id: h.id, log_date: today, status: 'skipped', count: 0 })}
                      className={`btn-secondary ${isSkipped ? 'ring-2 ring-amber-400' : ''}`}
                      title="Skip today without breaking streak"
                    >
                      <SkipForward className="w-3.5 h-3.5" /> {isSkipped ? 'Skipped' : 'Skip'}
                    </button>
                  </div>
                </div>

                {/* Stats */}
                <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                    <Flame className="w-3.5 h-3.5" /> {streaks.current}d streak
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" /> Best {streaks.best}d
                  </span>
                  <span>{streaks.completionPct}% (30d)</span>
                </div>

                {/* 28-day Heatmap */}
                <div>
                  <div className="grid grid-cols-14 gap-1" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
                    {heatmapDays.map((d) => {
                      const l = logs.find((x) => x.log_date === d);
                      const done = l && l.status === 'done' && l.count >= h.target_count;
                      const skipped = l && l.status === 'skipped';
                      const isToday = d === today;
                      return (
                        <button
                          key={d}
                          type="button"
                          disabled={!isToday}
                          title={`${d}: ${done ? 'Done' : skipped ? 'Skipped' : 'Missed'}${!isToday ? ' (locked)' : ''}`}
                          onClick={() => {
                            if (!isToday) return;
                            upsertHabitLog({ habit_id: h.id, log_date: d, status: done ? 'skipped' : 'done', count: done ? 0 : h.target_count });
                          }}
                          className={`aspect-square rounded-sm transition ${
                            !isToday ? 'cursor-not-allowed opacity-85' : 'hover:opacity-80'
                          } ${
                            done
                              ? 'bg-emerald-500'
                              : skipped
                              ? 'bg-amber-400/80'
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Inline daily note */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const noteVal = (noteInputMap[h.id] ?? todayLog?.note ?? '').trim();
                    upsertHabitLog({
                      habit_id: h.id,
                      log_date: today,
                      status: todayLog?.status ?? 'done',
                      count: todayLog?.count ?? 0,
                      note: noteVal || undefined,
                    });
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    className="input py-1.5 text-xs"
                    placeholder="Add a note for today..."
                    value={noteInputMap[h.id] ?? todayLog?.note ?? ''}
                    onChange={(e) => setNoteInputMap((m) => ({ ...m, [h.id]: e.target.value }))}
                  />
                  <button type="submit" className="btn-secondary py-1 px-2.5 text-xs shrink-0">
                    Save
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Habit Modal */}
      {editingHabit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
          onClick={() => setEditingHabit(null)}
        >
          <form
            onSubmit={handleSaveEditHabit}
            className="card w-full max-w-sm p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Edit Habit</h3>
              <button type="button" onClick={() => setEditingHabit(null)} style={{ color: 'var(--text-muted)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Name</span>
              <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </label>
            {editingHabit.kind === 'count' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                  <span>Target</span>
                  <input type="number" min={1} className="input" value={editTarget} onChange={(e) => setEditTarget(Number(e.target.value))} />
                </label>
                <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                  <span>Unit</span>
                  <input className="input" value={editUnit} onChange={(e) => setEditUnit(e.target.value)} />
                </label>
              </div>
            )}
            <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Reminder time</span>
              <input type="time" className="input" value={editReminder} onChange={(e) => setEditReminder(e.target.value)} />
            </label>
            <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Notes</span>
              <input className="input" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingHabit(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
    </div>
  );
};
