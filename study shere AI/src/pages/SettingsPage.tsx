import React, { useState } from 'react';
import { Check, Crown, Download, Moon, Save, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

export const SettingsPage: React.FC = () => {
  const { user, setUser, theme, setTheme, workspace, notify } = useApp();

  const [name, setName] = useState(user?.name || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [major, setMajor] = useState(user?.major || '');
  const [academicYear, setAcademicYear] = useState(user?.academic_year || '');
  const [gpa, setGpa] = useState(String(user?.gpa ?? 3.85));
  const [dailyGoal, setDailyGoal] = useState(String(user?.daily_goal_hours ?? 4.5));
  const [personalBio, setPersonalBio] = useState(user?.personal_bio || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { user: updated } = await api.updateProfile({
        name,
        university,
        major,
        academic_year: academicYear,
        gpa: Number(gpa),
        daily_goal_hours: Number(dailyGoal),
        personal_bio: personalBio,
      });
      setUser(updated);
      notify('Academic profile & AI context updated', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePlanChange = async (plan: 'free' | 'pro' | 'campus') => {
    try {
      const { user: updated } = await api.updateProfile({ plan });
      setUser(updated);
      notify(`Switched subscription to ${plan.toUpperCase()}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Plan update failed', 'error');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ user, workspace }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studysphere-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Workspace backup exported', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="glass-panel space-y-4 rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Academic Profile</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                StudySphere AI uses your profile to personalize explanations and study targets.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">University</label>
              <input
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">Major</label>
              <input
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">Academic Standing</label>
              <input
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">Target GPA</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4.0"
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-muted)]">Daily Study Goal (Hours)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="14"
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-[var(--text-muted)]">
                Personal Bio &amp; AI Context (goals, research, learning style, anything about you)
              </label>
              <textarea
                rows={3}
                value={personalBio}
                onChange={(e) => setPersonalBio(e.target.value)}
                placeholder="Share your career goals, research interests, learning preferences, or personal background so StudySphere AI can answer questions about you accurately..."
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>

        {/* Appearance & Theme */}
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Visual Theme</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Switch between signature Deep Navy Dark Mode and crisp Academic Light Mode.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`rounded-2xl border p-4 text-left transition ${
                  theme === 'dark'
                    ? 'border-violet-500 bg-violet-500/15'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                }`}
              >
                <Moon className="h-5 w-5 text-violet-400" />
                <div className="mt-3 font-display text-sm font-bold">Deep Navy</div>
                <div className="text-[11px] text-[var(--text-muted)]">Signature dark SaaS mode</div>
              </button>

              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`rounded-2xl border p-4 text-left transition ${
                  theme === 'light'
                    ? 'border-sky-500 bg-sky-500/15'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                }`}
              >
                <Sun className="h-5 w-5 text-sky-400" />
                <div className="mt-3 font-display text-sm font-bold">Daylight Paper</div>
                <div className="text-[11px] text-[var(--text-muted)]">High-contrast light mode</div>
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-secondary)]">
            Signed in as <strong className="text-[var(--text-primary)]">{user?.email}</strong>
          </div>
        </div>
      </div>

      {/* SaaS Subscription Management */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-violet-400" />
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">StudySphere SaaS Plan</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { id: 'free' as const, name: 'Starter', price: '$0/mo', perks: ['4 courses', 'Standard AI prompts', 'Schedule & Notes'] },
            { id: 'pro' as const, name: 'Scholar Pro', price: '$9/mo', perks: ['Unlimited AI Tutor', 'Note-to-Quiz Context', 'Full Analytics'] },
            { id: 'campus' as const, name: 'Campus Cohort', price: '$29/mo', perks: ['Everything in Pro', 'Priority Model Routing', 'Study Group Sync'] },
          ].map((p) => {
            const active = user?.plan === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-5 transition ${
                  active
                    ? 'border-violet-500/60 bg-violet-500/10'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold">{p.name}</h3>
                  <span className="font-mono-num text-sm font-bold text-sky-400">{p.price}</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {p.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      {perk}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={active}
                  onClick={() => handlePlanChange(p.id)}
                  className={`mt-4 w-full rounded-xl py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                      : 'bg-violet-600 text-white hover:bg-violet-500'
                  }`}
                >
                  {active ? 'Current Active Plan' : `Switch to ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
