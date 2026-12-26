import type {
  AiConversation,
  AiMessage,
  Assignment,
  Exam,
  Note,
  ScheduleClass,
  StudyLog,
  User,
  WorkspaceData,
} from '../types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AdminUserRow {
  id: number;
  name: string;
  email: string;
  university: string;
  major: string;
  plan: 'free' | 'pro' | 'campus';
  role: 'student' | 'admin';
  streak_days: number;
  created_at: string;
  assignment_count: number;
  note_count: number;
  ai_message_count: number;
}

export interface AdminOverviewResponse {
  stats: {
    totalUsers: number;
    proUsers: number;
    campusUsers: number;
    freeUsers: number;
    activeSessions: number;
    totalConversations: number;
    totalMessages: number;
    totalAssignments: number;
    totalNotes: number;
    totalStudyHours: number;
    aiConfigured: boolean;
    uptimeSeconds: number;
  };
  users: AdminUserRow[];
}

export const api = {
  me: () => request<{ user: User | null }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: { name: string; email: string; password: string; university?: string; major?: string }) =>
    request<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  demoLogin: () => request<{ user: User }>('/api/auth/demo', { method: 'POST' }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  updateProfile: (payload: Partial<User>) =>
    request<{ user: User }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getDashboard: () => request<WorkspaceData>('/api/dashboard'),

  createAssignment: (payload: Partial<Assignment>) =>
    request<{ assignment: Assignment }>('/api/assignments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAssignment: (id: number, payload: Partial<Assignment>) =>
    request<{ assignment: Assignment }>(`/api/assignments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAssignment: (id: number) =>
    request<{ ok: boolean }>(`/api/assignments/${id}`, { method: 'DELETE' }),

  createExam: (payload: Partial<Exam>) =>
    request<{ exam: Exam }>('/api/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateExam: (id: number, payload: Partial<Exam>) =>
    request<{ exam: Exam }>(`/api/exams/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteExam: (id: number) =>
    request<{ ok: boolean }>(`/api/exams/${id}`, { method: 'DELETE' }),

  createScheduleClass: (payload: Partial<ScheduleClass>) =>
    request<{ scheduleClass: ScheduleClass }>('/api/schedule', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteScheduleClass: (id: number) =>
    request<{ ok: boolean }>(`/api/schedule/${id}`, { method: 'DELETE' }),

  createNote: (payload: Partial<Note>) =>
    request<{ note: Note }>('/api/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateNote: (id: number, payload: Partial<Note>) =>
    request<{ note: Note }>(`/api/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteNote: (id: number) =>
    request<{ ok: boolean }>(`/api/notes/${id}`, { method: 'DELETE' }),

  createStudyLog: (payload: Partial<StudyLog>) =>
    request<{ studyLog: StudyLog }>('/api/study-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listConversations: () => request<{ conversations: AiConversation[] }>('/api/ai/conversations'),
  createConversation: (title?: string, mode?: string) =>
    request<{ conversation: AiConversation }>('/api/ai/conversations', {
      method: 'POST',
      body: JSON.stringify({ title, mode }),
    }),
  updateConversation: (id: number, payload: Partial<AiConversation>) =>
    request<{ conversation: AiConversation }>(`/api/ai/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteConversation: (id: number) =>
    request<{ ok: boolean }>(`/api/ai/conversations/${id}`, { method: 'DELETE' }),
  getMessages: (conversationId: number) =>
    request<{ conversation: AiConversation; messages: AiMessage[] }>(
      `/api/ai/conversations/${conversationId}/messages`
    ),

  adminOverview: () => request<AdminOverviewResponse>('/api/admin/overview'),
  adminUpdateUser: (id: number, payload: { plan?: 'free' | 'pro' | 'campus'; role?: 'student' | 'admin' }) =>
    request<{ user: User }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminDeleteUser: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/users/${id}`, { method: 'DELETE' }),
};

export async function streamAiChat(
  payload: {
    conversationId?: number | null;
    message: string;
    mode: string;
    contextType?: string;
    contextId?: number;
    imageDataUrl?: string;
  },
  handlers: {
    onMeta?: (meta: { conversationId: number; contextLabel?: string }) => void;
    onToken: (token: string) => void;
    onDone?: (done: { conversationId: number; scopeStatus?: string }) => void;
  }
) {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'AI Assistant request failed');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const raw = trimmed.slice(5).trim();
      if (!raw) continue;
      try {
        const evt = JSON.parse(raw);
        if (evt.type === 'meta') handlers.onMeta?.(evt);
        if (evt.type === 'token' && evt.token) handlers.onToken(evt.token);
        if (evt.type === 'done') handlers.onDone?.(evt);
      } catch {
        // ignore partial chunk
      }
    }
  }
}
