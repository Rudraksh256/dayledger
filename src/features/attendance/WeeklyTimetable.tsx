import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Plus, Trash2, X, Clock, MapPin } from 'lucide-react';
import { askConfirm } from '../../components/ui/ConfirmModal';
import type { Subject, TimetableSlot } from '../../types/models';

const START_HOUR = 7;
const END_HOUR = 20; // 8 PM exclusive
const HOUR_HEIGHT = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function startOfWeek(d: Date): Date {
  const res = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  res.setDate(res.getDate() - res.getDay());
  return res;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

interface PositionedSlot {
  slot: TimetableSlot;
  top: number;
  height: number;
  col: number;
  cols: number;
}

function layoutDaySlots(slots: TimetableSlot[]): PositionedSlot[] {
  const sorted = [...slots].sort((a, b) => a.start_time.localeCompare(b.start_time));
  const groups: TimetableSlot[][] = [];
  let currentGroup: TimetableSlot[] = [];
  let groupEnd = -1;

  for (const s of sorted) {
    const start = parseMinutes(s.start_time);
    const end = Math.max(start + 30, parseMinutes(s.end_time));
    if (currentGroup.length === 0 || start < groupEnd) {
      currentGroup.push(s);
      groupEnd = Math.max(groupEnd, end);
    } else {
      groups.push(currentGroup);
      currentGroup = [s];
      groupEnd = end;
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  const out: PositionedSlot[] = [];
  for (const grp of groups) {
    const colEnds: number[] = [];
    const assigned: Array<{ slot: TimetableSlot; col: number }> = [];
    for (const s of grp) {
      const start = parseMinutes(s.start_time);
      const end = Math.max(start + 30, parseMinutes(s.end_time));
      let col = colEnds.findIndex((e) => e <= start);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(end);
      } else {
        colEnds[col] = end;
      }
      assigned.push({ slot: s, col });
    }
    const cols = Math.max(1, colEnds.length);
    for (const { slot, col } of assigned) {
      const sMin = Math.max(START_HOUR * 60, parseMinutes(slot.start_time));
      const eMin = Math.min(END_HOUR * 60, Math.max(sMin + 30, parseMinutes(slot.end_time)));
      out.push({
        slot,
        top: ((sMin - START_HOUR * 60) / 60) * HOUR_HEIGHT,
        height: ((eMin - sMin) / 60) * HOUR_HEIGHT,
        col,
        cols,
      });
    }
  }
  return out;
}

interface Props {
  subjects: Subject[];
  timetable: TimetableSlot[];
  onAddSlot: (slot: Omit<TimetableSlot, 'id'>) => void;
  onDeleteSlot: (id: string) => void;
}

export const WeeklyTimetable: React.FC<Props> = ({
  subjects,
  timetable,
  onAddSlot,
  onDeleteSlot,
}) => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [now, setNow] = useState(() => new Date());

  // Modal state for creating or editing a slot
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [formSubjectId, setFormSubjectId] = useState(subjects[0]?.id ?? '');
  const [formDay, setFormDay] = useState(new Date().getDay());
  const [formStart, setFormStart] = useState('09:00');
  const [formEnd, setFormEnd] = useState('10:00');
  const [formRoom, setFormRoom] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const weekDays = useMemo(() => {
    const base = startOfWeek(new Date());
    base.setDate(base.getDate() + weekOffset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return d;
    });
  }, [weekOffset]);

  const monthLabel = useMemo(() => {
    const first = weekDays[0];
    const last = weekDays[6];
    const fmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
    if (first.getMonth() === last.getMonth()) return fmt.format(first);
    const m1 = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(first);
    const m2 = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(last);
    return `${m1} - ${m2}`;
  }, [weekDays]);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;
  const nowTop = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

  const openCreate = (dayIdx: number, hour: number) => {
    if (subjects.length === 0) return;
    setEditingSlot(null);
    setFormSubjectId(subjects[0].id);
    setFormDay(dayIdx);
    setFormStart(`${pad2(hour)}:00`);
    setFormEnd(`${pad2(Math.min(END_HOUR, hour + 1))}:00`);
    setFormRoom('');
    setModalOpen(true);
  };

  const openEdit = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setFormSubjectId(slot.subject_id);
    setFormDay(slot.weekday);
    setFormStart(slot.start_time);
    setFormEnd(slot.end_time);
    setFormRoom(slot.room ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubjectId) return;
    if (editingSlot) {
      onDeleteSlot(editingSlot.id);
    }
    onAddSlot({
      subject_id: formSubjectId,
      weekday: formDay,
      start_time: formStart,
      end_time: formEnd > formStart ? formEnd : formStart,
      room: formRoom.trim() || undefined,
    });
    setModalOpen(false);
  };

  const handleDelete = async () => {
    if (!editingSlot) return;
    const sub = subjects.find((s) => s.id === editingSlot.subject_id);
    if (await askConfirm(`Remove "${sub?.name ?? 'Class'}" (${editingSlot.start_time} to ${editingSlot.end_time})?`)) {
      onDeleteSlot(editingSlot.id);
      setModalOpen(false);
    }
  };

  return (
    <section className="card overflow-hidden">
      {/* Apple Calendar-style Header Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold tracking-[-0.02em]">{monthLabel}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="w-7 h-7 rounded-md inline-flex items-center justify-center transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}
              aria-label="Previous week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="px-2.5 h-7 rounded-md text-xs font-medium transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{ color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="w-7 h-7 rounded-md inline-flex items-center justify-center transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{ color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}
              aria-label="Next week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openCreate(new Date().getDay(), 9)}
          disabled={subjects.length === 0}
          className="btn-primary text-xs py-1.5 px-3 shrink-0 disabled:opacity-45"
        >
          <Plus className="w-3.5 h-3.5" /> Add Class
        </button>
      </div>

      {/* Calendar Scroll Container (vertical + horizontal with sticky day header) */}
      <div className="overflow-auto max-h-[580px] overscroll-auto">
        <div className="min-w-[680px]">
          {/* Days Header */}
          <div
            className="grid border-b sticky top-0 z-30"
            style={{
              gridTemplateColumns: '56px repeat(7, minmax(0, 1fr))',
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div />
            {weekDays.map((d, idx) => {
              const isToday = isSameDay(d, now);
              return (
                <div
                  key={idx}
                  className="py-2.5 text-center border-l"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="text-[10px] font-mono uppercase tracking-[0.1em]"
                    style={{ color: isToday ? 'var(--status-danger-text)' : 'var(--text-muted)' }}
                  >
                    {DAY_LABELS[d.getDay()]}
                  </div>
                  <div
                    className="mt-0.5 mx-auto w-7 h-7 rounded-full inline-flex items-center justify-center text-sm font-semibold tabular-nums"
                    style={{
                      backgroundColor: isToday ? '#ef4444' : 'transparent',
                      color: isToday ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {d.getDate()}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Continuous Hourly Grid */}
          <div
            className="relative grid"
            style={{
              gridTemplateColumns: '56px repeat(7, minmax(0, 1fr))',
              height: `${HOURS.length * HOUR_HEIGHT}px`,
              backgroundColor: 'var(--bg-app)',
            }}
          >
            {/* Left Time Ruler */}
            <div className="relative select-none" style={{ backgroundColor: 'var(--bg-surface)' }}>
              {HOURS.map((h, i) => (
                <div
                  key={h}
                  className="absolute right-2 text-[10px] font-mono tabular-nums"
                  style={{
                    top: `${i * HOUR_HEIGHT - 6}px`,
                    color: 'var(--text-muted)',
                    display: i === 0 ? 'none' : 'block',
                  }}
                >
                  {formatHourLabel(h)}
                </div>
              ))}
            </div>

            {/* 7 Day Columns */}
            {weekDays.map((d, colIdx) => {
              const dayIdx = d.getDay();
              const isToday = isSameDay(d, now);
              const positioned = layoutDaySlots(timetable.filter((t) => t.weekday === dayIdx));

              return (
                <div
                  key={colIdx}
                  className="relative border-l"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  {/* Hour slot click targets & hairline dividers */}
                  {HOURS.map((h, i) => (
                    <button
                      key={h}
                      type="button"
                      onDoubleClick={() => openCreate(dayIdx, h)}
                      title={`Double-click to add class on ${DAY_LABELS[dayIdx]} at ${formatHourLabel(h)}`}
                      className="w-full block border-t transition-colors hover:bg-[var(--accent-soft)] focus:outline-none"
                      style={{
                        height: `${HOUR_HEIGHT}px`,
                        borderColor: i === 0 ? 'transparent' : 'var(--border-subtle)',
                      }}
                    />
                  ))}

                  {/* Class Event Cards */}
                  {positioned.map(({ slot, top, height, col, cols }) => {
                    const sub = subjects.find((s) => s.id === slot.subject_id);
                    const color = sub?.color ?? '#6366f1';
                    const widthPct = 100 / cols;
                    const leftPct = col * widthPct;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(slot);
                        }}
                        className="absolute rounded-lg px-2 py-1 text-left overflow-hidden transition-transform duration-150 hover:scale-[1.01] hover:z-20 cursor-pointer"
                        style={{
                          top: `${top + 1}px`,
                          height: `${Math.max(24, height - 2)}px`,
                          left: `calc(${leftPct}% + 2px)`,
                          width: `calc(${widthPct}% - 4px)`,
                          backgroundColor: `color-mix(in srgb, ${color} 18%, var(--bg-surface))`,
                          borderLeft: `3px solid ${color}`,
                          borderTop: `1px solid color-mix(in srgb, ${color} 30%, transparent)`,
                          borderRight: `1px solid color-mix(in srgb, ${color} 30%, transparent)`,
                          borderBottom: `1px solid color-mix(in srgb, ${color} 30%, transparent)`,
                        }}
                      >
                        <div
                          className="text-[11px] font-semibold leading-tight truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {sub?.name ?? 'Subject'}
                        </div>
                        <div
                          className="text-[10px] font-mono tabular-nums truncate mt-0.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {slot.start_time} - {slot.end_time}
                        </div>
                        {slot.room && height >= 48 && (
                          <div
                            className="text-[10px] truncate"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {slot.room}
                          </div>
                        )}
                      </button>
                    );
                  })}

                  {/* Red current-time indicator line */}
                  {isToday && showNowLine && (
                    <div
                      className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                      style={{ top: `${nowTop}px` }}
                    >
                      <span className="w-2 h-2 -ml-1 rounded-full bg-red-500 shrink-0" />
                      <span className="flex-1 h-[1.5px] bg-red-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Create / Edit Class Modal (portaled to body so it always centers on screen) */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
            onClick={() => setModalOpen(false)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSave}
              className="w-full max-w-sm rounded-xl p-5 space-y-4 shadow-2xl"
              style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  {editingSlot ? 'Edit Class' : 'Add Recurring Class'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-md hover:bg-[var(--bg-surface-hover)]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <span>Subject</span>
                <select
                  className="input"
                  value={formSubjectId}
                  onChange={(e) => setFormSubjectId(e.target.value)}
                  required
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <span>Repeats every</span>
                <select
                  className="input"
                  value={formDay}
                  onChange={(e) => setFormDay(Number(e.target.value))}
                >
                  {DAY_LABELS.map((lbl, i) => (
                    <option key={lbl} value={i}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Start
                  </span>
                  <input
                    type="time"
                    className="input tabular-nums"
                    value={formStart}
                    onChange={(e) => setFormStart(e.target.value)}
                    required
                  />
                </label>
                <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> End
                  </span>
                  <input
                    type="time"
                    className="input tabular-nums"
                    value={formEnd}
                    onChange={(e) => setFormEnd(e.target.value)}
                    required
                  />
                </label>
              </div>

              <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Room (optional)
                </span>
                <input
                  className="input"
                  placeholder="e.g. LH-201"
                  value={formRoom}
                  onChange={(e) => setFormRoom(e.target.value)}
                />
              </label>

              <div className="flex items-center justify-between gap-2 pt-1">
                {editingSlot ? (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary text-xs py-1.5 px-3">
                    {editingSlot ? 'Save' : 'Add'}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body
        )}
    </section>
  );
};
