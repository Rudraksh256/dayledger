import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Check } from 'lucide-react';
import { DatePicker } from '../../components/ui/DatePicker';

type Priority = 'low' | 'medium' | 'high';

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  priority: Priority;
  dueDate?: string;
  createdAt: string;
}

const STORAGE_KEY = 'dayledger_todos';

const PRIORITY_STYLE: Record<Priority, { bg: string; color: string; label: string }> = {
  high: { bg: 'var(--status-danger-bg)', color: 'var(--status-danger-text)', label: 'High' },
  medium: { bg: 'var(--status-warn-bg)', color: 'var(--status-warn-text)', label: 'Med' },
  low: { bg: 'var(--status-success-bg)', color: 'var(--status-success-text)', label: 'Low' },
};

export const TodoListTab: React.FC = () => {
  const [todos, setTodos] = useState<TodoItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as TodoItem[];
    } catch {
      // ignore parse errors
    }
    return [
      { id: 't1', text: 'Complete DBMS assignment', done: false, priority: 'high', createdAt: new Date().toISOString() },
      { id: 't2', text: 'Revise OS scheduling notes', done: true, priority: 'medium', createdAt: new Date().toISOString() },
    ];
  });

  const [text, setText] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch {
      // ignore storage quota
    }
  }, [todos]);

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setTodos((prev) => [
      {
        id: crypto.randomUUID(),
        text: text.trim(),
        done: false,
        priority,
        dueDate: dueDate || undefined,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setText('');
    setDueDate('');
  };

  const toggleTodo = (id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const deleteTodo = (id: string, label: string) => {
    if (!confirm(`Delete task "${label}"?`)) return;
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const doneCount = todos.filter((t) => t.done).length;
  const pct = todos.length > 0 ? Math.round((doneCount / todos.length) * 100) : 0;

  const visible = todos
    .filter((t) => (filter === 'all' ? true : filter === 'done' ? t.done : !t.done))
    .sort((a, b) => Number(a.done) - Number(b.done));

  return (
    <div className="space-y-4">
      {/* Progress Card */}
      <div className="card p-4 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="meta-label !text-[10px]">To-Do Progress</span>
          <span className="font-mono tabular-nums font-medium">
            {doneCount}/{todos.length} done ({pct}%)
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${pct}%`, backgroundColor: 'var(--status-ok)' }}
          />
        </div>
      </div>

      {/* Add Task Form */}
      <form onSubmit={addTodo} className="card p-4 flex flex-wrap items-end gap-2.5">
        <label className="flex-1 min-w-[200px] space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span>Task</span>
          <input
            className="input"
            placeholder="Add a new to-do..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label className="w-full sm:w-40 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span>Priority</span>
          <select
            className="input"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
        </label>
        <label className="w-full sm:w-40 space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span>Due date</span>
          <DatePicker value={dueDate} onChange={setDueDate} placeholder="Optional" />
        </label>
        <button type="submit" disabled={!text.trim()} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>

      {/* Filter Pills */}
      <div className="flex gap-1.5">
        {(['all', 'active', 'done'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors"
            style={{
              backgroundColor: filter === f ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
              color: filter === f ? 'var(--pill-active-text)' : 'var(--pill-text)',
              border: `1px solid ${filter === f ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="card divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {visible.length === 0 ? (
          <div className="p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            No tasks here. Add one above.
          </div>
        ) : (
          visible.map((t) => {
            const p = PRIORITY_STYLE[t.priority];
            return (
              <div key={t.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleTodo(t.id)}
                    className="w-5 h-5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors"
                    style={{
                      backgroundColor: t.done ? 'var(--status-ok)' : 'var(--bg-app)',
                      color: t.done ? '#0b0c10' : 'transparent',
                      border: `1px solid ${t.done ? 'var(--status-ok)' : 'var(--border-strong)'}`,
                    }}
                    aria-label={t.done ? 'Mark undone' : 'Mark done'}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${t.done ? 'line-through opacity-55' : ''}`}
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t.text}
                    </div>
                    {t.dueDate && (
                      <div className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        Due {t.dueDate}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: p.bg, color: p.color }}
                  >
                    {p.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteTodo(t.id, t.text)}
                    className="p-1 rounded transition-colors hover:text-rose-500"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={`Delete ${t.text}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
