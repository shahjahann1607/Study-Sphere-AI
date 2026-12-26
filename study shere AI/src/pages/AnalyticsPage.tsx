import React, { useMemo, useState } from 'react';
import { BarChart3, Clock, Flame, Plus, Target } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { WeeklyStudyChart } from '../components/WeeklyStudyChart';

export const AnalyticsPage: React.FC = () => {
  const { user, workspace, refreshWorkspace, notify } = useApp();
  const [courseCode, setCourseCode] = useState('CS 329');
  const [hours, setHours] = useState('1.5');
  const [sessionType, setSessionType] = useState('Deep Work');

  const logs = workspace?.studyLogs || [];
  const courses = workspace?.courses || [];

  const stats = useMemo(() => {
    const totalHours = logs.reduce((acc, l) => acc + l.hours, 0);
    const avgFocus = logs.length
      ? Math.round(logs.reduce((acc, l) => acc + l.focus_score, 0) / logs.length)
      : 90;

    const byCourse = new Map<string, number>();
    for (const l of logs) {
      byCourse.set(l.course_code, (byCourse.get(l.course_code) || 0) + l.hours);
    }
    const courseBreakdown = Array.from(byCourse.entries())
      .map(([code, hrs]) => ({
        code,
        hours: Number(hrs.toFixed(1)),
        pct: totalHours ? Math.round((hrs / totalHours) * 100) : 0,
        color: courses.find((c) => c.code === code)?.color || '#8B5CF6',
      }))
      .sort((a, b) => b.hours - a.hours);

    return { totalHours: totalHours.toFixed(1), avgFocus, courseBreakdown };
  }, [logs, courses]);

  const handleLogSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createStudyLog({
        course_code: courseCode,
        hours: Number(hours),
        session_type: sessionType,
        focus_score: 93,
      });
      await refreshWorkspace();
      notify(`Logged ${hours}h for ${courseCode}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to log session', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Total Tracked Study</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-[var(--text-primary)]">
            {stats.totalHours}h
          </div>
          <p className="mt-1 text-xs text-emerald-400">Across {logs.length} focus sessions</p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Mean Focus Quality</span>
            <Target className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-violet-400">{stats.avgFocus}%</div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Deep-work concentration index</p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Active Streak</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-sky-400">
            {user?.streak_days || 1} days
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Daily goal: {user?.daily_goal_hours}h / day</p>
        </div>
      </div>

      {/* Main Chart + Log Session */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4.5 w-4.5 text-sky-400" />
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                7-Day Study Velocity vs Target
              </h2>
            </div>
          </div>
          <WeeklyStudyChart logs={logs} dailyGoal={user?.daily_goal_hours || 4.5} height={225} />
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-4">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">Log Study Session</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Record offline reading, problem sets, or library sessions.
            </p>
            <form onSubmit={handleLogSession} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--text-muted)]">Course</label>
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-muted)]">Hours</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="12"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--text-muted)]">Type</label>
                  <select
                    value={sessionType}
                    onChange={(e) => setSessionType(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
                  >
                    <option>Deep Work</option>
                    <option>Exam Prep</option>
                    <option>Problem Set</option>
                    <option>Coding Lab</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2.5 text-xs font-semibold text-white hover:bg-violet-500"
              >
                <Plus className="h-4 w-4" />
                Log Session
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Course Distribution */}
      <div className="glass-panel rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">Time Distribution by Course</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {stats.courseBreakdown.map((item) => (
            <div key={item.code} className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-[var(--text-primary)]">{item.code}</span>
                <span className="font-mono-num text-[var(--text-secondary)]">
                  {item.hours}h ({item.pct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface-solid)]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
