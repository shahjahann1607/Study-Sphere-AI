import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';

const DB_PATH = path.resolve(process.cwd(), 'studysphere.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      university TEXT DEFAULT 'Stanford University',
      major TEXT DEFAULT 'Computer Science & AI',
      academic_year TEXT DEFAULT 'Junior (Year 3)',
      gpa REAL DEFAULT 3.87,
      daily_goal_hours REAL DEFAULT 4.5,
      plan TEXT DEFAULT 'pro',
      role TEXT DEFAULT 'student',
      personal_bio TEXT DEFAULT '',
      theme TEXT DEFAULT 'dark',
      streak_days INTEGER DEFAULT 14,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      instructor TEXT DEFAULT '',
      credits INTEGER DEFAULT 3,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_code TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'todo',
      progress INTEGER NOT NULL DEFAULT 0,
      priority TEXT NOT NULL DEFAULT 'medium',
      created_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_code TEXT NOT NULL,
      title TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      location TEXT DEFAULT '',
      syllabus TEXT DEFAULT '',
      readiness INTEGER NOT NULL DEFAULT 60,
      topics_json TEXT DEFAULT '[]',
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS schedule_classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_code TEXT NOT NULL,
      course_name TEXT NOT NULL,
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT DEFAULT '',
      instructor TEXT DEFAULT '',
      color TEXT NOT NULL DEFAULT '#8B5CF6',
      class_type TEXT DEFAULT 'Lecture',
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_code TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      tags_json TEXT DEFAULT '[]',
      is_pinned INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS study_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_code TEXT NOT NULL,
      date TEXT NOT NULL,
      hours REAL NOT NULL,
      focus_score INTEGER DEFAULT 90,
      session_type TEXT DEFAULT 'Deep Work',
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      mode TEXT DEFAULT 'explainer',
      pinned INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      conversation_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      context_label TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for existing databases missing role or personal_bio columns
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'student';");
  }
  if (!userCols.some((c) => c.name === 'personal_bio')) {
    db.exec("ALTER TABLE users ADD COLUMN personal_bio TEXT DEFAULT '';");
  }
}

export function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const row = db.prepare("SELECT value FROM app_config WHERE key = 'session_secret'").get();
  if (row) return row.value;
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare("INSERT INTO app_config (key, value) VALUES ('session_secret', ?)").run(generated);
  return generated;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function isoOffsetDays(days, hour = 14, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateOffsetDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function seedUserWorkspace(userId, isDemo = false) {
  const existingCourses = db.prepare('SELECT COUNT(*) as c FROM courses WHERE user_id = ?').get(userId);
  if (existingCourses.c > 0) return;

  const insertCourse = db.prepare(
    'INSERT INTO courses (user_id, code, name, color, instructor, credits) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const courses = [
    ['CS 329', 'Machine Learning & Neural Systems', '#8B5CF6', 'Prof. Elena Vance', 4],
    ['MATH 241', 'Linear Algebra & Optimization', '#38BDF8', 'Dr. Marcus Chen', 4],
    ['CS 210', 'Algorithms & Graph Theory', '#A855F7', 'Prof. Alan Brooks', 4],
    ['COGS 140', 'Cognitive Neuroscience', '#22D3EE', 'Dr. Priya Nair', 3],
  ];
  for (const c of courses) insertCourse.run(userId, ...c);

  const nowIso = new Date().toISOString();
  const insertAssign = db.prepare(
    'INSERT INTO assignments (user_id, course_code, title, description, due_date, status, progress, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const assignments = [
    ['CS 329', 'Transformer Attention Implementation', 'Implement multi-head self-attention with causal masking in PyTorch and benchmark perplexity.', isoOffsetDays(1, 23, 59), 'in_progress', 72, 'high'],
    ['MATH 241', 'Eigenvalue Decomposition Problem Set 5', 'Proofs on spectral theorem, SVD compression, and gradient descent convergence bounds.', isoOffsetDays(3, 17, 0), 'in_progress', 45, 'high'],
    ['CS 210', 'Dijkstra & A* Pathfinding Visualizer', 'Benchmark binary heap vs Fibonacci heap priority queues on dense road networks.', isoOffsetDays(5, 23, 59), 'todo', 15, 'medium'],
    ['COGS 140', 'Memory Consolidation Literature Synthesis', 'Critique 4 fMRI studies on hippocampal replay during slow-wave sleep.', isoOffsetDays(6, 18, 0), 'review', 90, 'medium'],
    ['CS 329', 'Backpropagation Gradient Check Lab', 'Verify numerical vs analytical gradients across residual skip connections.', isoOffsetDays(-2, 23, 59), 'completed', 100, 'low'],
    ['MATH 241', 'Vector Spaces & Projections Quiz Prep', 'Complete practice set on Gram-Schmidt orthogonalization.', isoOffsetDays(-1, 17, 0), 'completed', 100, 'medium'],
  ];
  for (const a of assignments) insertAssign.run(userId, ...a, nowIso);

  const insertExam = db.prepare(
    'INSERT INTO exams (user_id, course_code, title, exam_date, location, syllabus, readiness, topics_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const exams = [
    [
      'CS 329',
      'Deep Learning Midterm Exam',
      isoOffsetDays(3, 10, 30),
      'Gates Hall 104',
      'Backpropagation, CNNs, LayerNorm, Attention Mechanisms, AdamW Optimization, Regularization',
      78,
      JSON.stringify([
        { label: 'Backprop & Chain Rule Matrix Calculus', done: true },
        { label: 'BatchNorm vs LayerNorm Dynamics', done: true },
        { label: 'Scaled Dot-Product Attention Proofs', done: true },
        { label: 'Vanishing Gradients & Residual Nets', done: false },
      ]),
    ],
    [
      'MATH 241',
      'Linear Algebra & SVD Assessment',
      isoOffsetDays(8, 14, 0),
      'Building 380 · Room 380C',
      'Orthogonality, Spectral Theorem, Singular Value Decomposition, Quadratic Forms',
      64,
      JSON.stringify([
        { label: 'Orthonormal Bases & Projections', done: true },
        { label: 'Symmetric Matrices & Spectral Theorem', done: false },
        { label: 'Low-Rank SVD Approximation', done: false },
      ]),
    ],
    [
      'CS 210',
      'Graph Algorithms Practical Quiz',
      isoOffsetDays(13, 9, 0),
      'Huang Engineering Center B12',
      'BFS/DFS, Topological Sort, Shortest Paths, Bellman-Ford, Minimum Spanning Trees',
      55,
      JSON.stringify([
        { label: 'SCC & Topological Ordering', done: true },
        { label: 'Bellman-Ford Negative Cycles', done: false },
        { label: 'Kruskal & Union-Find Complexity', done: false },
      ]),
    ],
  ];
  for (const e of exams) insertExam.run(userId, ...e);

  const insertSched = db.prepare(
    'INSERT INTO schedule_classes (user_id, course_code, course_name, day_of_week, start_time, end_time, location, instructor, color, class_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const todayDow = new Date().getDay(); // 0=Sun..6=Sat
  const scheduleRows = [
    [1, 'CS 329', 'Machine Learning & Neural Systems', '09:30', '10:50', 'Gates Hall 104', 'Prof. Elena Vance', '#8B5CF6', 'Lecture'],
    [1, 'MATH 241', 'Linear Algebra & Optimization', '13:00', '14:20', 'Math Corner 380C', 'Dr. Marcus Chen', '#38BDF8', 'Lecture'],
    [1, 'CS 210', 'Algorithms & Graph Theory', '15:30', '16:45', 'Huang Center B12', 'Prof. Alan Brooks', '#A855F7', 'Lab'],
    [2, 'COGS 140', 'Cognitive Neuroscience', '10:00', '11:30', 'Jordan Hall 040', 'Dr. Priya Nair', '#22D3EE', 'Seminar'],
    [2, 'CS 329', 'ML Systems Recitation', '14:00', '15:15', 'Gates Hall 219', 'TA Arjun Patel', '#8B5CF6', 'Workshop'],
    [3, 'CS 329', 'Machine Learning & Neural Systems', '09:30', '10:50', 'Gates Hall 104', 'Prof. Elena Vance', '#8B5CF6', 'Lecture'],
    [3, 'MATH 241', 'Linear Algebra & Optimization', '13:00', '14:20', 'Math Corner 380C', 'Dr. Marcus Chen', '#38BDF8', 'Lecture'],
    [3, 'COGS 140', 'Neuroscience Lab Review', '16:00', '17:15', 'Jordan Hall 112', 'Dr. Priya Nair', '#22D3EE', 'Lab'],
    [4, 'CS 210', 'Algorithms & Graph Theory', '10:30', '12:00', 'Huang Center B12', 'Prof. Alan Brooks', '#A855F7', 'Lecture'],
    [4, 'MATH 241', 'Optimization Office Hours', '14:30', '15:30', 'Math Lounge 381', 'Dr. Marcus Chen', '#38BDF8', 'Tutorial'],
    [5, 'CS 329', 'AI Research Colloquium', '11:00', '12:30', 'NVIDIA Auditorium', 'Guest Speakers', '#8B5CF6', 'Seminar'],
    [5, 'CS 210', 'Competitive Graph Practice', '14:00', '15:30', 'Huang Center B10', 'Prof. Alan Brooks', '#A855F7', 'Lab'],
  ];
  for (const [dow, code, cname, st, et, loc, inst, col, ctype] of scheduleRows) {
    insertSched.run(userId, code, cname, dow, st, et, loc, inst, col, ctype);
  }
  // Ensure weekend viewers also see classes scheduled for today on "Today's Class Schedule"
  if (todayDow === 0 || todayDow === 6) {
    insertSched.run(userId, 'CS 329', 'Deep Learning Study Group', todayDow, '10:30', '12:00', 'Green Library · Pod 4B', 'StudySphere Cohort', '#8B5CF6', 'Study Group');
    insertSched.run(userId, 'MATH 241', 'SVD & Eigenvalue Prep Session', todayDow, '14:00', '15:30', 'Virtual Zoom Room', 'Dr. Marcus Chen (TA)', '#38BDF8', 'Review');
    insertSched.run(userId, 'CS 210', 'Graph Algorithms Practice Lab', todayDow, '16:30', '18:00', 'Engineering Quad 202', 'Self-Paced Sprint', '#A855F7', 'Workshop');
  }

  const insertNote = db.prepare(
    'INSERT INTO notes (user_id, course_code, title, content, tags_json, is_pinned, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const notes = [
    [
      'CS 329',
      'Scaled Dot-Product Attention & LayerNorm',
      `# Scaled Dot-Product Attention\n\nThe core attention mechanism computes weighted representations using Queries ($Q$), Keys ($K$), and Values ($V$):\n\n- Divide dot products by $\\sqrt{d_k}$ so softmax gradients do not saturate in high dimensions.\n- Apply causal mask ($-\\infty$ upper triangle) before softmax for autoregressive decoding.\n\n\`\`\`python\ndef scaled_dot_product_attention(q, k, v, mask=None):\n    d_k = q.size(-1)\n    scores = (q @ k.transpose(-2, -1)) / math.sqrt(d_k)\n    if mask is not None:\n        scores = scores.masked_fill(mask == 0, float('-inf'))\n    attn = torch.softmax(scores, dim=-1)\n    return attn @ v, attn\n\`\`\`\n\n### Exam Tip\nAlways remember **Pre-LN** stabilizes deep transformer training compared to Post-LN by keeping the residual highway clean.`,
      JSON.stringify(['Transformers', 'Midterm', 'PyTorch']),
      1,
      isoOffsetDays(0, 8, 15),
    ],
    [
      'MATH 241',
      'Singular Value Decomposition (SVD) Intuition',
      `# SVD Geometric Meaning\n\nAny real or complex matrix $A \\in \\mathbb{R}^{m \\times n}$ factors into:\n\n1. **$V^T$**: Rotate input space into orthogonal right singular directions.\n2. **$\\Sigma$**: Scale along axes by singular values $\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge 0$.\n3. **$U$**: Rotate into orthogonal left singular directions in output space.\n\n> Truncating to the top $k$ singular values yields the optimal Frobenius-norm rank-$k$ approximation (Eckart–Young Theorem).`,
      JSON.stringify(['SVD', 'Linear Algebra', 'Proofs']),
      1,
      isoOffsetDays(-1, 19, 40),
    ],
    [
      'CS 210',
      'Dijkstra vs Bellman-Ford Tradeoffs',
      `# Shortest Path Algorithms\n\n- **Dijkstra** ($O((V + E)\\log V)$ with binary heap): requires **non-negative** edge weights.\n- **Bellman-Ford** ($O(VE)$): handles negative edges and detects negative-weight cycles on the $V$-th relaxation pass.\n- **A* Search**: adds admissible heuristic $h(n) \\le d(n, \\text{goal})$ to focus exploration toward the target.`,
      JSON.stringify(['Graphs', 'Complexity']),
      0,
      isoOffsetDays(-2, 16, 10),
    ],
    [
      'COGS 140',
      'Hippocampal Replay & Sleep Consolidation',
      `# Memory Systems Consolidation\n\nDuring **NREM slow-wave sleep**, sharp-wave ripples in the hippocampus coordinate with thalamocortical spindles to transfer fragile episodic traces into distributed neocortical networks.`,
      JSON.stringify(['Neuroscience', 'Sleep']),
      0,
      isoOffsetDays(-3, 11, 20),
    ],
  ];
  for (const n of notes) insertNote.run(userId, ...n);

  const insertLog = db.prepare(
    'INSERT INTO study_logs (user_id, course_code, date, hours, focus_score, session_type) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const weeklyPattern = [
    [-6, 'CS 329', 3.4, 91, 'Deep Work'],
    [-5, 'MATH 241', 4.1, 88, 'Problem Set'],
    [-4, 'CS 210', 2.8, 84, 'Coding Lab'],
    [-3, 'CS 329', 4.8, 94, 'Exam Prep'],
    [-2, 'COGS 140', 3.1, 89, 'Reading'],
    [-1, 'MATH 241', 5.2, 95, 'Deep Work'],
    [0, 'CS 329', 2.6, 93, 'AI Study Sprint'],
  ];
  for (const [offset, code, hrs, score, stype] of weeklyPattern) {
    insertLog.run(userId, code, dateOffsetDays(offset), hrs, score, stype);
  }

  // Seed a rich initial AI conversation so History & Preview look authentic immediately
  const convRes = db.prepare(
    'INSERT INTO ai_conversations (user_id, title, mode, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    userId,
    'Transformer Attention & Causal Masking',
    'explainer',
    1,
    isoOffsetDays(-1, 15, 0),
    isoOffsetDays(0, 8, 30)
  );
  const convId = Number(convRes.lastInsertRowid);
  const insertMsg = db.prepare(
    'INSERT INTO ai_messages (user_id, conversation_id, role, content, context_label, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertMsg.run(
    userId,
    convId,
    'user',
    'Can you explain why we divide by sqrt(d_k) in scaled dot-product attention and show a clean PyTorch implementation?',
    'CS 329 · Midterm Prep',
    isoOffsetDays(-1, 15, 0)
  );
  insertMsg.run(
    userId,
    convId,
    'assistant',
    `Great question for your **CS 329 Midterm**! Here is the core intuition:\n\n### Why scale by $\\frac{1}{\\sqrt{d_k}}$?\nWhen $q$ and $k$ have independent components with mean $0$ and variance $1$, their dot product $q \\cdot k = \\sum_{i=1}^{d_k} q_i k_i$ has variance **$d_k$**.\n\n- For large $d_k$ (e.g., $64$ or $128$), dot products grow large in magnitude.\n- Large inputs push \`softmax\` into regions with **vanishingly small gradients**.\n- Dividing by $\\sqrt{d_k}$ restores unit variance ($\\text{Var} = 1$), keeping softmax gradients healthy.\n\n\`\`\`python\nimport math\nimport torch\nimport torch.nn.functional as F\n\ndef scaled_dot_product_attention(q, k, v, causal_mask=True):\n    d_k = q.size(-1)\n    scores = torch.matmul(q, k.transpose(-2, -1)) / math.sqrt(d_k)\n    if causal_mask:\n        seq_len = q.size(-2)\n        mask = torch.triu(torch.ones(seq_len, seq_len, device=q.device), diagonal=1).bool()\n        scores = scores.masked_fill(mask, float("-inf"))\n    weights = F.softmax(scores, dim=-1)\n    return torch.matmul(weights, v), weights\n\`\`\`\n\nWant me to generate **3 exam-style practice questions** on attention complexity next?`,
    'CS 329 · Midterm Prep',
    isoOffsetDays(-1, 15, 1)
  );

  if (isDemo) {
    const conv2 = db.prepare(
      'INSERT INTO ai_conversations (user_id, title, mode, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      userId,
      'SVD & Eckart-Young Proof Outline',
      'tutor',
      0,
      isoOffsetDays(-2, 18, 0),
      isoOffsetDays(-2, 18, 10)
    );
    insertMsg.run(
      userId,
      Number(conv2.lastInsertRowid),
      'user',
      'Help me structure my intuition for low-rank SVD approximation for MATH 241.',
      'MATH 241',
      isoOffsetDays(-2, 18, 0)
    );
    insertMsg.run(
      userId,
      Number(conv2.lastInsertRowid),
      'assistant',
      `Think of SVD as decomposing a matrix $A$ into a sum of **rank-1 outer products** ordered by energy:\n\n1. $A = \\sum_{i=1}^{r} \\sigma_i u_i v_i^T$ where $\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge \\sigma_r > 0$.\n2. Keeping only the first $k$ terms gives $A_k$, whose approximation error in Frobenius norm is $\\|A - A_k\\|_F = \\sqrt{\\sum_{i=k+1}^r \\sigma_i^2}$.\n3. By **Eckart–Young–Mirsky**, no other rank-$k$ matrix can achieve smaller Frobenius or spectral error.`,
      'MATH 241',
      isoOffsetDays(-2, 18, 1)
    );
  }
}

export function ensureDemoAccount() {
  const demoEmail = 'maya.lin@studysphere.ai';
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(demoEmail);
  if (!user) {
    const res = db.prepare(`
      INSERT INTO users (name, email, password_hash, university, major, academic_year, gpa, daily_goal_hours, plan, role, personal_bio, theme, streak_days, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Maya Lin',
      demoEmail,
      hashPassword('DemoScholar2026!'),
      'Stanford University',
      'Computer Science & Cognitive AI',
      'Junior · Class of 2027',
      3.87,
      4.5,
      'pro',
      'student',
      'Focused on Deep Learning systems, Transformer architectures, and cognitive neuroscience. Research assistant in the NeuroAI Lab, targeting a 3.9+ GPA this semester and preparing for summer ML research internships. Prefers visual intuition first, followed by mathematical derivations and PyTorch code.',
      'dark',
      14,
      new Date().toISOString()
    );
    const userId = Number(res.lastInsertRowid);
    seedUserWorkspace(userId, true);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  } else if (!user.personal_bio) {
    db.prepare('UPDATE users SET personal_bio = ? WHERE id = ?').run(
      'Focused on Deep Learning systems, Transformer architectures, and cognitive neuroscience. Research assistant in the NeuroAI Lab, targeting a 3.9+ GPA this semester and preparing for summer ML research internships. Prefers visual intuition first, followed by mathematical derivations and PyTorch code.',
      user.id
    );
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  }
  return user;
}

export function ensureAdminAccount() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@studysphere.ai';
  const adminPass = process.env.ADMIN_PASSWORD || 'AdminSphere2026!';
  let admin = db.prepare('SELECT * FROM users WHERE email = ?').get(adminEmail);
  if (!admin) {
    const res = db.prepare(`
      INSERT INTO users (name, email, password_hash, university, major, academic_year, gpa, daily_goal_hours, plan, role, theme, streak_days, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'StudySphere Admin',
      adminEmail,
      hashPassword(adminPass),
      'StudySphere HQ',
      'Platform Administration',
      'Staff · SaaS Ops',
      4.0,
      4.0,
      'campus',
      'admin',
      'dark',
      30,
      new Date().toISOString()
    );
    const adminId = Number(res.lastInsertRowid);
    seedUserWorkspace(adminId, false);
    admin = db.prepare('SELECT * FROM users WHERE id = ?').get(adminId);
  } else if (admin.role !== 'admin') {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(admin.id);
    admin = db.prepare('SELECT * FROM users WHERE id = ?').get(admin.id);
  }
  return admin;
}
