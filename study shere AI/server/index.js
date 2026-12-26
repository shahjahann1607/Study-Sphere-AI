import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from './env.js';
import {
  db,
  initSchema,
  hashPassword,
  verifyPassword,
  seedUserWorkspace,
  ensureDemoAccount,
  ensureAdminAccount,
} from './db.js';
import {
  createSessionCookie,
  clearSessionCookie,
  getAuthenticatedUser,
  requireAuth,
  requireAdmin,
} from './auth.js';
import { streamAcademicResponse } from './ai.js';

loadEnv();
initSchema();
ensureDemoAccount();
ensureAdminAccount();

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '1mb' }));

// Simple per-IP rate limiter for auth & AI endpoints
const rateBuckets = new Map();
function rateLimit(maxHits, windowMs) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const entry = rateBuckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > entry.resetAt) {
      entry.count = 0;
      entry.resetAt = now + windowMs;
    }
    entry.count += 1;
    rateBuckets.set(key, entry);
    if (entry.count > maxHits) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    }
    next();
  };
}

// Health check (minimal non-leaking response)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'StudySphere AI' });
});

// ================= AUTH ROUTES =================
app.get('/api/auth/me', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.json({ user: null });
  res.json({ user });
});

app.post('/api/auth/register', rateLimit(20, 60_000), (req, res) => {
  const { name, email, password, university, major } = req.body || {};
  if (!name || !email || !password || String(password).length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const info = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, university, major, academic_year, gpa, daily_goal_hours, plan, theme, streak_days, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim().slice(0, 80),
      normalizedEmail,
      hashPassword(String(password)),
      String(university || 'State University').trim().slice(0, 100),
      String(major || 'Computer Science').trim().slice(0, 100),
      'Sophomore · Class of 2028',
      3.75,
      4.0,
      'free',
      'dark',
      1,
      new Date().toISOString()
    );

  const userId = Number(info.lastInsertRowid);
  seedUserWorkspace(userId, false);
  createSessionCookie(res, userId);

  const user = db
    .prepare(
      "SELECT id, name, email, university, major, academic_year, gpa, daily_goal_hours, plan, COALESCE(role, 'student') AS role, COALESCE(personal_bio, '') AS personal_bio, theme, streak_days, created_at FROM users WHERE id = ?"
    )
    .get(userId);
  res.status(201).json({ user });
});

app.post('/api/auth/login', rateLimit(30, 60_000), (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!userRow || !verifyPassword(String(password), userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  createSessionCookie(res, userRow.id);
  const { password_hash, ...safeUser } = userRow;
  res.json({ user: safeUser });
});

app.post('/api/auth/demo', (_req, res) => {
  const demo = ensureDemoAccount();
  createSessionCookie(res, demo.id);
  const { password_hash, ...safeUser } = demo;
  res.json({ user: safeUser });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// ================= PROFILE & SETTINGS =================
app.patch('/api/profile', requireAuth, (req, res) => {
  const { name, university, major, academic_year, gpa, daily_goal_hours, plan, theme, personal_bio } = req.body || {};
  const u = req.user;
  const nextTheme = theme === 'light' || theme === 'dark' ? theme : u.theme;
  const nextPlan = ['free', 'pro', 'campus'].includes(plan) ? plan : u.plan;

  db.prepare(
    `UPDATE users
     SET name = ?, university = ?, major = ?, academic_year = ?, gpa = ?, daily_goal_hours = ?, plan = ?, theme = ?, personal_bio = ?
     WHERE id = ?`
  ).run(
    name !== undefined ? String(name).trim().slice(0, 80) : u.name,
    university !== undefined ? String(university).trim().slice(0, 100) : u.university,
    major !== undefined ? String(major).trim().slice(0, 100) : u.major,
    academic_year !== undefined ? String(academic_year).trim().slice(0, 60) : u.academic_year,
    gpa !== undefined ? Math.min(4.0, Math.max(0, Number(gpa) || 0)) : u.gpa,
    daily_goal_hours !== undefined ? Math.min(16, Math.max(0.5, Number(daily_goal_hours) || 4)) : u.daily_goal_hours,
    nextPlan,
    nextTheme,
    personal_bio !== undefined ? String(personal_bio).trim().slice(0, 2000) : u.personal_bio || '',
    u.id
  );

  const updated = db
    .prepare(
      "SELECT id, name, email, university, major, academic_year, gpa, daily_goal_hours, plan, COALESCE(role, 'student') AS role, COALESCE(personal_bio, '') AS personal_bio, theme, streak_days, created_at FROM users WHERE id = ?"
    )
    .get(u.id);
  res.json({ user: updated });
});

// ================= WORKSPACE OVERVIEW =================
app.get('/api/dashboard', requireAuth, (req, res) => {
  const uid = req.user.id;
  const courses = db.prepare('SELECT * FROM courses WHERE user_id = ?').all(uid);
  const assignments = db
    .prepare('SELECT * FROM assignments WHERE user_id = ? ORDER BY due_date ASC')
    .all(uid);
  const exams = db
    .prepare('SELECT * FROM exams WHERE user_id = ? ORDER BY exam_date ASC')
    .all(uid)
    .map((e) => ({ ...e, topics: safeJson(e.topics_json, []) }));
  const schedule = db
    .prepare('SELECT * FROM schedule_classes WHERE user_id = ? ORDER BY day_of_week ASC, start_time ASC')
    .all(uid);
  const notes = db
    .prepare('SELECT * FROM notes WHERE user_id = ? ORDER BY is_pinned DESC, updated_at DESC')
    .all(uid)
    .map((n) => ({ ...n, tags: safeJson(n.tags_json, []) }));
  const studyLogs = db
    .prepare('SELECT * FROM study_logs WHERE user_id = ? ORDER BY date ASC')
    .all(uid);
  const conversations = db
    .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY pinned DESC, updated_at DESC')
    .all(uid);

  res.json({ courses, assignments, exams, schedule, notes, studyLogs, conversations });
});

// ================= COURSES =================
app.post('/api/courses', requireAuth, (req, res) => {
  const { code, name, color, instructor, credits } = req.body || {};
  if (!code || !name) return res.status(400).json({ error: 'Course code and name required' });
  const info = db
    .prepare('INSERT INTO courses (user_id, code, name, color, instructor, credits) VALUES (?, ?, ?, ?, ?, ?)')
    .run(
      req.user.id,
      String(code).trim().slice(0, 20),
      String(name).trim().slice(0, 120),
      color || '#8B5CF6',
      String(instructor || '').trim().slice(0, 80),
      Number(credits) || 3
    );
  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ course });
});

// ================= ASSIGNMENTS =================
app.get('/api/assignments', requireAuth, (req, res) => {
  const items = db
    .prepare('SELECT * FROM assignments WHERE user_id = ? ORDER BY due_date ASC')
    .all(req.user.id);
  res.json({ assignments: items });
});

app.post('/api/assignments', requireAuth, (req, res) => {
  const { course_code, title, description, due_date, status, progress, priority } = req.body || {};
  if (!title || !due_date) {
    return res.status(400).json({ error: 'Title and due date are required.' });
  }
  const cleanStatus = ['todo', 'in_progress', 'review', 'completed'].includes(status) ? status : 'todo';
  const cleanProgress = cleanStatus === 'completed' ? 100 : Math.min(100, Math.max(0, Number(progress) || 0));
  const cleanPriority = ['low', 'medium', 'high'].includes(priority) ? priority : 'medium';

  const info = db
    .prepare(
      `INSERT INTO assignments (user_id, course_code, title, description, due_date, status, progress, priority, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      String(course_code || 'GENERAL').trim().slice(0, 20),
      String(title).trim().slice(0, 160),
      String(description || '').trim().slice(0, 1000),
      String(due_date),
      cleanStatus,
      cleanProgress,
      cleanPriority,
      new Date().toISOString()
    );
  const assignment = db.prepare('SELECT * FROM assignments WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ assignment });
});

app.patch('/api/assignments/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM assignments WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Assignment not found' });

  const { title, description, course_code, due_date, status, progress, priority } = req.body || {};
  const nextStatus = ['todo', 'in_progress', 'review', 'completed'].includes(status) ? status : existing.status;
  let nextProgress = progress !== undefined ? Math.min(100, Math.max(0, Number(progress))) : existing.progress;
  if (status === 'completed' && progress === undefined) nextProgress = 100;
  if (status === 'todo' && progress === undefined && existing.status === 'completed') nextProgress = 0;

  db.prepare(
    `UPDATE assignments
     SET title = ?, description = ?, course_code = ?, due_date = ?, status = ?, progress = ?, priority = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    title !== undefined ? String(title).trim().slice(0, 160) : existing.title,
    description !== undefined ? String(description).trim().slice(0, 1000) : existing.description,
    course_code !== undefined ? String(course_code).trim().slice(0, 20) : existing.course_code,
    due_date !== undefined ? String(due_date) : existing.due_date,
    nextStatus,
    nextProgress,
    ['low', 'medium', 'high'].includes(priority) ? priority : existing.priority,
    id,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
  res.json({ assignment: updated });
});

app.delete('/api/assignments/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM assignments WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Assignment not found' });
  res.json({ ok: true });
});

// ================= EXAMS =================
app.post('/api/exams', requireAuth, (req, res) => {
  const { course_code, title, exam_date, location, syllabus, readiness, topics } = req.body || {};
  if (!title || !exam_date) return res.status(400).json({ error: 'Exam title and date are required' });

  const info = db
    .prepare(
      'INSERT INTO exams (user_id, course_code, title, exam_date, location, syllabus, readiness, topics_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.user.id,
      String(course_code || 'GENERAL').trim().slice(0, 20),
      String(title).trim().slice(0, 160),
      String(exam_date),
      String(location || 'TBA').trim().slice(0, 100),
      String(syllabus || '').trim().slice(0, 1000),
      Math.min(100, Math.max(0, Number(readiness ?? 50))),
      JSON.stringify(Array.isArray(topics) ? topics : [])
    );
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ exam: { ...exam, topics: safeJson(exam.topics_json, []) } });
});

app.patch('/api/exams/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM exams WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Exam not found' });

  const { title, course_code, exam_date, location, syllabus, readiness, topics } = req.body || {};
  db.prepare(
    `UPDATE exams SET title = ?, course_code = ?, exam_date = ?, location = ?, syllabus = ?, readiness = ?, topics_json = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    title !== undefined ? String(title).trim() : existing.title,
    course_code !== undefined ? String(course_code).trim() : existing.course_code,
    exam_date !== undefined ? String(exam_date) : existing.exam_date,
    location !== undefined ? String(location).trim() : existing.location,
    syllabus !== undefined ? String(syllabus).trim() : existing.syllabus,
    readiness !== undefined ? Math.min(100, Math.max(0, Number(readiness))) : existing.readiness,
    topics !== undefined ? JSON.stringify(topics) : existing.topics_json,
    id,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM exams WHERE id = ?').get(id);
  res.json({ exam: { ...updated, topics: safeJson(updated.topics_json, []) } });
});

app.delete('/api/exams/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM exams WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Exam not found' });
  res.json({ ok: true });
});

// ================= SCHEDULE =================
app.post('/api/schedule', requireAuth, (req, res) => {
  const { course_code, course_name, day_of_week, start_time, end_time, location, instructor, color, class_type } =
    req.body || {};
  if (!course_code || !course_name || day_of_week === undefined || !start_time || !end_time) {
    return res.status(400).json({ error: 'Missing required class schedule fields' });
  }
  const info = db
    .prepare(
      `INSERT INTO schedule_classes (user_id, course_code, course_name, day_of_week, start_time, end_time, location, instructor, color, class_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      String(course_code).trim().slice(0, 20),
      String(course_name).trim().slice(0, 120),
      Math.min(6, Math.max(0, Number(day_of_week))),
      String(start_time).slice(0, 10),
      String(end_time).slice(0, 10),
      String(location || 'TBA').trim().slice(0, 100),
      String(instructor || '').trim().slice(0, 80),
      color || '#8B5CF6',
      String(class_type || 'Lecture').slice(0, 30)
    );
  const cls = db.prepare('SELECT * FROM schedule_classes WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ scheduleClass: cls });
});

app.delete('/api/schedule/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM schedule_classes WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Class not found' });
  res.json({ ok: true });
});

// ================= NOTES =================
app.post('/api/notes', requireAuth, (req, res) => {
  const { course_code, title, content, tags, is_pinned } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Note title is required' });
  const now = new Date().toISOString();
  const info = db
    .prepare(
      'INSERT INTO notes (user_id, course_code, title, content, tags_json, is_pinned, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.user.id,
      String(course_code || 'GENERAL').trim().slice(0, 20),
      String(title).trim().slice(0, 160),
      String(content || ''),
      JSON.stringify(Array.isArray(tags) ? tags : []),
      is_pinned ? 1 : 0,
      now
    );
  const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ note: { ...note, tags: safeJson(note.tags_json, []) } });
});

app.patch('/api/notes/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Note not found' });

  const { course_code, title, content, tags, is_pinned } = req.body || {};
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE notes SET course_code = ?, title = ?, content = ?, tags_json = ?, is_pinned = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(
    course_code !== undefined ? String(course_code).trim() : existing.course_code,
    title !== undefined ? String(title).trim() : existing.title,
    content !== undefined ? String(content) : existing.content,
    tags !== undefined ? JSON.stringify(tags) : existing.tags_json,
    is_pinned !== undefined ? (is_pinned ? 1 : 0) : existing.is_pinned,
    now,
    id,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM notes WHERE id = ?').get(id);
  res.json({ note: { ...updated, tags: safeJson(updated.tags_json, []) } });
});

app.delete('/api/notes/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Note not found' });
  res.json({ ok: true });
});

// ================= STUDY LOGS / ANALYTICS =================
app.post('/api/study-logs', requireAuth, (req, res) => {
  const { course_code, date, hours, focus_score, session_type } = req.body || {};
  const cleanHours = Math.min(16, Math.max(0.1, Number(hours) || 0.5));
  const cleanDate = date || new Date().toISOString().slice(0, 10);

  const info = db
    .prepare(
      'INSERT INTO study_logs (user_id, course_code, date, hours, focus_score, session_type) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.user.id,
      String(course_code || 'CS 329').trim().slice(0, 20),
      cleanDate,
      cleanHours,
      Math.min(100, Math.max(1, Number(focus_score || 92))),
      String(session_type || 'Focus Timer').slice(0, 40)
    );
  const log = db.prepare('SELECT * FROM study_logs WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ studyLog: log });
});

// ================= AI ASSISTANT & CONVERSATIONS =================
app.get('/api/ai/conversations', requireAuth, (req, res) => {
  const conversations = db
    .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY pinned DESC, updated_at DESC')
    .all(req.user.id);
  res.json({ conversations });
});

app.post('/api/ai/conversations', requireAuth, (req, res) => {
  const { title, mode } = req.body || {};
  const now = new Date().toISOString();
  const info = db
    .prepare(
      'INSERT INTO ai_conversations (user_id, title, mode, pinned, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)'
    )
    .run(req.user.id, String(title || 'New Study Session').trim().slice(0, 120), mode || 'explainer', now, now);
  const conversation = db.prepare('SELECT * FROM ai_conversations WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ conversation });
});

app.patch('/api/ai/conversations/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Conversation not found' });

  const { title, mode, pinned } = req.body || {};
  db.prepare('UPDATE ai_conversations SET title = ?, mode = ?, pinned = ? WHERE id = ? AND user_id = ?').run(
    title !== undefined ? String(title).trim().slice(0, 120) : existing.title,
    mode !== undefined ? String(mode) : existing.mode,
    pinned !== undefined ? (pinned ? 1 : 0) : existing.pinned,
    id,
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM ai_conversations WHERE id = ?').get(id);
  res.json({ conversation: updated });
});

app.delete('/api/ai/conversations/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM ai_conversations WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Conversation not found' });
  res.json({ ok: true });
});

app.get('/api/ai/conversations/:id/messages', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const conv = db.prepare('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });

  const messages = db
    .prepare('SELECT * FROM ai_messages WHERE conversation_id = ? AND user_id = ? ORDER BY id ASC')
    .all(id, req.user.id);
  res.json({ conversation: conv, messages });
});

app.post('/api/ai/chat', requireAuth, rateLimit(40, 60_000), async (req, res) => {
  const { conversationId, message, mode, contextType, contextId, imageDataUrl } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }

  let safeImageUrl = '';
  if (typeof imageDataUrl === 'string' && imageDataUrl.length > 0) {
    if (
      imageDataUrl.length <= 2_800_000 &&
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(imageDataUrl)
    ) {
      safeImageUrl = imageDataUrl;
    } else {
      return res.status(400).json({ error: 'Invalid or oversized image attachment (max 2MB PNG/JPEG/WEBP).' });
    }
  }

  const cleanMsg = String(message).trim().slice(0, 6000);
  const cleanMode = mode || 'explainer';
  const now = new Date().toISOString();

  let convId = Number(conversationId);
  let conv = convId
    ? db.prepare('SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?').get(convId, req.user.id)
    : null;

  if (!conv) {
    const autoTitle = cleanMsg.length > 46 ? `${cleanMsg.slice(0, 44)}...` : cleanMsg;
    const info = db
      .prepare(
        'INSERT INTO ai_conversations (user_id, title, mode, pinned, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)'
      )
      .run(req.user.id, autoTitle, cleanMode, now, now);
    convId = Number(info.lastInsertRowid);
    conv = db.prepare('SELECT * FROM ai_conversations WHERE id = ?').get(convId);
  } else if (conv.title === 'New Study Session') {
    const autoTitle = cleanMsg.length > 46 ? `${cleanMsg.slice(0, 44)}...` : cleanMsg;
    db.prepare('UPDATE ai_conversations SET title = ?, mode = ?, updated_at = ? WHERE id = ?').run(
      autoTitle,
      cleanMode,
      now,
      convId
    );
  } else {
    db.prepare('UPDATE ai_conversations SET mode = ?, updated_at = ? WHERE id = ?').run(cleanMode, now, convId);
  }

  let extraContext = '';
  let contextLabel = '';
  if (contextType === 'note' && contextId) {
    const note = db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(Number(contextId), req.user.id);
    if (note) {
      contextLabel = `Note · ${note.course_code}: ${note.title}`;
      extraContext = `Study Note (${note.course_code} - ${note.title}):\n${note.content.slice(0, 2500)}`;
    }
  } else if (contextType === 'exam' && contextId) {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ? AND user_id = ?').get(Number(contextId), req.user.id);
    if (exam) {
      contextLabel = `Exam · ${exam.course_code}: ${exam.title}`;
      extraContext = `Exam (${exam.course_code} - ${exam.title}, Date: ${exam.exam_date}):\nSyllabus: ${exam.syllabus}`;
    }
  } else if (contextType === 'assignment' && contextId) {
    const assign = db
      .prepare('SELECT * FROM assignments WHERE id = ? AND user_id = ?')
      .get(Number(contextId), req.user.id);
    if (assign) {
      contextLabel = `Task · ${assign.course_code}: ${assign.title}`;
      extraContext = `Assignment (${assign.course_code} - ${assign.title}, Due: ${assign.due_date}):\n${assign.description}`;
    }
  }

  const userMsgInfo = db
    .prepare(
      'INSERT INTO ai_messages (user_id, conversation_id, role, content, context_label, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(req.user.id, convId, 'user', cleanMsg, contextLabel, now);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  sendEvent({
    type: 'meta',
    conversationId: convId,
    userMessageId: Number(userMsgInfo.lastInsertRowid),
    contextLabel,
  });

  const { fullText, scopeStatus } = await streamAcademicResponse({
    user: req.user,
    conversationId: convId,
    userMessage: cleanMsg,
    mode: cleanMode,
    extraContext,
    imageDataUrl: safeImageUrl || undefined,
    onToken: (token) => {
      sendEvent({ type: 'token', token });
    },
  });

  const replyTime = new Date().toISOString();
  const assistantInfo = db
    .prepare(
      'INSERT INTO ai_messages (user_id, conversation_id, role, content, context_label, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(req.user.id, convId, 'assistant', fullText, contextLabel, replyTime);

  db.prepare('UPDATE ai_conversations SET updated_at = ? WHERE id = ?').run(replyTime, convId);

  sendEvent({
    type: 'done',
    conversationId: convId,
    assistantMessageId: Number(assistantInfo.lastInsertRowid),
    scopeStatus,
  });
  res.end();
});

// ================= ADMIN ROUTES =================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.university, u.major, u.plan, COALESCE(u.role, 'student') AS role,
              u.streak_days, u.created_at,
              (SELECT COUNT(*) FROM assignments a WHERE a.user_id = u.id) AS assignment_count,
              (SELECT COUNT(*) FROM notes n WHERE n.user_id = u.id) AS note_count,
              (SELECT COUNT(*) FROM ai_messages m WHERE m.user_id = u.id) AS ai_message_count
       FROM users u
       ORDER BY u.id ASC`
    )
    .all();

  const stats = {
    totalUsers: users.length,
    proUsers: users.filter((u) => u.plan === 'pro').length,
    campusUsers: users.filter((u) => u.plan === 'campus').length,
    freeUsers: users.filter((u) => u.plan === 'free').length,
    activeSessions: db.prepare('SELECT COUNT(*) AS c FROM sessions').get().c,
    totalConversations: db.prepare('SELECT COUNT(*) AS c FROM ai_conversations').get().c,
    totalMessages: db.prepare('SELECT COUNT(*) AS c FROM ai_messages').get().c,
    totalAssignments: db.prepare('SELECT COUNT(*) AS c FROM assignments').get().c,
    totalNotes: db.prepare('SELECT COUNT(*) AS c FROM notes').get().c,
    totalStudyHours: Number(
      (db.prepare('SELECT COALESCE(SUM(hours), 0) AS s FROM study_logs').get().s || 0).toFixed(1)
    ),
    aiConfigured: Boolean(process.env.OPENROUTER_API_KEY),
    uptimeSeconds: Math.round(process.uptime()),
  };

  res.json({ stats, users });
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, role, plan FROM users WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  const { plan, role } = req.body || {};
  const nextPlan = ['free', 'pro', 'campus'].includes(plan) ? plan : existing.plan;
  const nextRole = ['student', 'admin'].includes(role) ? role : existing.role;

  if (id === req.user.id && nextRole !== 'admin') {
    return res.status(400).json({ error: 'Cannot remove admin role from your own active session.' });
  }

  db.prepare('UPDATE users SET plan = ?, role = ? WHERE id = ?').run(nextPlan, nextRole, id);
  const updated = db
    .prepare(
      "SELECT id, name, email, university, major, plan, COALESCE(role, 'student') AS role, streak_days, created_at FROM users WHERE id = ?"
    )
    .get(id);
  res.json({ user: updated });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete the currently signed-in admin account.' });
  }
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

// Serve built SPA in production or whenever dist exists
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

function safeJson(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

app.listen(PORT, () => {
  console.log(`StudySphere AI server listening on http://localhost:${PORT}`);
});
