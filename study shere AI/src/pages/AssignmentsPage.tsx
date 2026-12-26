import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { AssignmentRingChart } from '../components/AssignmentRingChart';
import type { Assignment } from '../types';

const STATUS_LABELS: Record<Assignment['status'], string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'In Review',
  completed: 'Completed',
};

export const AssignmentsPage: React.FC = () => {
  const { workspace, refreshWorkspace, notify, setAiPrefill } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCourse, setFilterCourse] = useState<string>('all');
  const [showCreate, setShowCreate] = useState(params.get('new') === '1');

  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('CS 329');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('high');
  const [description, setDescription] = useState('');

  const assignments = workspace?.assignments || [];
  const courses = workspace?.courses || [];

  const filtered = useMemo(() => {
    return assignments.filter((a) => {
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (filterCourse !== 'all' && a.course_code !== filterCourse) return false;
      return true;
    });
  }, [assignments, filterStatus, filterCourse]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAssignment({
        title,
        course_code: courseCode,
        due_date: new Date(`${dueDate}T23:59:00`).toISOString(),
        priority,
        description,
        status: 'todo',
        progress: 0,
      });
      setTitle('');
      setDescription('');
      setShowCreate(false);
      await refreshWorkspace();
      notify('Assignment added to workspace', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create assignment', 'error');
    }
  };

  const handleUpdate = async (id: number, patch: Partial<Assignment>) => {
    try {
      await api.updateAssignment(id, patch);
      await refreshWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await api.deleteAssignment(id);
    await refreshWorkspace();
    notify('Assignment removed', 'info');
  };

  return (
    <div className="space-y-5">
      {/* Summary & Action Header */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <AssignmentRingChart assignments={assignments} />
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Assignment Velocity
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Track progress, update milestones, or summon StudySphere AI to unblock tough problems.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-violet-500"
            >
              <Plus className="h-4 w-4" />
              New Assignment
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {(['all', 'todo', 'in_progress', 'review', 'completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  filterStatus === st
                    ? 'bg-violet-600 text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {st === 'all' ? 'All Status' : STATUS_LABELS[st]}
              </button>
            ))}

            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="ml-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Create Assignment Drawer */}
      {showCreate && (
        <form onSubmit={handleCreate} className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold">Add New Assignment</h3>
            <button type="button" onClick={() => setShowCreate(false)}>
              <X className="h-4 w-4 text-[var(--text-muted)]" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Implement Multi-Head Attention Lab"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Course</label>
              <select
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code}
                  </option>
                ))}
                <option value="GENERAL">GENERAL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Requirements, deliverables, or rubric notes..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Save Assignment
            </button>
          </div>
        </form>
      )}

      {/* Assignment Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((a) => (
          <div key={a.id} className="glass-panel glass-interactive flex flex-col justify-between rounded-2xl p-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-violet-300">
                    {a.course_code}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                      a.priority === 'high'
                        ? 'bg-rose-500/15 text-rose-400'
                        : a.priority === 'medium'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-sky-500/15 text-sky-400'
                    }`}
                  >
                    {a.priority}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAiPrefill({
                        prompt: `Help me break down and plan this assignment: "${a.title}". Description: ${a.description}`,
                        mode: 'tutor',
                        contextType: 'assignment',
                        contextId: a.id,
                        contextLabel: `Task · ${a.course_code}`,
                      });
                      navigate('/assistant');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-400 hover:bg-sky-500/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    Ask AI
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="mt-3 font-display text-base font-bold text-[var(--text-primary)]">{a.title}</h3>
              {a.description && (
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{a.description}</p>
              )}
            </div>

            <div className="mt-5 space-y-3 border-t border-[var(--border-hairline)] pt-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">
                  Due{' '}
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    {new Date(a.due_date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </strong>
                </span>
                <span className="font-mono-num font-semibold text-violet-400">{a.progress}%</span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={a.progress}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  handleUpdate(a.id, {
                    progress: val,
                    status: val === 100 ? 'completed' : val > 0 ? 'in_progress' : 'todo',
                  });
                }}
                className="w-full accent-violet-500"
              />

              <div className="flex items-center justify-between gap-2">
                <select
                  value={a.status}
                  onChange={(e) =>
                    handleUpdate(a.id, { status: e.target.value as Assignment['status'] })
                  }
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--text-primary)] focus:outline-none"
                >
                  {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>

                {a.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleUpdate(a.id, { status: 'completed', progress: 100 })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Complete
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
