import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  Crown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { CommandPalette } from './CommandPalette';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles, badge: 'AI' },
  { to: '/assignments', label: 'Assignments', icon: CheckSquare },
  { to: '/exams', label: 'Exams', icon: GraduationCap },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/notes', label: 'Study Notes', icon: BookOpen },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings & Plan', icon: Settings },
];

const MOBILE_TABS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/assistant', label: 'AI Tutor', icon: Sparkles },
  { to: '/assignments', label: 'Tasks', icon: CheckSquare },
  { to: '/exams', label: 'Exams', icon: GraduationCap },
  { to: '/notes', label: 'Notes', icon: BookOpen },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    theme,
    toggleTheme,
    logout,
    pomodoroSeconds,
    pomodoroRunning,
    togglePomodoro,
    resetPomodoro,
    setCommandOpen,
  } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const mins = String(Math.floor(pomodoroSeconds / 60)).padStart(2, '0');
  const secs = String(pomodoroSeconds % 60).padStart(2, '0');

  const navList =
    user?.role === 'admin'
      ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Console', icon: ShieldCheck, badge: 'ADMIN' }]
      : NAV_ITEMS;

  const currentNav = navList.find((n) => location.pathname.startsWith(n.to));

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="ambient-canvas min-h-screen flex">
      <CommandPalette />

      {/* Desktop Animated Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 82 : 254 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:flex sticky top-0 h-screen shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] backdrop-blur-xl px-3 py-4 z-30"
      >
        <div>
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1.5'} mb-6`}>
            <button type="button" onClick={() => navigate('/dashboard')} className="text-left focus:outline-none">
              <BrandLogo compact={collapsed} />
            </button>
            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
          </div>

          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="mx-auto mb-4 flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <nav className="space-y-1">
            {navList.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `group relative flex items-center ${
                      collapsed ? 'justify-center px-2' : 'justify-between px-3'
                    } rounded-xl py-2.5 text-[13.5px] font-medium transition-all ${
                      isActive
                        ? 'bg-violet-500/14 text-[var(--text-primary)] border border-violet-500/30 shadow-[0_0_24px_-10px_rgba(139,92,246,0.55)]'
                        : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-3">
                        <Icon
                          className={`h-[18px] w-[18px] shrink-0 transition ${
                            isActive ? 'text-violet-400' : 'text-[var(--text-muted)] group-hover:text-sky-400'
                          }`}
                        />
                        {!collapsed && <span>{item.label}</span>}
                      </div>
                      {!collapsed && item.badge && (
                        <span className="rounded-md bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User & Plan Card */}
        <div className="space-y-2.5">
          {!collapsed && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-400">
                  <Crown className="h-3.5 w-3.5" />
                  {user?.plan === 'campus' ? 'Campus' : user?.plan === 'pro' ? 'Scholar Pro' : 'Free Plan'}
                </span>
                <span className="font-mono-num text-[11px] text-sky-400">{user?.streak_days || 1}d streak</span>
              </div>
              <p className="mt-1.5 truncate text-xs font-semibold text-[var(--text-primary)]">{user?.name}</p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">{user?.major}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className={`flex w-full items-center ${
              collapsed ? 'justify-center' : 'gap-2.5 px-3'
            } rounded-xl py-2 text-xs font-medium text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-400`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </motion.aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileDrawer(false)}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm md:hidden"
          >
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-72 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] p-4"
            >
              <div>
                <div className="mb-6 flex items-center justify-between">
                  <BrandLogo />
                  <button
                    type="button"
                    onClick={() => setMobileDrawer(false)}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {navList.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileDrawer(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                            isActive
                              ? 'bg-violet-500/15 text-[var(--text-primary)] border border-violet-500/30'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 text-violet-400" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-400 hover:bg-rose-500/10"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 backdrop-blur-xl md:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawer(true)}
              className="rounded-lg border border-[var(--border-hairline)] p-2 text-[var(--text-secondary)] md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-base font-bold text-[var(--text-primary)] md:text-lg">
                {currentNav?.label || 'StudySphere AI'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            {/* Live Focus Timer Pill */}
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  pomodoroRunning ? 'animate-pulse bg-emerald-400' : 'bg-sky-400/60'
                }`}
              />
              <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                {mins}:{secs}
              </span>
              <button
                type="button"
                onClick={togglePomodoro}
                className="rounded-md p-1 text-[var(--text-secondary)] transition hover:bg-violet-500/15 hover:text-violet-400"
                title={pomodoroRunning ? 'Pause Focus Timer' : 'Start 25m Focus Timer'}
              >
                {pomodoroRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={resetPomodoro}
                className="rounded-md p-1 text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                title="Reset Focus Timer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            {/* Command Palette Button */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden lg:inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
            >
              <Command className="h-3.5 w-3.5 text-violet-400" />
              <span>Quick Command</span>
              <kbd className="rounded bg-[var(--bg-surface-solid)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                Ctrl K
              </kbd>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-sky-300" /> : <Moon className="h-4 w-4 text-violet-600" />}
            </button>

            {/* User Avatar */}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/15 font-display text-xs font-bold text-violet-300 transition hover:bg-violet-500/25"
              title={user?.name}
            >
              {user?.name
                ?.split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase() || 'ST'}
            </button>
          </div>
        </header>

        {/* Smooth Page Transition Container */}
        <main className="flex-1 px-4 py-5 pb-24 md:px-7 md:py-6 md:pb-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="mx-auto max-w-[1440px]"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Dedicated Mobile Bottom Tab Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[var(--border-hairline)] bg-[var(--bg-surface-solid)]/95 px-2 py-2 backdrop-blur-xl md:hidden">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 rounded-xl px-3 py-1 text-[11px] font-medium transition ${
                  isActive ? 'text-violet-400' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
