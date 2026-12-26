import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { User, WorkspaceData } from '../types';

export interface ToastItem {
  id: string;
  title: string;
  type: 'success' | 'info' | 'error';
}

export interface AiPrefill {
  prompt?: string;
  mode?: string;
  contextType?: 'note' | 'exam' | 'assignment';
  contextId?: number;
  contextLabel?: string;
}

interface AppContextValue {
  user: User | null;
  authChecked: boolean;
  workspace: WorkspaceData | null;
  workspaceLoading: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  refreshWorkspace: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  logout: () => Promise<void>;
  toasts: ToastItem[];
  notify: (title: string, type?: 'success' | 'info' | 'error') => void;
  dismissToast: (id: string) => void;
  aiPrefill: AiPrefill | null;
  setAiPrefill: React.Dispatch<React.SetStateAction<AiPrefill | null>>;
  pomodoroSeconds: number;
  pomodoroRunning: boolean;
  pomodoroCourse: string;
  setPomodoroCourse: (code: string) => void;
  togglePomodoro: () => void;
  resetPomodoro: () => void;
  commandOpen: boolean;
  setCommandOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('studysphere-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [aiPrefill, setAiPrefill] = useState<AiPrefill | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  // Global Pomodoro timer (25 min default)
  const [pomodoroSeconds, setPomodoroSeconds] = useState(25 * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pomodoroCourse, setPomodoroCourse] = useState('CS 329');

  const notify = useCallback((title: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    localStorage.setItem('studysphere-theme', theme);
  }, [theme]);

  const setTheme = useCallback(
    (next: 'dark' | 'light') => {
      setThemeState(next);
      if (user) {
        api.updateProfile({ theme: next }).catch(() => {});
      }
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const refreshWorkspace = useCallback(async () => {
    setWorkspaceLoading(true);
    try {
      const data = await api.getDashboard();
      setWorkspace(data);
    } catch (err) {
      console.error(err);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    api
      .me()
      .then(({ user: u }) => {
        setUser(u);
        if (u?.theme === 'light' || u?.theme === 'dark') {
          setThemeState(u.theme);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) {
      refreshWorkspace();
    } else {
      setWorkspace(null);
    }
  }, [user, refreshWorkspace]);

  // Pomodoro tick
  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = setInterval(() => {
      setPomodoroSeconds((prev) => {
        if (prev <= 1) {
          setPomodoroRunning(false);
          if (user) {
            api
              .createStudyLog({
                course_code: pomodoroCourse,
                hours: 0.42,
                focus_score: 96,
                session_type: 'Pomodoro Sprint',
              })
              .then(() => {
                refreshWorkspace();
                notify(`Focus sprint logged for ${pomodoroCourse} (+25m)`, 'success');
              })
              .catch(() => {});
          }
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [pomodoroRunning, pomodoroCourse, user, refreshWorkspace, notify]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const togglePomodoro = () => setPomodoroRunning((r) => !r);
  const resetPomodoro = () => {
    setPomodoroRunning(false);
    setPomodoroSeconds(25 * 60);
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
    setWorkspace(null);
    notify('Signed out of StudySphere AI', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authChecked,
        workspace,
        workspaceLoading,
        theme,
        toggleTheme,
        setTheme,
        refreshWorkspace,
        setUser,
        logout,
        toasts,
        notify,
        dismissToast,
        aiPrefill,
        setAiPrefill,
        pomodoroSeconds,
        pomodoroRunning,
        pomodoroCourse,
        setPomodoroCourse,
        togglePomodoro,
        resetPomodoro,
        commandOpen,
        setCommandOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
