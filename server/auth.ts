import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

export type UserRole = 'student' | 'landlord' | 'admin';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  university: string;
  student_id_number: string;
  business_name: string;
  status: 'active' | 'suspended';
  created_at: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionId?: string;
}

const SESSION_COOKIE_NAME = 'campusstay_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'campusstay_dev_hmac_secret_2026';

function signToken(sessionId: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  return `${sessionId}.${sig}`;
}

function verifySignedToken(token: string): string | null {
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const sessionId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  try {
    if (crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return sessionId;
    }
  } catch {
    return null;
  }
  return null;
}

export function createSession(userId: number, res: Response): string {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();

  db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').run(
    sessionId,
    userId,
    expiresAt
  );

  const signed = signToken(sessionId);
  res.cookie(SESSION_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 7,
    path: '/',
  });

  return sessionId;
}

export function clearSession(req: AuthenticatedRequest, res: Response): void {
  if (req.sessionId) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export function attachUser(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string') {
    next();
    return;
  }

  const sessionId = verifySignedToken(rawToken);
  if (!sessionId) {
    next();
    return;
  }

  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.university, u.student_id_number,
              u.business_name, u.status, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .get(sessionId) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) {
    next();
    return;
  }

  if (new Date(row.expires_at).getTime() < Date.now() || row.status !== 'active') {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    next();
    return;
  }

  req.sessionId = sessionId;
  req.user = {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    university: row.university,
    student_id_number: row.student_id_number,
    business_name: row.business_name,
    status: row.status,
    created_at: row.created_at,
  };
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

export function sanitizeText(value: unknown, maxLen = 1000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}
