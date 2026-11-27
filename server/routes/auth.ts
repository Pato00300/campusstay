import bcrypt from 'bcryptjs';
import { Router } from 'express';
import {
  clearSession,
  createSession,
  requireAuth,
  sanitizeText,
  type AuthenticatedRequest,
} from '../auth.ts';
import { db } from '../db.ts';

const router = Router();

router.post('/register', (req, res) => {
  const fullName = sanitizeText(req.body?.fullName, 120);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = req.body?.role === 'landlord' ? 'landlord' : 'student';
  const phone = sanitizeText(req.body?.phone, 40);
  const university = sanitizeText(req.body?.university, 150);
  const studentIdNumber = sanitizeText(req.body?.studentIdNumber, 60);
  const businessName = sanitizeText(req.body?.businessName, 150);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, role, phone, university, student_id_number, business_name, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`
    )
    .run(fullName, email, passwordHash, role, phone, university, studentIdNumber, businessName);

  const userId = result.lastInsertRowid as number;
  createSession(userId, res);

  const user = db
    .prepare(
      'SELECT id, full_name, email, role, phone, university, student_id_number, business_name, status, created_at FROM users WHERE id = ?'
    )
    .get(userId);

  res.status(201).json({ user });
});

router.post('/login', (req, res) => {
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        role: 'student' | 'landlord' | 'admin';
        phone: string;
        university: string;
        student_id_number: string;
        business_name: string;
        status: 'active' | 'suspended';
        created_at: string;
      }
    | undefined;

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (row.status !== 'active') {
    res.status(403).json({ error: 'This account has been suspended. Please contact CampusStay support.' });
    return;
  }

  createSession(row.id, res);
  const { password_hash: _ignored, ...safeUser } = row;
  res.json({ user: safeUser });
});

router.post('/logout', (req: AuthenticatedRequest, res) => {
  clearSession(req, res);
  res.json({ success: true });
});

router.get('/me', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user ?? null });
});

router.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const fullName = sanitizeText(req.body?.full_name, 120);
  const phone = sanitizeText(req.body?.phone, 40);
  const university = sanitizeText(req.body?.university, 150);
  const studentIdNumber = sanitizeText(req.body?.student_id_number, 60);
  const businessName = sanitizeText(req.body?.business_name, 150);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET full_name = ?, phone = ?, university = ?, student_id_number = ?, business_name = ?
     WHERE id = ?`
  ).run(fullName, phone, university, studentIdNumber, businessName, userId);

  const updated = db
    .prepare(
      'SELECT id, full_name, email, role, phone, university, student_id_number, business_name, status, created_at FROM users WHERE id = ?'
    )
    .get(userId);

  res.json({ user: updated });
});

router.put('/password', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as
    | { password_hash: string }
    | undefined;
  if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  const nextHash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, userId);
  res.json({ success: true });
});

export default router;
