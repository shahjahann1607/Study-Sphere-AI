import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckSquare, GraduationCap, MapPin, Plus, Sparkles, Square, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { Exam } from '../types';

function formatCountdown(iso: string, now: number) {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return 'Exam Window Active';
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return `${d}d : ${String(h).padStart(2, '0')}h : ${String(m).padStart(2, '0')}m : ${String(s).padStart(2, '0')}s`;
}

export const ExamsPage: React.FC = () => {
  const { workspace, refreshWorkspace, notify, setAiPrefill } = useApp();
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('CS 329');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return `${d.toISOString().slice(0, 10)}T10:00`;
  });
  const [location, setLocation] = useState('');
  const [syllabus, setSyllabus] = useState('');

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const exams = workspace?.exams || [];
  const courses = workspace?.courses || [];

  const handleToggleTopic = async (exam: Exam, idx: number) => {
    const nextTopics = exam.topics.map((t, i) => (i === idx ? { ...t, done: !t.done } : t));
    const doneCount = nextTopics.filter((t) => t.done).length;
    const readiness = nextTopics.length ? Math.round((doneCount / nextTopics.length) * 100) : exam.readiness;
    await api.updateExam(exam.id, { topics: nextTopics, readiness });
    await refreshWorkspace();
  };

  const handleAddExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const topics = syllabus
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => ({ label, done: false }));
      await api.createExam({
        course_code: courseCode,
        title,
        exam_date: new Date(examDate).toISOString(),
        location: location || 'Main Lecture Hall',
        syllabus,
        readiness: 25,
        topics,
      });
      setTitle('');
      setLocation('');
      setSyllabus('');
      setShowAdd(false);
      await refreshWorkspace();
      notify('Exam countdown added', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add exam', 'error');
    }
  };

  const handleDeleteExam = async (id: number) => {
    await api.deleteExam(id);
    await refreshWorkspace();
    notify('Exam removed', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Exam Countdown & Readiness</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Check off syllabus topics to update readiness and launch targeted AI practice sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
        >
          <Plus className="h-4 w-4" />
          Schedule Exam
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAddExam} className="glass-panel space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold">New Exam</h3>
            <button type="button" onClick={() => setShowAdd(false)}>
              <X className="h-4 w-4 text-[var(--text-muted)]" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Exam Title (e.g., Final Exam)"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm md:col-span-2"
            />
            <select
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location / Room"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
            />
            <input
              value={syllabus}
              onChange={(e) => setSyllabus(e.target.value)}
              placeholder="Comma-separated syllabus topics (e.g., Backprop, CNNs, Attention)"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm md:col-span-2"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white">
              Save Exam
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {exams.map((exam) => (
          <div key={exam.id} className="glass-panel flex flex-col justify-between rounded-2xl p-6">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-400">
                    <GraduationCap className="h-3.5 w-3.5" />
                    {exam.course_code}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-bold text-[var(--text-primary)]">{exam.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span>
                      {new Date(exam.exam_date).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {exam.location}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteExam(exam.id)}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="my-4 rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-center font-mono-num text-base font-bold text-[var(--text-primary)]">
                {formatCountdown(exam.exam_date, now)}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Readiness</span>
                  <span className="font-mono-num font-bold text-violet-400">{exam.readiness}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all"
                    style={{ width: `${exam.readiness}%` }}
                  />
                </div>
              </div>

              {exam.topics.length > 0 && (
                <div className="mt-4 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Syllabus Checklist
                  </div>
                  {exam.topics.map((topic, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleToggleTopic(exam, idx)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-[var(--bg-subtle)]"
                    >
                      {topic.done ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <span className={topic.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}>
                        {topic.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setAiPrefill({
                  prompt: `Generate a focused mock quiz (4 questions with solutions) for ${exam.course_code}: ${exam.title}. Focus on: ${exam.syllabus}`,
                  mode: 'quiz',
                  contextType: 'exam',
                  contextId: exam.id,
                  contextLabel: `Exam · ${exam.course_code}`,
                });
                navigate('/assistant');
              }}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/12 py-2.5 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
            >
              <Sparkles className="h-4 w-4 text-sky-400" />
              Launch AI Practice Quiz
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
