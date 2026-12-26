import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Eye, Pencil, Pin, Plus, Save, Search, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import type { Note } from '../types';

export const NotesPage: React.FC = () => {
  const { workspace, refreshWorkspace, notify, setAiPrefill } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const notes = workspace?.notes || [];
  const courses = workspace?.courses || [];

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [previewMode, setPreviewMode] = useState(true);

  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('CS 329');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const paramId = Number(params.get('id'));
    if (paramId && notes.some((n) => n.id === paramId)) {
      setSelectedId(paramId);
    } else if (params.get('new') === '1') {
      setSelectedId(null);
      setTitle('Untitled Lecture Note');
      setContent('# Key Concepts\n\n- ');
      setTagsText('Lecture');
      setPreviewMode(false);
    } else if (selectedId === null && notes.length > 0) {
      setSelectedId(notes[0].id);
    }
  }, [params, notes.length]);

  const activeNote: Note | undefined = useMemo(
    () => notes.find((n) => n.id === selectedId),
    [notes, selectedId]
  );

  useEffect(() => {
    if (activeNote) {
      setTitle(activeNote.title);
      setCourseCode(activeNote.course_code);
      setContent(activeNote.content);
      setTagsText(activeNote.tags.join(', '));
    }
  }, [activeNote?.id]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.course_code.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
  }, [notes, search]);

  const handleCreateBlank = () => {
    setSelectedId(null);
    setTitle('New Study Note');
    setCourseCode(courses[0]?.code || 'CS 329');
    setContent('# Topic Overview\n\nWrite Markdown notes, formulas, or `code` snippets here.');
    setTagsText('Study');
    setPreviewMode(false);
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (activeNote) {
        await api.updateNote(activeNote.id, { title, course_code: courseCode, content, tags });
        notify('Study note saved', 'success');
      } else {
        const { note } = await api.createNote({ title, course_code: courseCode, content, tags });
        setSelectedId(note.id);
        notify('Created new study note', 'success');
      }
      await refreshWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await api.deleteNote(id);
    if (selectedId === id) setSelectedId(null);
    await refreshWorkspace();
    notify('Note deleted', 'info');
  };

  const handleTogglePin = async (n: Note) => {
    await api.updateNote(n.id, { is_pinned: n.is_pinned ? 0 : 1 });
    await refreshWorkspace();
  };

  const sendToAi = (action: 'quiz' | 'summarizer') => {
    if (!activeNote) return;
    setAiPrefill({
      prompt:
        action === 'quiz'
          ? `Create 4 active-recall flashcards and exam questions based on my note "${activeNote.title}".`
          : `Synthesize a crisp executive summary and key formula sheet from my note "${activeNote.title}".`,
      mode: action,
      contextType: 'note',
      contextId: activeNote.id,
      contextLabel: `Note · ${activeNote.course_code}`,
    });
    navigate('/assistant');
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" style={{ minHeight: 'calc(100vh - 135px)' }}>
      {/* Note Library List */}
      <aside className="glass-panel flex flex-col rounded-2xl p-4 lg:col-span-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-[var(--text-primary)]">
            <BookOpen className="h-4 w-4 text-sky-400" />
            <span>Study Notes ({notes.length})</span>
          </div>
          <button
            type="button"
            onClick={handleCreateBlank}
            className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, courses, tags..."
            className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1 max-h-[560px]">
          {filteredNotes.map((n) => {
            const isSelected = n.id === selectedId;
            return (
              <div
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className={`cursor-pointer rounded-xl border p-3.5 transition ${
                  isSelected
                    ? 'border-violet-500/45 bg-violet-500/12'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-violet-500/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-semibold text-sky-400">{n.course_code}</span>
                  <div className="flex items-center gap-1.5">
                    {n.is_pinned ? <Pin className="h-3 w-3 text-violet-400" /> : null}
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {new Date(n.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                </div>
                <h4 className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">{n.title}</h4>
                <div className="mt-2 flex flex-wrap gap-1">
                  {n.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-[var(--bg-surface-solid)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Markdown Editor / Preview Studio */}
      <section className="glass-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-8">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <select
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-xs font-semibold text-sky-400 focus:outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code}
                  </option>
                ))}
                <option value="GENERAL">GENERAL</option>
              </select>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title..."
                className="min-w-[200px] flex-1 bg-transparent font-display text-lg font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-violet-500/40"
              >
                {previewMode ? <Pencil className="h-3.5 w-3.5 text-violet-400" /> : <Eye className="h-3.5 w-3.5 text-sky-400" />}
                {previewMode ? 'Edit' : 'Preview'}
              </button>

              {activeNote && (
                <>
                  <button
                    type="button"
                    onClick={() => handleTogglePin(activeNote)}
                    className={`rounded-xl border border-[var(--border-hairline)] p-2 transition ${
                      activeNote.is_pinned ? 'bg-violet-500/15 text-violet-400' : 'text-[var(--text-muted)]'
                    }`}
                    title="Pin note"
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(activeNote.id)}
                    className="rounded-xl border border-[var(--border-hairline)] p-2 text-[var(--text-muted)] hover:text-rose-400"
                    title="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">Tags:</span>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Transformers, Midterm, PyTorch"
              className="flex-1 bg-transparent text-xs text-[var(--text-secondary)] focus:outline-none"
            />
          </div>

          <div className="mt-4">
            {previewMode ? (
              <div className="min-h-[380px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5">
                <MarkdownRenderer content={content} onCopySuccess={(m) => notify(m, 'success')} />
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={16}
                placeholder="Write Markdown study notes..."
                className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] focus:border-violet-500 focus:outline-none"
              />
            )}
          </div>
        </div>

        {activeNote && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
            <span className="text-xs text-[var(--text-muted)]">
              Summon StudySphere AI directly on this note:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => sendToAi('summarizer')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-400 hover:bg-sky-500/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Summarize Note
              </button>
              <button
                type="button"
                onClick={() => sendToAi('quiz')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/35 bg-violet-500/12 px-3.5 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Quiz Me on This Note
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
