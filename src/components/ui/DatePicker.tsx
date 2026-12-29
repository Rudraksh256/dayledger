import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { todayIso } from '../../lib/dates';

interface DatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
  className?: string;
  title?: string;
  required?: boolean;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIso(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function formatDisplay(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTH_NAMES[m - 1].slice(0, 3)} ${y}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select date',
  className = '',
  title,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const today = todayIso();

  const initial = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;
  const [viewYear, setViewYear] = useState(Number(initial.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(Number(initial.slice(5, 7)) - 1);

  useEffect(() => {
    if (!open) return;
    const base = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;
    setViewYear(Number(base.slice(0, 4)));
    setViewMonth(Number(base.slice(5, 7)) - 1);
  }, [open, value, today]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();

  const cells: Array<{ iso: string; day: number; outside: boolean }> = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = daysInPrev - i;
    const pm = viewMonth === 0 ? 11 : viewMonth - 1;
    const py = viewMonth === 0 ? viewYear - 1 : viewYear;
    cells.push({ iso: toIso(py, pm, d), day: d, outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ iso: toIso(viewYear, viewMonth, d), day: d, outside: false });
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= trailing; d++) {
    const nm = viewMonth === 11 ? 0 : viewMonth + 1;
    const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
    cells.push({ iso: toIso(ny, nm, d), day: d, outside: true });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={title}
        className="input flex items-center justify-between gap-2 text-left font-mono text-xs tabular-nums min-w-[138px]"
      >
        <span className="truncate" style={{ color: value ? 'var(--text-primary)' : 'var(--text-muted)' }}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
      </button>

      {open && (
        <div
          className="absolute left-0 mt-1.5 z-50 w-[272px] rounded-xl p-3 shadow-2xl space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={prevMonth}
              className="h-7 w-7 rounded-lg inline-flex items-center justify-center transition-colors hover:opacity-80"
              style={{ border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Previous month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-semibold tabular-nums">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              className="h-7 w-7 rounded-lg inline-flex items-center justify-center transition-colors hover:opacity-80"
              style={{ border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
              aria-label="Next month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {DAY_HEADERS.map((h) => (
              <div key={h} className="text-[10px] font-mono uppercase py-1" style={{ color: 'var(--text-muted)' }}>
                {h}
              </div>
            ))}
            {cells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className="h-8 w-full rounded-lg text-xs font-mono tabular-nums transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--pill-active-bg)'
                      : isToday
                      ? 'var(--accent-soft)'
                      : 'transparent',
                    color: isSelected
                      ? 'var(--pill-active-text)'
                      : cell.outside
                      ? 'var(--text-muted)'
                      : 'var(--text-primary)',
                    opacity: cell.outside && !isSelected ? 0.45 : 1,
                    fontWeight: isSelected || isToday ? 600 : 400,
                    border: isToday && !isSelected ? '1px solid var(--border-strong)' : '1px solid transparent',
                  }}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center justify-between pt-2 border-t text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="px-2 py-1 rounded-md transition-opacity hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
              className="px-2.5 py-1 rounded-md font-medium transition-opacity hover:opacity-85"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--text-primary)' }}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
