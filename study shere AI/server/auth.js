import crypto from 'node:crypto';
import { db, getSessionSecret } from './db.js';

const COOKIE_NAME = 'studysphere_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function signToken(rawToken) {
  const secret = getSessionSecret();
  const sig = crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
  return `${rawToken}.${sig}`;
}

function verifySignedToken(cookieValue) {
  if (!cookieValue || typeof cookieValue !== 'string') return null;
  const idx = cookieValue.lastIndexOf('.');
  if (idx <= 0) return null;
  const rawToken = cookieValue.slice(0, idx);
  const sig = cookieValue.slice(idx + 1);
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(rawToken).digest('hex');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return rawToken;
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = decodeURIComponent(part.slice(eq + 1).trim());
    out[k] = v;
  }
  return out;
}

export function createSessionCookie(res, userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt
  );

  const signed = signToken(rawToken);
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(signed)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const cookies = parseCookies(req);
  const raw = verifySignedToken(cookies[COOKIE_NAME]);
  if (raw) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(raw));
  }
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const raw = verifySignedToken(cookies[COOKIE_NAME]);
  if (!raw) return null;
  const tokenHash = hashToken(raw);
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.university, u.major, u.academic_year, u.gpa,
              u.daily_goal_hours, u.plan, COALESCE(u.role, 'student') AS role,
              COALESCE(u.personal_bio, '') AS personal_bio, u.theme, u.streak_days, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  const { expires_at, ...user } = row;
  return user;
}

export function requireAuth(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' });
  }
  req.user = user;
  next();
}
