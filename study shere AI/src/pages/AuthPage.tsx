import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

export const AuthPage: React.FC = () => {
  const [params] = useSearchParams();
  const initialMode = params.get('mode');
  const [authTab, setAuthTab] = useState<'student' | 'register' | 'admin'>(
    initialMode === 'register' ? 'register' : initialMode === 'admin' ? 'admin' : 'student'
  );
  const isRegister = authTab === 'register';
  const [name, setName] = useState('');
  const [email, setEmail] = useState(initialMode === 'admin' ? 'admin@studysphere.ai' : '');
  const [password, setPassword] = useState('');
  const [university, setUniversity] = useState('');
  const [major, setMajor] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { setUser, notify } = useApp();
  const navigate = useNavigate();

  const handleTabChange = (tab: 'student' | 'register' | 'admin') => {
    setAuthTab(tab);
    setError('');
    if (tab === 'admin') {
      setEmail('admin@studysphere.ai');
      setPassword('');
    } else if (email === 'admin@studysphere.ai') {
      setEmail('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = isRegister
        ? await api.register({ name, email, password, university, major })
        : await api.login(email, password);
      if (authTab === 'admin' && res.user.role !== 'admin') {
        setError('This account does not have Administrator privileges.');
        setSubmitting(false);
        return;
      }
      setUser(res.user);
      notify(
        isRegister
          ? 'Workspace created! Welcome to StudySphere AI.'
          : res.user.role === 'admin'
          ? 'Signed into StudySphere Admin Console'
          : 'Signed in successfully',
        'success'
      );
      navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const { user } = await api.demoLogin();
      setUser(user);
      notify('Signed into Maya Lin Demo Workspace', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ambient-canvas flex min-h-screen flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-5xl">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to StudySphere AI
        </button>

        <div className="glass-panel grid grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-12">
          {/* Left Identity Panel */}
          <div className="subtle-grid flex flex-col justify-between border-b border-[var(--border-hairline)] bg-violet-500/[0.04] p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
            <div>
              <BrandLogo />
              <h2 className="mt-8 font-display text-2xl font-bold leading-snug text-[var(--text-primary)]">
                Your Entire Academic Life, One Intelligent Space.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                Keep your lectures, AI study tutor, exam countdowns, and weekly focus analytics synchronized in one
                distraction-free environment.
              </p>
            </div>

            <div className="mt-8 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-300 dark:text-violet-300 [.light_&]:text-violet-700">
                <Sparkles className="h-4 w-4 text-sky-400" />
                Instant Demo Access
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Explore a pre-populated CS & AI student workspace with live schedules, notes, and AI threads.
              </p>
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={submitting}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
              >
                <Zap className="h-3.5 w-3.5 text-sky-300" />
                Enter Demo Workspace (Maya Lin)
              </button>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-8 sm:p-10 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-bold">
                {authTab === 'admin'
                  ? 'Administrator Sign In'
                  : isRegister
                  ? 'Create your student account'
                  : 'Welcome back'}
              </h1>

              <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => handleTabChange('student')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    authTab === 'student' ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('register')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    authTab === 'register' ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('admin')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                    authTab === 'admin' ? 'bg-sky-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  Admin
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {isRegister && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-violet-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Academic Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-violet-500 focus:outline-none"
                />
              </div>

              {isRegister && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">University</label>
                    <input
                      value={university}
                      onChange={(e) => setUniversity(e.target.value)}
                      placeholder="MIT / Stanford / State U"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Major</label>
                    <input
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      placeholder="Computer Science"
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(124,58,237,0.7)] transition hover:bg-violet-500 disabled:opacity-60"
              >
                {submitting ? 'Authenticating...' : isRegister ? 'Create Free Workspace' : 'Sign In to Workspace'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
