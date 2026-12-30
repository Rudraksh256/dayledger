import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pin,
  Trash2,
  Lock,
  Copy,
  Download,
  Heading1,
  List,
  CheckSquare,
  Quote,
  Minus,
  Eye,
  Edit3,
  FileText,
} from 'lucide-react';
import { askConfirm } from '../../components/ui/ConfirmModal';
import { useStore } from '../../context/StoreContext';
import { todayIso } from '../../lib/dates';
import { PASTEL_PALETTE } from '../../components/ui/SquircleIcon';
import { TodoListTab } from './TodoListTab';

const CATEGORIES = ['Quick Notes', 'Personal', 'Class', 'Idea', 'Todo', 'Exam', 'Other'];
const COLORS = [
  PASTEL_PALETTE.blue,
  PASTEL_PALETTE.lime,
  PASTEL_PALETTE.gold,
  PASTEL_PALETTE.violet,
  PASTEL_PALETTE.rose,
  PASTEL_PALETTE.sky,
  PASTEL_PALETTE.orange,
  PASTEL_PALETTE.mint,
];

export const NotesPage: React.FC = () => {
  const { data, addNote, updateNote, deleteNote } = useStore();
  const today = todayIso();

  const [view, setView] = useState<'pages' | 'todo'>('pages');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [activeId, setActiveId] = useState<string>(data.notes[0]?.id ?? '');
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [quickBody, setQuickBody] = useState('');

  const filteredNotes = useMemo(() => {
    return (data.notes ?? [])
      .filter((n) => {
        if (catFilter !== 'All' && n.category !== catFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
  }, [data.notes, catFilter, search]);

  const active = (data.notes ?? []).find((n) => n.id === activeId) ?? filteredNotes[0] ?? null;

  const handleNewPage = () => {
    addNote({
      title: 'Untitled Page',
      body: '# Heading\n\n- [ ] First task\n- [ ] Second task',
      category: 'Personal',
      color: PASTEL_PALETTE.blue,
      pinned: false,
    });
  };

  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickBody.trim()) return;
    addNote({
      title: `Quick Notes · ${today}`,
      body: quickBody.trim(),
      category: 'Quick Notes',
      color: PASTEL_PALETTE.gold,
      pinned: true,
    });
    setQuickBody('');
  };

  const insertBlock = (snippet: string) => {
    if (!active) return;
    const prefix = active.body && !active.body.endsWith('\n') ? '\n' : '';
    updateNote(active.id, { body: `${active.body}${prefix}${snippet}` });
  };

  const toggleCheckboxLine = (lineIdx: number) => {
    if (!active) return;
    const lines = active.body.split('\n');
    const line = lines[lineIdx];
    if (line.startsWith('- [ ] ')) lines[lineIdx] = line.replace('- [ ] ', '- [x] ');
    else if (line.startsWith('- [x] ')) lines[lineIdx] = line.replace('- [x] ', '- [ ] ');
    updateNote(active.id, { body: lines.join('\n') });
  };

  const exportMarkdown = () => {
    if (!active) return;
    const content = `# ${active.title}\n\n${active.body}`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(active.title || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = active
    ? active.body
        .trim()
        .split(/\s+/)
        .filter(Boolean).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Notes Workspace</h1>
          <p className="text-xs mt-1 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
            <Lock className="w-3.5 h-3.5" style={{ color: 'var(--status-ok)' }} />
            Private Notion-style pages with interactive checklists and Markdown export.
          </p>
        </div>
        <button onClick={handleNewPage} className="btn-primary">
          <Plus className="w-4 h-4" /> New Page
        </button>
      </div>

      {/* Sub-tab switcher: Pages | To-Do List */}
      <div className="flex gap-2">
        <button
          onClick={() => setView('pages')}
          className="px-4 py-2 rounded-full text-xs font-medium transition-colors"
          style={{
            backgroundColor: view === 'pages' ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
            color: view === 'pages' ? 'var(--pill-active-text)' : 'var(--pill-text)',
            border: `1px solid ${view === 'pages' ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
          }}
        >
          Pages
        </button>
        <button
          onClick={() => setView('todo')}
          className="px-4 py-2 rounded-full text-xs font-medium transition-colors"
          style={{
            backgroundColor: view === 'todo' ? 'var(--pill-active-bg)' : 'var(--pill-bg)',
            color: view === 'todo' ? 'var(--pill-active-text)' : 'var(--pill-text)',
            border: `1px solid ${view === 'todo' ? 'var(--pill-active-bg)' : 'var(--pill-border)'}`,
          }}
        >
          To-Do List
        </button>
      </div>

      {view === 'todo' ? (
        <TodoListTab />
      ) : (
        <>
      {/* Quick Notes Capture (Today's Focus) */}
      <form onSubmit={handleQuickSave} className="card p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="meta-label !text-[10px]">Quick Notes</span>
            <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {today}
            </span>
          </div>
          <span className="text-[10px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>
            Today's Focus
          </span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="input flex-1"
            placeholder="Capture a quick note for today..."
            value={quickBody}
            onChange={(e) => setQuickBody(e.target.value)}
          />
          <button type="submit" disabled={!quickBody.trim()} className="btn-primary shrink-0">
            Save Quick Note
          </button>
        </div>
      </form>

      {/* Two-Pane Notion Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-4 min-h-[520px]">
        {/* Left Page Tree */}
        <aside className="card p-3 flex flex-col gap-3">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              className="input pl-9 py-1.5 text-xs"
              placeholder="Search pages..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1">
            {['All', ...CATEGORIES].map((c) => (
              <button
                key={c}
                onClick={() => setCatFilter(c)}
                className="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 transition-colors"
                style={{
                  backgroundColor: catFilter === c ? 'var(--pill-active-bg)' : 'var(--bg-app)',
                  color: catFilter === c ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="subtle-scroll flex-1 space-y-1 max-h-[380px] lg:max-h-none">
            {filteredNotes.length === 0 ? (
              <div className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                No matching pages.
              </div>
            ) : (
              filteredNotes.map((n) => {
                const selected = active?.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setActiveId(n.id)}
                    className="w-full text-left rounded-lg px-2.5 py-2 transition-colors flex items-start gap-2"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                      border: `1px solid ${selected ? 'var(--border-strong)' : 'transparent'}`,
                    }}
                  >
                    <span className="w-2.5 h-2.5 rounded-sm mt-1 shrink-0" style={{ backgroundColor: n.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium truncate">
                        {n.pinned && <Pin className="w-3 h-3 shrink-0" style={{ color: 'var(--status-warn-text)' }} />}
                        <span className="truncate">{n.title || 'Untitled Page'}</span>
                      </div>
                      <div className="text-[10px] font-mono tabular-nums mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                        {n.category} · {n.updated_at.slice(0, 10)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Page Editor / Preview */}
        {!active ? (
          <div className="card p-10 flex flex-col items-center justify-center text-center gap-3">
            <FileText className="w-8 h-8" style={{ color: 'var(--text-muted)' }} />
            <div className="text-sm font-medium">No page selected</div>
            <button onClick={handleNewPage} className="btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Create your first page
            </button>
          </div>
        ) : (
          <section className="card flex flex-col overflow-hidden">
            {/* Top Toolbar */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
            >
              <div className="flex items-center gap-2">
                <select
                  className="input py-1 text-xs w-auto"
                  value={active.category}
                  onChange={(e) => updateNote(active.id, { category: e.target.value })}
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <div className="hidden sm:flex items-center gap-1">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateNote(active.id, { color: c })}
                      className="w-4 h-4 rounded-sm"
                      style={{
                        backgroundColor: c,
                        outline: active.color === c ? '2px solid var(--text-primary)' : 'none',
                        outlineOffset: '1px',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}
                  className="btn-secondary py-1 px-2.5 text-xs"
                >
                  {mode === 'edit' ? <><Eye className="w-3.5 h-3.5" /> Preview</> : <><Edit3 className="w-3.5 h-3.5" /> Edit</>}
                </button>
                <button
                  type="button"
                  onClick={() => updateNote(active.id, { pinned: !active.pinned })}
                  className="p-1.5 rounded-lg hover:opacity-80"
                  style={{ color: active.pinned ? 'var(--status-warn-text)' : 'var(--text-muted)' }}
                  title={active.pinned ? 'Unpin' : 'Pin page'}
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    addNote({
                      title: `${active.title} (Copy)`,
                      body: active.body,
                      category: active.category,
                      color: active.color,
                      pinned: false,
                    })
                  }
                  className="p-1.5 rounded-lg hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                  data-tip="Duplicate page"
                  aria-label="Duplicate page"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="p-1.5 rounded-lg hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                  data-tip="Export Markdown (.md)"
                  aria-label="Export Markdown (.md)"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (await askConfirm(`Delete page "${active.title}"? You can undo or restore it from Trash for 30 days.`)) {
                      deleteNote(active.id);
                    }
                  }}
                  className="p-1.5 rounded-lg hover:text-rose-500"
                  style={{ color: 'var(--text-muted)' }}
                  data-tip="Delete page"
                  aria-label="Delete page"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Block Insert Strip (in Edit mode) */}
            {mode === 'edit' && (
              <div
                className="flex flex-wrap items-center gap-1 px-4 py-2 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button type="button" onClick={() => insertBlock('# ')} className="btn-secondary py-1 px-2 text-[11px]">
                  <Heading1 className="w-3.5 h-3.5" /> Heading
                </button>
                <button type="button" onClick={() => insertBlock('- [ ] ')} className="btn-secondary py-1 px-2 text-[11px]">
                  <CheckSquare className="w-3.5 h-3.5" /> To-do
                </button>
                <button type="button" onClick={() => insertBlock('- ')} className="btn-secondary py-1 px-2 text-[11px]">
                  <List className="w-3.5 h-3.5" /> Bullet
                </button>
                <button type="button" onClick={() => insertBlock('> ')} className="btn-secondary py-1 px-2 text-[11px]">
                  <Quote className="w-3.5 h-3.5" /> Callout
                </button>
                <button type="button" onClick={() => insertBlock('---\n')} className="btn-secondary py-1 px-2 text-[11px]">
                  <Minus className="w-3.5 h-3.5" /> Divider
                </button>
              </div>
            )}

            {/* Page Title + Body */}
            <div className="flex-1 p-5 sm:p-6 space-y-4 overflow-y-auto subtle-scroll">
              <input
                value={active.title}
                onChange={(e) => updateNote(active.id, { title: e.target.value })}
                placeholder="Page title..."
                className="w-full bg-transparent text-2xl font-semibold tracking-[-0.02em] outline-none placeholder:opacity-40"
                style={{ color: 'var(--text-primary)' }}
              />

              {mode === 'edit' ? (
                <textarea
                  rows={14}
                  value={active.body}
                  onChange={(e) => updateNote(active.id, { body: e.target.value })}
                  placeholder="Start writing... Use # Heading, - [ ] To-do, - Bullet, > Callout, --- Divider"
                  className="w-full bg-transparent text-sm leading-7 outline-none resize-none placeholder:opacity-45"
                  style={{ color: 'var(--text-secondary)' }}
                />
              ) : (
                <div className="space-y-2 text-sm leading-7">
                  {active.body.split('\n').map((line, i) => {
                    if (line.startsWith('# ')) {
                      return (
                        <h3 key={i} className="text-lg font-semibold pt-2" style={{ color: 'var(--text-primary)' }}>
                          {line.slice(2)}
                        </h3>
                      );
                    }
                    if (line.startsWith('- [ ] ') || line.startsWith('- [x] ')) {
                      const checked = line.startsWith('- [x] ');
                      return (
                        <label key={i} className="flex items-start gap-2.5 cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCheckboxLine(i)}
                            className="mt-1.5"
                          />
                          <span
                            className={checked ? 'line-through opacity-60' : ''}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {line.slice(6)}
                          </span>
                        </label>
                      );
                    }
                    if (line.startsWith('- ')) {
                      return (
                        <div key={i} className="flex items-start gap-2.5 pl-1" style={{ color: 'var(--text-secondary)' }}>
                          <span className="mt-2.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: active.color }} />
                          <span>{line.slice(2)}</span>
                        </div>
                      );
                    }
                    if (line.startsWith('> ')) {
                      return (
                        <div
                          key={i}
                          className="rounded-lg px-3.5 py-2.5 text-xs"
                          style={{
                            backgroundColor: 'var(--bg-app)',
                            borderLeft: `3px solid ${active.color}`,
                            color: 'var(--text-primary)',
                          }}
                        >
                          {line.slice(2)}
                        </div>
                      );
                    }
                    if (line.trim() === '---') {
                      return <hr key={i} style={{ borderColor: 'var(--border-subtle)' }} className="my-3" />;
                    }
                    if (!line.trim()) return <div key={i} className="h-2" />;
                    return (
                      <p key={i} style={{ color: 'var(--text-secondary)' }}>
                        {line}
                      </p>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Metadata */}
            <div
              className="px-5 py-2.5 border-t flex items-center justify-between text-[11px] font-mono tabular-nums"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <span>{wordCount} words</span>
              <span>Updated {active.updated_at.slice(0, 10)}</span>
            </div>
          </section>
        )}
      </div>
        </>
      )}
    </div>
  );
};
