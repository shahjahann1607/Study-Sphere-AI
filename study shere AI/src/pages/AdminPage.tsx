import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Crown,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, type AdminOverviewResponse } from '../lib/api';

export const AdminPage: React.FC = () => {
  const { user, notify } = useApp();
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'pro' | 'campus'>('all');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.adminOverview();
      setData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load admin console', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    const q = search.trim().toLowerCase();
    return data.users.filter((u) => {
      if (planFilter !== 'all' && u.plan !== planFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.university || '').toLowerCase().includes(q)
      );
    });
  }, [data?.users, search, planFilter]);

  const handlePlanChange = async (id: number, plan: 'free' | 'pro' | 'campus') => {
    try {
      await api.adminUpdateUser(id, { plan });
      notify(`Updated user #${id} plan to ${plan.toUpperCase()}`, 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Plan update failed', 'error');
    }
  };

  const handleRoleChange = async (id: number, role: 'student' | 'admin') => {
    try {
      await api.adminUpdateUser(id, { role });
      notify(`Updated user #${id} role to ${role}`, 'success');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Role update failed', 'error');
    }
  };

  const handleDeleteUser = async (id: number, email: string) => {
    try {
      await api.adminDeleteUser(id);
      notify(`Deleted account ${email}`, 'info');
      await loadOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-panel rounded-2xl p-5">
              <div className="skeleton-box h-4 w-24 rounded" />
              <div className="skeleton-box mt-3 h-8 w-16 rounded" />
            </div>
          ))}
        </div>
        <div className="glass-panel rounded-2xl p-6">
          <div className="skeleton-box h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const stats = data?.stats;

  return (
    <div className="space-y-5">
      {/* Admin Header Banner */}
      <div className="glass-panel subtle-grid flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-500/35 bg-violet-500/15 text-violet-400">
            <ShieldCheck className="h-5.5 w-5.5" />
          </div>
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-sky-400">
              <span>SaaS Operations Console</span>
              <span>·</span>
              <span>Signed in as {user?.email}</span>
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-[var(--text-primary)]">
              StudySphere AI Platform Administration
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium ${
              stats?.aiConfigured
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            OpenRouter AI: {stats?.aiConfigured ? 'Connected' : 'Fallback Mode'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 font-mono-num text-[var(--text-secondary)]">
            <Server className="h-3.5 w-3.5 text-sky-400" />
            Uptime {stats?.uptimeSeconds ?? 0}s
          </span>
        </div>
      </div>

      {/* Platform KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Registered Accounts</span>
            <Users className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-[var(--text-primary)]">
            {stats?.totalUsers ?? 0}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {stats?.activeSessions ?? 0} active sessions
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Paid Subscriptions</span>
            <Crown className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-sky-400">
            {(stats?.proUsers ?? 0) + (stats?.campusUsers ?? 0)}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {stats?.proUsers ?? 0} Pro · {stats?.campusUsers ?? 0} Campus · {stats?.freeUsers ?? 0} Free
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>AI Copilot Messages</span>
            <Bot className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-violet-400">
            {stats?.totalMessages ?? 0}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Across {stats?.totalConversations ?? 0} study threads
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Academic Activity</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-num text-3xl font-bold text-[var(--text-primary)]">
            {stats?.totalStudyHours ?? 0}h
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {stats?.totalAssignments ?? 0} tasks · {stats?.totalNotes ?? 0} notes
          </p>
        </div>
      </div>

      {/* User & Subscription Management Table */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              Account & Plan Management
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Manage SaaS subscription tiers, administrative roles, and account lifecycle.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by name, email, school..."
                className="bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value as 'all' | 'free' | 'pro' | 'campus')}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="all">All Plans</option>
              <option value="free">Starter (Free)</option>
              <option value="pro">Scholar Pro</option>
              <option value="campus">Campus Cohort</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-3 pr-4">User</th>
                <th className="py-3 pr-4">University</th>
                <th className="py-3 pr-4">Activity</th>
                <th className="py-3 pr-4">Plan</th>
                <th className="py-3 pr-4">Role</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredUsers.map((u) => {
                const isSelf = u.id === user?.id;
                return (
                  <tr key={u.id} className="transition hover:bg-[var(--bg-subtle)]">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {u.name}{' '}
                        {isSelf && (
                          <span className="ml-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-400">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{u.email}</div>
                    </td>
                    <td className="py-3.5 pr-4 text-[var(--text-secondary)]">
                      <div>{u.university}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{u.major}</div>
                    </td>
                    <td className="py-3.5 pr-4 font-mono-num text-[var(--text-secondary)]">
                      {u.assignment_count} tasks · {u.note_count} notes · {u.ai_message_count} AI msgs
                    </td>
                    <td className="py-3.5 pr-4">
                      <select
                        value={u.plan}
                        onChange={(e) => handlePlanChange(u.id, e.target.value as 'free' | 'pro' | 'campus')}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="free">Free</option>
                        <option value="pro">Scholar Pro</option>
                        <option value="campus">Campus</option>
                      </select>
                    </td>
                    <td className="py-3.5 pr-4">
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as 'student' | 'admin')}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] focus:outline-none disabled:opacity-60"
                      >
                        <option value="student">Student</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleDeleteUser(u.id, u.email)}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-30"
                        title={isSelf ? 'Cannot delete current admin' : 'Delete user'}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
