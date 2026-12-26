import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  GraduationCap,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const CommandPalette: React.FC = () => {
  const { commandOpen, setCommandOpen, theme, toggleTheme, togglePomodoro, setAiPrefill, workspace } = useApp();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const items = useMemo(() => {
    const base = [
      { id: 'dash', label: 'Go to Overview Dashboard', group: 'Navigate', icon: LayoutDashboard, action: () => navigate('/dashboard') },
      { id: 'ai', label: 'Open AI Study Assistant', group: 'Navigate', icon: Sparkles, action: () => navigate('/assistant') },
      { id: 'assign', label: 'View Assignments Tracker', group: 'Navigate', icon: CheckSquare, action: () => navigate('/assignments') },
      { id: 'exams', label: 'Open Exam Countdown & Prep', group: 'Navigate', icon: GraduationCap, action: () => navigate('/exams') },
      { id: 'sched', label: 'View Class Schedule', group: 'Navigate', icon: CalendarDays, action: () => navigate('/schedule') },
      { id: 'notes', label: 'Browse Study Notes', group: 'Navigate', icon: BookOpen, action: () => navigate('/notes') },
      { id: 'analytics', label: 'Inspect Weekly Study Analytics', group: 'Navigate', icon: BarChart3, action: () => navigate('/analytics') },
      { id: 'settings', label: 'Account Settings & Plan', group: 'Navigate', icon: Settings, action: () => navigate('/settings') },
      {
        id: 'pomodoro',
        label: 'Toggle Focus Timer (25m Pomodoro)',
        group: 'Actions',
        icon: Timer,
        action: () => togglePomodoro(),
      },
      {
        id: 'theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`,
        group: 'Actions',
        icon: theme === 'dark' ? Sun : Moon,
        action: () => toggleTheme(),
      },
      {
        id: 'ai-quiz',
        label: 'Ask AI: Generate practice quiz for next exam',
        group: 'AI Quick Prompts',
        icon: Sparkles,
        action: () => {
          const nextExam = workspace?.exams?.[0];
          setAiPrefill({
            prompt: nextExam
              ? `Create 4 exam-style practice questions with solutions for ${nextExam.course_code}: ${nextExam.title}.`
              : 'Create 4 university-level practice questions for my current coursework.',
            mode: 'quiz',
            contextType: nextExam ? 'exam' : undefined,
            contextId: nextExam?.id,
            contextLabel: nextExam ? `Exam · ${nextExam.course_code}` : undefined,
          });
          navigate('/assistant');
        },
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q));
  }, [query, theme, workspace, navigate, togglePomodoro, toggleTheme, setAiPrefill]);

  return (
    <AnimatePresence>
      {commandOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCommandOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 px-4 pt-20 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-elevated w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
              <Search className="h-4 w-4 text-violet-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page, launch AI prompt, or toggle focus timer..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">No matching commands found.</div>
              ) : (
                items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        item.action();
                        setCommandOpen(false);
                        setQuery('');
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-violet-500/10"
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="h-4 w-4 text-violet-400" />
                        <span className="font-medium text-[var(--text-primary)]">{item.label}</span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">{item.group}</span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
