import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  Check,
  Code2,
  GraduationCap,
  LineChart,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

const PREVIEW_TABS = [
  {
    id: 'assistant',
    label: 'AI Study Copilot',
    prompt: 'Explain scaled dot-product attention & show PyTorch masking',
    answerTitle: 'Why scale by 1 / √d_k?',
    answerBody:
      'Dividing by √d_k keeps pre-softmax variance at 1.0 so gradients stay responsive instead of vanishing inside softmax saturation tails.',
    code: `scores = (q @ k.transpose(-2, -1)) / math.sqrt(d_k)\nscores = scores.masked_fill(mask == 0, float('-inf'))\nweights = torch.softmax(scores, dim=-1)`,
  },
  {
    id: 'radar',
    label: 'Exam & Task Radar',
    prompt: 'CS 329 Midterm in 3d 14h · 78% syllabus readiness',
    answerTitle: 'Adaptive Study Allocation',
    answerBody:
      'Prioritizing Vanishing Gradients & Residual Nets (+45m tonight) raises projected exam readiness from 78% to 91% before Friday.',
    code: `Next Deadline: Transformer Attention Lab (Due Tomorrow · 72%)\nFocus Streak: 14 consecutive days · 26.0 hrs this week`,
  },
];

export const LandingPage: React.FC = () => {
  const { user, theme, toggleTheme, setUser, notify } = useApp();
  const navigate = useNavigate();
  const [annual, setAnnual] = useState(true);
  const [previewTab, setPreviewTab] = useState(0);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      const { user: demoUser } = await api.demoLogin();
      setUser(demoUser);
      notify('Welcome to StudySphere AI Demo Workspace', 'success');
      navigate('/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start demo', 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  const activePreview = PREVIEW_TABS[previewTab];

  return (
    <div className="ambient-canvas min-h-screen text-[var(--text-primary)]">
      {/* Top SaaS Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-secondary)]">
            <a href="#features" className="transition hover:text-[var(--text-primary)]">
              Workspace
            </a>
            <a href="#ai-copilot" className="transition hover:text-[var(--text-primary)]">
              AI Copilot
            </a>
            <a href="#pricing" className="transition hover:text-[var(--text-primary)]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
              aria-label="Toggle color mode"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-sky-300" /> : <Moon className="h-4 w-4 text-violet-600" />}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(124,58,237,0.75)] transition hover:bg-violet-500"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/auth')}
                  className="hidden sm:inline-flex rounded-xl border border-[var(--border-hairline)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/auth?mode=register')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(124,58,237,0.75)] transition hover:bg-violet-500"
                >
                  Start Free
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pb-20 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-300 dark:text-violet-300 [.light_&]:text-violet-700">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              <span>Next-Gen Academic Intelligence SaaS</span>
            </div>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[54px]">
              Your Entire Academic Life,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-sky-400">
                One Intelligent Space.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              StudySphere AI unifies context-aware AI tutoring, live exam countdowns, assignment velocity, class
              schedules, Markdown notes, and deep study analytics into one calm, futuristic workspace built for ambitious
              students.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={handleDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_32px_-8px_rgba(124,58,237,0.75)] transition hover:-translate-y-0.5 hover:bg-violet-500 disabled:opacity-60"
              >
                <Zap className="h-4 w-4 text-sky-300" />
                {demoLoading ? 'Launching Workspace...' : 'Try Live Demo Workspace'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/auth?mode=register')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-sky-400/50"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-sky-400" />
                Private workspace & encrypted sessions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-4 w-4 text-violet-400" />
                Syntax-formatted AI code & math
              </span>
            </div>
          </motion.div>

          {/* Interactive SaaS Product Preview */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="glass-panel subtle-grid relative overflow-hidden rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
                    app.studysphere.ai/dashboard
                  </span>
                </div>
                <div className="flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
                  {PREVIEW_TABS.map((t, idx) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPreviewTab(idx)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                        previewTab === idx
                          ? 'bg-violet-600 text-white'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-violet-500/25 bg-violet-500/10 px-4 py-3 text-xs font-medium text-[var(--text-primary)]">
                  <span className="mr-2 font-mono text-violet-400">PROMPT</span>
                  {activePreview.prompt}
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)]/80 p-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-sky-400">
                      <Sparkles className="h-3.5 w-3.5" />
                      {activePreview.answerTitle}
                    </span>
                    <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                      Context Synced
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {activePreview.answerBody}
                  </p>
                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-[#070B17] p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                      <Terminal className="h-3 w-3 text-violet-400" />
                      <span>OUTPUT</span>
                    </div>
                    <pre className="overflow-x-auto font-mono text-[11.5px] leading-relaxed text-sky-200">
                      <code>{activePreview.code}</code>
                    </pre>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Next Exam</div>
                    <div className="mt-1 font-mono-num text-sm font-bold text-[var(--text-primary)]">03d : 14h</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Weekly Study</div>
                    <div className="mt-1 font-mono-num text-sm font-bold text-sky-400">26.0 hrs</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Tasks Done</div>
                    <div className="mt-1 font-mono-num text-sm font-bold text-violet-400">84%</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Asymmetric Feature Bento */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-sky-400">
            Designed for Deep Academic Flow
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
            Every study tool, connected by context.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-12">
          <div id="ai-copilot" className="glass-panel glass-interactive rounded-2xl p-6 md:col-span-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold">Course-Aware AI Study Copilot</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Attach any study note, assignment, or exam syllabus directly into the chat. Switch between Deep Explainer,
              Socratic Tutor, Code Mentor, and Exam Quiz modes with streaming responses and one-click code copying.
            </p>
          </div>

          <div className="glass-panel glass-interactive rounded-2xl p-6 md:col-span-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <GraduationCap className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold">Live Exam Countdown & Readiness</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Real-time countdowns paired with syllabus topic checklists and readiness tracking so you never walk into an
              exam hall unprepared.
            </p>
          </div>

          <div className="glass-panel glass-interactive rounded-2xl p-6 md:col-span-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <CalendarClock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold">Smart Schedule & Pomodoro</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Live daily class timeline with a persistent 25-minute focus timer that logs completed study sessions to your
              weekly analytics automatically.
            </p>
          </div>

          <div className="glass-panel glass-interactive rounded-2xl p-6 md:col-span-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold">Markdown Notes + AI Quiz</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Write structured lecture notes with code blocks, then summon StudySphere AI in one click to summarize or
              turn your notes into active-recall quizzes.
            </p>
          </div>

          <div className="glass-panel glass-interactive rounded-2xl p-6 md:col-span-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <LineChart className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold">Interactive Study Analytics</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Track focus scores, weekly hours across courses, and assignment completion velocity with crisp visual
              charts.
            </p>
          </div>
        </div>
      </section>

      {/* SaaS Pricing Section */}
      <section id="pricing" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-violet-400">
              Transparent Student Pricing
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold">Start free, upgrade when finals hit.</h2>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                !annual ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                annual ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              Annual · Save 25%
            </button>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              name: 'Starter',
              price: '$0',
              period: 'forever',
              desc: 'Essential workspace for organizing classes, deadlines, and notes.',
              features: ['Up to 4 active courses', '25 AI Copilot prompts / week', 'Exam countdown & schedule', 'Markdown notes'],
              cta: 'Get Started Free',
              featured: false,
            },
            {
              name: 'Scholar Pro',
              price: annual ? '$7' : '$9',
              period: '/ month',
              desc: 'Unlimited AI tutoring, code mentor, and adaptive exam preparation.',
              features: [
                'Unlimited courses & notes',
                'Unlimited streaming AI Copilot',
                'Note-to-Quiz & Syllabus Context',
                'Full weekly study analytics',
              ],
              cta: 'Try Scholar Pro Demo',
              featured: true,
            },
            {
              name: 'Campus Cohort',
              price: annual ? '$22' : '$29',
              period: '/ month',
              desc: 'Built for study groups, labs, and honor societies collaborating together.',
              features: [
                'Everything in Scholar Pro',
                'Shared course study decks',
                'Priority model routing',
                'Exportable academic reports',
              ],
              cta: 'Create Cohort Account',
              featured: false,
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={`glass-panel flex flex-col justify-between rounded-2xl p-6 ${
                tier.featured ? 'border-violet-500/50 shadow-[0_0_40px_-14px_rgba(139,92,246,0.55)]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">{tier.name}</h3>
                  {tier.featured && (
                    <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-violet-300">
                      Most Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-extrabold">{tier.price}</span>
                  <span className="text-xs text-[var(--text-muted)]">{tier.period}</span>
                </div>
                <p className="mt-2.5 text-sm text-[var(--text-secondary)]">{tier.desc}</p>
                <ul className="mt-6 space-y-2.5">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                      <Check className="h-4 w-4 shrink-0 text-sky-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={tier.featured ? handleDemo : () => navigate('/auth?mode=register')}
                className={`mt-7 w-full rounded-xl py-2.5 text-sm font-semibold transition ${
                  tier.featured
                    ? 'bg-violet-600 text-white hover:bg-violet-500'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-violet-500/40'
                }`}
              >
                {tier.cta}
              </button>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-[var(--border-hairline)] py-8 text-center text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row">
          <BrandLogo />
          <span>StudySphere AI — Your Entire Academic Life, One Intelligent Space.</span>
        </div>
      </footer>
    </div>
  );
};
