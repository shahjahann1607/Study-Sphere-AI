import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  GraduationCap,
  Maximize2,
  Play,
  Plus,
  Send,
  Sparkles,
  Target,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, streamAiChat } from '../lib/api';
import { DashboardSkeleton } from '../components/Skeletons';
import { AssignmentRingChart } from '../components/AssignmentRingChart';
import { WeeklyStudyChart } from '../components/WeeklyStudyChart';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import type { AiMode, Assignment, Exam } from '../types';

const WIDGET_MODES: { id: AiMode; label: string }[] = [
  { id: 'explainer', label: 'Explain Concept' },
  { id: 'coder', label: 'Code Help' },
  { id: 'quiz', label: 'Quiz Me' },
  { id: 'summarizer', label: 'Summarize' },
];

const QUICK_PROMPTS = [
  'What are my upcoming exams and what should I study tonight?',
  'Summarize my active assignments and due dates this week',
  'Summarize my personal profile, courses, and study streak',
];

function useCountdown(targetIso?: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!targetIso) return { d: '00', h: '00', m: '00', s: '00', past: false };
  const diff = new Date(targetIso).getTime() - now;
  if (diff <= 0) return { d: '00', h: '00', m: '00', s: '00', past: true };
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return {
    d: String(days).padStart(2, '0'),
    h: String(hours).padStart(2, '0'),
    m: String(mins).padStart(2, '0'),
    s: String(secs).padStart(2, '0'),
    past: false,
  };
}

export const DashboardPage: React.FC = () => {
  const {
    user,
    workspace,
    workspaceLoading,
    refreshWorkspace,
    notify,
    setAiPrefill,
    togglePomodoro,
    pomodoroRunning,
  } = useApp();
  const navigate = useNavigate();

  // Embedded AI Widget State
  const [widgetMode, setWidgetMode] = useState<AiMode>('explainer');
  const [widgetInput, setWidgetInput] = useState('');
  const [widgetQuestion, setWidgetQuestion] = useState(
    'Why do we divide by √d_k in Transformer attention?'
  );
  const [widgetReply, setWidgetReply] = useState(
    `Dividing dot-product scores by $\\sqrt{d_k}$ keeps pre-softmax variance near **1.0**, preventing softmax saturation and vanishing gradients.\n\n\`\`\`python\nscores = (q @ k.transpose(-2, -1)) / math.sqrt(q.size(-1))\nattn = torch.softmax(scores, dim=-1)\n\`\`\``
  );
  const [widgetStreaming, setWidgetStreaming] = useState(false);

  const upcomingExams = useMemo(() => {
    if (!workspace?.exams) return [];
    const now = Date.now();
    return [...workspace.exams]
      .filter((e) => new Date(e.exam_date).getTime() > now - 86_400_000)
      .sort((a, b) => new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime());
  }, [workspace?.exams]);

  const primaryExam: Exam | undefined = upcomingExams[0] || workspace?.exams?.[0];
  const countdown = useCountdown(primaryExam?.exam_date);

  const todaySchedule = useMemo(() => {
    if (!workspace?.schedule) return [];
    const dow = new Date().getDay();
    const todayItems = workspace.schedule.filter((s) => s.day_of_week === dow);
    if (todayItems.length > 0) return todayItems;
    return workspace.schedule.slice(0, 3);
  }, [workspace?.schedule]);

  const totalWeeklyHours = useMemo(() => {
    if (!workspace?.studyLogs) return 0;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    return Number(
      workspace.studyLogs
        .filter((l) => new Date(l.date).getTime() >= cutoff.getTime())
        .reduce((acc, l) => acc + l.hours, 0)
        .toFixed(1)
    );
  }, [workspace?.studyLogs]);

  const activeAssignments = useMemo(
    () => (workspace?.assignments || []).filter((a) => a.status !== 'completed').slice(0, 4),
    [workspace?.assignments]
  );

  const recentNotes = useMemo(() => (workspace?.notes || []).slice(0, 3), [workspace?.notes]);

  if (workspaceLoading && !workspace) {
    return <DashboardSkeleton />;
  }

  const hourNow = new Date().getHours();
  const greeting = hourNow < 12 ? 'Good morning' : hourNow < 18 ? 'Good afternoon' : 'Good evening';
  const currentHHMM = `${String(new Date().getHours()).padStart(2, '0')}:${String(
    new Date().getMinutes()
  ).padStart(2, '0')}`;

  const handleWidgetAsk = async (promptText?: string) => {
    const q = (promptText ?? widgetInput).trim();
    if (!q || widgetStreaming) return;
    setWidgetInput('');
    setWidgetQuestion(q);
    setWidgetReply('');
    setWidgetStreaming(true);

    try {
      await streamAiChat(
        { message: q, mode: widgetMode },
        {
          onToken: (tok) => setWidgetReply((prev) => prev + tok),
          onDone: () => {
            refreshWorkspace();
          },
        }
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI request failed', 'error');
    } finally {
      setWidgetStreaming(false);
    }
  };

  const handleToggleAssignment = async (a: Assignment) => {
    const nextStatus = a.status === 'completed' ? 'in_progress' : 'completed';
    try {
      await api.updateAssignment(a.id, {
        status: nextStatus,
        progress: nextStatus === 'completed' ? 100 : 60,
      });
      await refreshWorkspace();
      notify(nextStatus === 'completed' ? `Completed "${a.title}"` : `Reopened "${a.title}"`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const copyWidgetReply = async () => {
    await navigator.clipboard.writeText(widgetReply);
    notify('AI response copied to clipboard', 'success');
  };

  return (
    <div className="space-y-5">
      {/* ROW 1: ASYMMETRIC 7 : 5 — Personalized Welcome + Quick Actions | Upcoming Exam Countdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. Personalized Welcome Section & 7. Quick Action Shortcuts */}
        <section className="glass-panel subtle-grid relative overflow-hidden rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-[11px] font-semibold text-violet-300 dark:text-violet-300 [.light_&]:text-violet-700">
                <Sparkles className="h-3 w-3 text-sky-400" />
                <span>{user?.university} · {user?.major}</span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[28px]">
                {greeting}, {user?.name?.split(' ')[0]}.
              </h2>
              <p className="mt-1.5 max-w-xl text-sm text-[var(--text-secondary)]">
                You have{' '}
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeAssignments.length} active tasks
                </span>{' '}
                and{' '}
                <span className="font-semibold text-sky-400">
                  {primaryExam ? `${primaryExam.course_code} Exam` : 'no urgent exams'}
                </span>{' '}
                coming up. Maintain your momentum to beat your {user?.daily_goal_hours}h daily target.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-right">
                <div className="flex items-center justify-end gap-1 text-[11px] text-[var(--text-muted)]">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  <span>Streak</span>
                </div>
                <div className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                  {user?.streak_days || 1} days
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-right">
                <div className="flex items-center justify-end gap-1 text-[11px] text-[var(--text-muted)]">
                  <Target className="h-3.5 w-3.5 text-sky-400" />
                  <span>GPA</span>
                </div>
                <div className="font-mono-num text-base font-bold text-sky-400">
                  {Number(user?.gpa || 3.8).toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action Shortcuts */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/assistant')}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(124,58,237,0.75)] transition hover:bg-violet-500"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-300" />
              Ask AI Copilot
            </button>
            <button
              type="button"
              onClick={() => navigate('/assignments?new=1')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-violet-500/40"
            >
              <Plus className="h-3.5 w-3.5 text-violet-400" />
              Add Assignment
            </button>
            <button
              type="button"
              onClick={() => navigate('/notes?new=1')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-sky-400/50"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              New Study Note
            </button>
            <button
              type="button"
              onClick={() => {
                togglePomodoro();
                notify(pomodoroRunning ? 'Focus timer paused' : '25m Focus Sprint started!', 'info');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-emerald-400/50"
            >
              <Play className="h-3.5 w-3.5 text-emerald-400" />
              {pomodoroRunning ? 'Pause Focus' : 'Start 25m Focus'}
            </button>
          </div>
        </section>

        {/* 4. Upcoming Exam Countdown */}
        <section className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                <GraduationCap className="h-3.5 w-3.5" />
                Upcoming Exam Countdown
              </span>
              <h3 className="mt-1 font-display text-lg font-bold text-[var(--text-primary)]">
                {primaryExam ? `${primaryExam.course_code} · ${primaryExam.title}` : 'No upcoming exams'}
              </h3>
              {primaryExam && (
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {new Date(primaryExam.exam_date).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {primaryExam.location}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/exams')}
              className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--text-muted)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
              title="Manage Exams"
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          {primaryExam && (
            <>
              <div className="my-4 grid grid-cols-4 gap-2">
                {[
                  { val: countdown.d, label: 'DAYS' },
                  { val: countdown.h, label: 'HRS' },
                  { val: countdown.m, label: 'MIN' },
                  { val: countdown.s, label: 'SEC' },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2.5 text-center"
                  >
                    <div className="font-mono-num text-xl font-bold text-[var(--text-primary)]">{unit.val}</div>
                    <div className="mt-0.5 font-mono text-[9px] tracking-widest text-[var(--text-muted)]">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">Syllabus Readiness</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num font-semibold text-violet-400">{primaryExam.readiness}%</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAiPrefill({
                          prompt: `Build a targeted study review & 3 practice questions for ${primaryExam.course_code}: ${primaryExam.title}.`,
                          mode: 'quiz',
                          contextType: 'exam',
                          contextId: primaryExam.id,
                          contextLabel: `Exam · ${primaryExam.course_code}`,
                        });
                        navigate('/assistant');
                      }}
                      className="font-semibold text-sky-400 hover:underline"
                    >
                      AI Prep →
                    </button>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-500"
                    style={{ width: `${primaryExam.readiness}%` }}
                  />
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* ROW 2: ASYMMETRIC 8 : 4 — Large AI Study Assistant Widget | Today's Class Schedule */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 2. Large AI Study Assistant Widget */}
        <section className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  AI Study Assistant
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Course-aware copilot · Live streaming · Code & exam formatting
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {WIDGET_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setWidgetMode(m.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    widgetMode === m.id
                      ? 'bg-violet-600 text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigate('/assistant')}
                className="ml-1 inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-400 transition hover:bg-sky-500/20"
              >
                <Maximize2 className="h-3 w-3" />
                Full Studio
              </button>
            </div>
          </div>

          {/* Interactive Response Preview */}
          <div className="my-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-violet-500/20 bg-violet-500/10 px-3.5 py-2 text-xs">
              <span className="font-medium text-[var(--text-primary)]">
                <span className="mr-2 font-mono text-violet-400">YOU</span>
                {widgetQuestion}
              </span>
              <button
                type="button"
                onClick={copyWidgetReply}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Copy className="h-3 w-3" />
                Copy
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              {widgetStreaming && !widgetReply ? (
                <div className="flex items-center gap-2 text-xs text-sky-400">
                  <span className="h-2 w-2 animate-ping rounded-full bg-violet-400" />
                  <span>Thinking through your coursework...</span>
                </div>
              ) : (
                <MarkdownRenderer content={widgetReply} onCopySuccess={(m) => notify(m, 'success')} />
              )}
              {widgetStreaming && widgetReply && (
                <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-violet-400 align-middle" />
              )}
            </div>

            {/* Suggested Prompt Pills */}
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleWidgetAsk(p)}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1 text-[11px] text-[var(--text-secondary)] transition hover:border-violet-500/45 hover:text-[var(--text-primary)]"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleWidgetAsk();
            }}
            className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 focus-within:border-violet-500/60"
          >
            <input
              value={widgetInput}
              onChange={(e) => setWidgetInput(e.target.value)}
              placeholder="Ask StudySphere AI anything — proofs, code debugging, exam prep..."
              className="flex-1 bg-transparent px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={widgetStreaming || !widgetInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Ask
            </button>
          </form>
        </section>

        {/* 6. Today's Class Schedule */}
        <section className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-violet-400">
                <CalendarClock className="h-3.5 w-3.5" />
                Today&apos;s Class Schedule
              </span>
              <h3 className="mt-1 font-display text-base font-bold text-[var(--text-primary)]">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/schedule')}
              className="text-xs font-semibold text-sky-400 hover:underline"
            >
              Week →
            </button>
          </div>

          <div className="my-4 space-y-3">
            {todaySchedule.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-hairline)] p-6 text-center text-xs text-[var(--text-muted)]">
                No classes scheduled today. Great day for deep focus!
              </div>
            ) : (
              todaySchedule.map((cls) => {
                const isLive = currentHHMM >= cls.start_time && currentHHMM <= cls.end_time;
                const isNext = currentHHMM < cls.start_time;
                return (
                  <div
                    key={cls.id}
                    className={`relative rounded-xl border p-3.5 transition ${
                      isLive
                        ? 'border-violet-500/50 bg-violet-500/10'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cls.color }} />
                        <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                          {cls.course_code}
                        </span>
                        <span className="rounded bg-[var(--bg-surface-solid)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                          {cls.class_type}
                        </span>
                      </div>
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                          Live
                        </span>
                      ) : isNext ? (
                        <span className="text-[10px] font-medium text-sky-400">Up Next</span>
                      ) : (
                        <span className="text-[10px] text-[var(--text-muted)]">Done</span>
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-sm font-semibold text-[var(--text-primary)]">
                      {cls.course_name}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Clock className="h-3 w-3" />
                        {cls.start_time} – {cls.end_time}
                      </span>
                      <span className="truncate">{cls.location}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/schedule')}
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
          >
            View Full Weekly Timetable
          </button>
        </section>
      </div>

      {/* ROW 3: ASYMMETRIC 4 : 5 : 3 — Assignment Progress | Weekly Study Analytics | Recent Study Notes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 3. Assignment Progress Visualization */}
        <section className="glass-panel rounded-2xl p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">Assignment Progress</h3>
            <button
              type="button"
              onClick={() => navigate('/assignments')}
              className="text-xs font-semibold text-sky-400 hover:underline"
            >
              All Tasks →
            </button>
          </div>

          <div className="mt-4">
            <AssignmentRingChart assignments={workspace?.assignments || []} />
          </div>

          <div className="mt-5 space-y-2.5">
            {activeAssignments.slice(0, 3).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => handleToggleAssignment(a)}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-violet-500/40 text-transparent transition hover:bg-violet-500/20"
                  title="Mark completed"
                >
                  <Check className="h-3 w-3" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{a.title}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {a.course_code} · Due {new Date(a.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                </div>
                <span className="font-mono-num text-[11px] font-semibold text-violet-400">{a.progress}%</span>
              </div>
            ))}
            {activeAssignments.length === 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                All assignments completed!
              </div>
            )}
          </div>
        </section>

        {/* 5. Weekly Study Analytics */}
        <section className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                Weekly Study Analytics
              </span>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {totalWeeklyHours} hrs
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                  +14% vs last wk
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="text-xs font-semibold text-violet-400 hover:underline"
            >
              Deep Dive →
            </button>
          </div>

          <div className="mt-3">
            <WeeklyStudyChart
              logs={workspace?.studyLogs || []}
              dailyGoal={user?.daily_goal_hours || 4.5}
              height={180}
            />
          </div>
        </section>

        {/* 8. Recent Study Notes */}
        <section className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">Recent Notes</h3>
            <button
              type="button"
              onClick={() => navigate('/notes')}
              className="text-xs font-semibold text-sky-400 hover:underline"
            >
              Library →
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {recentNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => navigate(`/notes?id=${note.id}`)}
                className="group cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 transition hover:border-violet-500/45"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-sky-400">{note.course_code}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {new Date(note.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs font-semibold text-[var(--text-primary)] group-hover:text-violet-300">
                  {note.title}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex gap-1">
                    {note.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[var(--bg-surface-solid)] px-1.5 py-0.5 text-[9.5px] text-[var(--text-muted)]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAiPrefill({
                        prompt: `Quiz me on my "${note.title}" note with 3 active-recall questions.`,
                        mode: 'quiz',
                        contextType: 'note',
                        contextId: note.id,
                        contextLabel: `Note · ${note.course_code}`,
                      });
                      navigate('/assistant');
                    }}
                    className="text-[10px] font-semibold text-violet-400 hover:underline"
                  >
                    Quiz me
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
