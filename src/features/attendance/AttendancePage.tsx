import React, { useState } from 'react';
import { Plus, Trash2, Undo2, AlertTriangle, CheckCircle2, Calculator, Pencil, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { computeAttendanceStats, projectSemesterEnd } from '../../lib/attendance';
import { todayIso, WEEKDAY_LABELS } from '../../lib/dates';
import type { AttendanceStatus, Subject } from '../../types/models';
import { DatePicker } from '../../components/ui/DatePicker';

export const AttendancePage: React.FC = () => {
  const { data, addSubject, updateSubject, deleteSubject, addTimetableSlot, deleteTimetableSlot, markAttendance, removeAttendanceLog } = useStore();
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [showAdd, setShowAdd] = useState(false);
  const [subName, setSubName] = useState('');
  const [teacher, setTeacher] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [targetPct, setTargetPct] = useState(75);
  const [initAtt, setInitAtt] = useState(0);
  const [initTot, setInitTot] = useState(0);

  // Timetable slot form
  const [ttSubject, setTtSubject] = useState('');
  const [ttDay, setTtDay] = useState(new Date().getDay());
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('10:00');
  const [ttRoom, setTtRoom] = useState('');

  // Quick standalone Attendance Target Calculator
  const [quickTotal, setQuickTotal] = useState(40);
  const [quickAttended, setQuickAttended] = useState(26);
  const [quickTarget, setQuickTarget] = useState(75);

  // What-if / projection state
  const [calcSubId, setCalcSubId] = useState('');
  const [remainingClasses, setRemainingClasses] = useState(20);
  const [attendPlanned, setAttendPlanned] = useState(16);

  const [lastMarked, setLastMarked] = useState<{ subjectId: string; date: string; slotIndex: number } | null>(null);
  const [editingSub, setEditingSub] = useState<Subject | null>(null);
  const [eName, setEName] = useState('');
  const [eTeacher, setETeacher] = useState('');
  const [eTarget, setETarget] = useState(75);
  const [eInitAtt, setEInitAtt] = useState(0);
  const [eInitTot, setEInitTot] = useState(0);

  const openEditSubject = (s: Subject) => {
    setEditingSub(s);
    setEName(s.name);
    setETeacher(s.teacher_name ?? '');
    setETarget(s.target_pct);
    setEInitAtt(s.initial_attended);
    setEInitTot(s.initial_total);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub || !eName.trim()) return;
    const safeTot = Math.max(0, Math.floor(eInitTot));
    const safeAtt = Math.min(safeTot, Math.max(0, Math.floor(eInitAtt)));
    updateSubject(editingSub.id, {
      name: eName.trim(),
      teacher_name: eTeacher.trim() || undefined,
      target_pct: Math.min(100, Math.max(1, Math.round(eTarget))),
      initial_attended: safeAtt,
      initial_total: safeTot,
    });
    setEditingSub(null);
  };

  const subjects = data.subjects.filter((s) => !s.archived);
  const statsBySubject = subjects.map((s) => {
    const logs = data.attendanceLogs.filter(
      (l) => l.subject_id === s.id && (l.status === 'present' || l.status === 'absent')
    );
    const attended = s.initial_attended + logs.filter((l) => l.status === 'present').length;
    const total = s.initial_total + logs.length;
    return { subject: s, stats: computeAttendanceStats(attended, total, s.target_pct) };
  });

  const overallAtt = statsBySubject.reduce((a, b) => a + b.stats.attended, 0);
  const overallTot = statsBySubject.reduce((a, b) => a + b.stats.total, 0);
  const overall = computeAttendanceStats(overallAtt, overallTot, 75);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    addSubject({
      name: subName.trim(),
      teacher_name: teacher.trim() || undefined,
      color,
      target_pct: Math.min(100, Math.max(1, targetPct)),
      initial_attended: Math.min(initAtt, initTot),
      initial_total: initTot,
    });
    setSubName('');
    setTeacher('');
    setInitAtt(0);
    setInitTot(0);
    setShowAdd(false);
  };

  const handleMark = (subjectId: string, status: AttendanceStatus) => {
    markAttendance({ subject_id: subjectId, class_date: selectedDate, slot_index: 1, status });
    setLastMarked({ subjectId, date: selectedDate, slotIndex: 1 });
  };

  const activeCalc = statsBySubject.find((x) => x.subject.id === (calcSubId || subjects[0]?.id));
  const quickInvalid = quickAttended > quickTotal;
  const quickStats = !quickInvalid
    ? computeAttendanceStats(quickAttended, quickTotal, quickTarget)
    : null;
  const quickAfter =
    quickStats && !quickStats.impossible100 && quickStats.total > 0
      ? quickStats.isMeetingTarget
        ? computeAttendanceStats(
            quickStats.attended,
            quickStats.total + quickStats.classesCanSkip,
            quickStats.targetPct
          )
        : computeAttendanceStats(
            quickStats.attended + (quickStats.classesNeeded ?? 0),
            quickStats.total + (quickStats.classesNeeded ?? 0),
            quickStats.targetPct
          )
      : null;
  const projection = activeCalc
    ? projectSemesterEnd(
        activeCalc.stats.attended,
        activeCalc.stats.total,
        remainingClasses,
        attendPlanned,
        activeCalc.subject.target_pct
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
          <p className="text-sm text-slate-500">
            Overall: <strong>{overall.percentage === null ? '—' : `${overall.percentage}%`}</strong> ({overall.attended}/{overall.total}) · Cancelled & Holiday don't count
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DatePicker value={selectedDate} onChange={(v) => v && setSelectedDate(v)} className="w-auto" />
          {lastMarked && (
            <button
              onClick={() => {
                removeAttendanceLog(lastMarked.subjectId, lastMarked.date, lastMarked.slotIndex);
                setLastMarked(null);
              }}
              className="btn-secondary"
            >
              <Undo2 className="w-4 h-4" /> Undo
            </button>
          )}
          <button onClick={() => setShowAdd((v) => !v)} className="btn-primary">
            <Plus className="w-4 h-4" /> Subject
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Overall', value: overall.percentage === null ? '0%' : `${overall.percentage}%`, sub: 'Target 75%' },
          { label: 'Attended', value: `${overall.attended}/${overall.total}`, sub: 'Classes counted' },
          { label: 'On Track', value: String(statsBySubject.filter((x) => x.stats.isMeetingTarget).length), sub: 'Subjects' },
          { label: 'Need Attention', value: String(statsBySubject.filter((x) => !x.stats.isMeetingTarget).length), sub: 'Below target' },
        ].map((k) => (
          <div key={k.label} className="card p-4">
            <div className="meta-label !text-[10px]">{k.label}</div>
            <div className="text-2xl font-semibold tabular-nums mt-1 tracking-[-0.02em]">{k.value}</div>
            <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {showAdd && (
        <form onSubmit={handleAddSubject} className="card p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input className="input" placeholder="Subject name" value={subName} onChange={(e) => setSubName(e.target.value)} required />
          <input className="input" placeholder="Teacher name" value={teacher} onChange={(e) => setTeacher(e.target.value)} />
          <div className="flex gap-2">
            <input className="input" type="number" min={1} max={100} value={targetPct} onChange={(e) => setTargetPct(Number(e.target.value))} placeholder="Target %" />
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-12 rounded-xl border border-slate-200 dark:border-slate-700" />
          </div>
          <input className="input" type="number" min={0} value={initAtt} onChange={(e) => setInitAtt(Number(e.target.value))} placeholder="Past attended" />
          <input className="input" type="number" min={0} value={initTot} onChange={(e) => setInitTot(Number(e.target.value))} placeholder="Past total" />
          <button type="submit" className="btn-primary">Save Subject</button>
        </form>
      )}

      {/* Subject Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {statsBySubject.map(({ subject: s, stats }) => {
          const dayLog = data.attendanceLogs.find((l) => l.subject_id === s.id && l.class_date === selectedDate && l.slot_index === 1);
          return (
            <div key={s.id} className="card p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {s.teacher_name || 'No teacher'} · Target {s.target_pct}%
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditSubject(s)}
                    className="p-1 text-slate-400 hover:text-slate-200"
                    title="Edit subject"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete subject "${s.name}"? You can undo or restore it from Trash for 30 days.`)) {
                        deleteSubject(s.id);
                      }
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600"
                    title="Delete subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-bold">{stats.percentage === null ? '—' : `${stats.percentage}%`}</span>
                <span className="text-xs text-slate-500">{stats.attended} / {stats.total}</span>
              </div>

              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${stats.isMeetingTarget ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, stats.percentage ?? 0)}%` }}
                />
              </div>

              <div className={`text-xs font-medium flex items-center gap-1.5 ${stats.isMeetingTarget ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {stats.isMeetingTarget ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {stats.statusMessage}
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {(['present', 'absent', 'cancelled', 'holiday'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => handleMark(s.id, status)}
                    className={`py-2.5 sm:py-1.5 rounded-lg text-xs sm:text-[11px] font-medium border capitalize transition ${
                      dayLog?.status === status
                        ? status === 'present'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : status === 'absent'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-600 text-white border-slate-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {status === 'cancelled' ? 'Cancel' : status}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Standalone Attendance Target Calculator */}
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Calculator className="w-4 h-4 text-brand-600 dark:text-brand-400" /> Quick Attendance Target Calculator
          </div>
          {subjects.length > 0 && (
            <select
              className="input w-auto py-1.5 text-xs"
              defaultValue=""
              onChange={(e) => {
                const picked = statsBySubject.find((x) => x.subject.id === e.target.value);
                if (!picked) return;
                setQuickTotal(picked.stats.total);
                setQuickAttended(picked.stats.attended);
                setQuickTarget(picked.subject.target_pct);
              }}
            >
              <option value="" disabled>Fill from subject...</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="text-xs text-slate-500 space-y-1">
            <span>Total classes till today</span>
            <input
              type="number"
              min={0}
              className="input"
              value={quickTotal}
              onChange={(e) => setQuickTotal(Math.max(0, Number(e.target.value)))}
            />
          </label>
          <label className="text-xs text-slate-500 space-y-1">
            <span>Classes attended so far</span>
            <input
              type="number"
              min={0}
              className="input"
              value={quickAttended}
              onChange={(e) => setQuickAttended(Math.max(0, Number(e.target.value)))}
            />
          </label>
          <label className="text-xs text-slate-500 space-y-1">
            <span>Target percentage (%)</span>
            <input
              type="number"
              min={1}
              max={100}
              className="input"
              value={quickTarget}
              onChange={(e) => setQuickTarget(Math.min(100, Math.max(1, Number(e.target.value))))}
            />
          </label>
        </div>

        {quickInvalid ? (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3.5 text-sm text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Classes attended cannot be greater than total classes till today.
          </div>
        ) : (
          quickStats && (
            <div
              className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                quickStats.isMeetingTarget
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/50'
                  : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/50'
              }`}
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Current attendance</div>
                <div className="text-2xl font-bold mt-0.5">
                  {quickStats.percentage === null ? '—' : `${quickStats.percentage}%`}
                  <span className="text-xs font-normal text-slate-500 ml-2">
                    ({quickStats.attended} / {quickStats.total})
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`text-sm font-semibold flex items-center sm:justify-end gap-1.5 ${
                    quickStats.isMeetingTarget
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {quickStats.isMeetingTarget ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  {quickStats.statusMessage}
                </div>
                {quickAfter && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {quickStats.isMeetingTarget
                      ? `After skipping: ${quickAfter.attended}/${quickAfter.total} (${quickAfter.percentage}%)`
                      : `After attending: ${quickAfter.attended}/${quickAfter.total} (${quickAfter.percentage}%)`}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </section>

      {/* What-if & Semester-End Projection */}
      {activeCalc && projection && (
        <section className="card p-5 space-y-4">
          <div className="flex items-center gap-2 font-semibold">
            <Calculator className="w-4 h-4 text-brand-600" /> What-if & Semester-End Projection
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="text-xs text-slate-500 space-y-1">
              <span>Subject</span>
              <select className="input" value={calcSubId || activeCalc.subject.id} onChange={(e) => setCalcSubId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-500 space-y-1">
              <span>Remaining classes</span>
              <input type="number" min={0} className="input" value={remainingClasses} onChange={(e) => setRemainingClasses(Number(e.target.value))} />
            </label>
            <label className="text-xs text-slate-500 space-y-1">
              <span>Classes you plan to attend</span>
              <input type="number" min={0} max={remainingClasses} className="input" value={attendPlanned} onChange={(e) => setAttendPlanned(Number(e.target.value))} />
            </label>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              Projected: <strong>{projection.percentage === null ? '—' : `${projection.percentage}%`}</strong> ({projection.attended}/{projection.total})
            </span>
            <span className={projection.isMeetingTarget ? 'text-emerald-600 font-medium' : 'text-rose-600 font-medium'}>
              {projection.statusMessage}
            </span>
          </div>
        </section>
      )}

      {/* Weekly Timetable */}
      <section className="card p-5 space-y-4">
        <h2 className="font-semibold">Weekly Timetable</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const sid = ttSubject || subjects[0]?.id;
            if (!sid) return;
            addTimetableSlot({ subject_id: sid, weekday: ttDay, start_time: ttStart, end_time: ttEnd, room: ttRoom || undefined });
            setTtRoom('');
          }}
          className="grid grid-cols-2 sm:grid-cols-6 gap-2"
        >
          <select className="input" value={ttSubject || subjects[0]?.id || ''} onChange={(e) => setTtSubject(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className="input" value={ttDay} onChange={(e) => setTtDay(Number(e.target.value))}>
            {WEEKDAY_LABELS.map((lbl, i) => <option key={lbl} value={i}>{lbl}</option>)}
          </select>
          <input type="time" className="input" value={ttStart} onChange={(e) => setTtStart(e.target.value)} />
          <input type="time" className="input" value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} />
          <input className="input" placeholder="Room" value={ttRoom} onChange={(e) => setTtRoom(e.target.value)} />
          <button type="submit" className="btn-primary">Add Slot</button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {WEEKDAY_LABELS.map((lbl, dayIdx) => {
            const slots = data.timetable
              .filter((t) => t.weekday === dayIdx)
              .sort((a, b) => a.start_time.localeCompare(b.start_time));
            if (slots.length === 0) return null;
            return (
              <div key={lbl} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="text-xs font-semibold uppercase text-slate-500">{lbl}</div>
                {slots.map((slot) => {
                  const sub = data.subjects.find((s) => s.id === slot.subject_id);
                  return (
                    <div key={slot.id} className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg">
                      <div>
                        <div className="font-medium">{sub?.name ?? 'Subject'}</div>
                        <div className="text-slate-500">{slot.start_time}–{slot.end_time} {slot.room ? `· ${slot.room}` : ''}</div>
                      </div>
                      <button
                        onClick={() => {
                          if (confirm(`Remove "${sub?.name ?? 'Subject'}" (${slot.start_time}–${slot.end_time}) from timetable?`)) {
                            deleteTimetableSlot(slot.id);
                          }
                        }}
                        className="text-slate-400 hover:text-rose-600"
                        title="Remove slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>

      {/* Edit Subject Modal */}
      {editingSub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.56)' }}
          onClick={() => setEditingSub(null)}
        >
          <form
            onSubmit={handleSaveSubject}
            className="card w-full max-w-sm p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">Edit Subject</h3>
              <button type="button" onClick={() => setEditingSub(null)} style={{ color: 'var(--text-muted)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Subject name</span>
              <input className="input" value={eName} onChange={(e) => setEName(e.target.value)} required />
            </label>
            <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Teacher name</span>
              <input className="input" value={eTeacher} onChange={(e) => setETeacher(e.target.value)} />
            </label>
            <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <span>Target (%)</span>
              <input type="number" min={1} max={100} className="input tabular-nums" value={eTarget} onChange={(e) => setETarget(Number(e.target.value))} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <span>Past attended</span>
                <input type="number" min={0} className="input tabular-nums" value={eInitAtt} onChange={(e) => setEInitAtt(Number(e.target.value))} />
              </label>
              <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <span>Past total</span>
                <input type="number" min={0} className="input tabular-nums" value={eInitTot} onChange={(e) => setEInitTot(Number(e.target.value))} />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingSub(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
