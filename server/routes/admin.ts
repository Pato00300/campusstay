import { Router } from 'express';
import { requireRole, sanitizeText, type AuthenticatedRequest } from '../auth.ts';
import { db } from '../db.ts';
import { hydratePropertyList } from './properties.ts';

const router = Router();

router.use(requireRole('admin'));

router.get('/stats', (_req, res) => {
  const counts = {
    students: (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get() as { c: number }).c,
    landlords: (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'landlord'").get() as { c: number }).c,
    pendingProperties: (
      db.prepare("SELECT COUNT(*) as c FROM properties WHERE approval_status = 'pending'").get() as { c: number }
    ).c,
    approvedProperties: (
      db.prepare("SELECT COUNT(*) as c FROM properties WHERE approval_status = 'approved'").get() as { c: number }
    ).c,
    rejectedProperties: (
      db.prepare("SELECT COUNT(*) as c FROM properties WHERE approval_status = 'rejected'").get() as { c: number }
    ).c,
    totalAppointments: (db.prepare('SELECT COUNT(*) as c FROM appointments').get() as { c: number }).c,
    openReports: (db.prepare("SELECT COUNT(*) as c FROM reports WHERE status = 'open'").get() as { c: number }).c,
    totalReviews: (db.prepare('SELECT COUNT(*) as c FROM reviews').get() as { c: number }).c,
  };

  res.json({ stats: counts });
});

router.get('/users', (_req, res) => {
  const users = db
    .prepare(
      `SELECT id, full_name, email, role, phone, university, student_id_number, business_name, status, created_at
       FROM users
       ORDER BY created_at DESC, id DESC`
    )
    .all();
  res.json({ users });
});

router.patch('/users/:id/status', (req: AuthenticatedRequest, res) => {
  const userId = Number(req.params.id);
  const status = req.body?.status === 'suspended' ? 'suspended' : 'active';

  if (userId === req.user!.id) {
    res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    return;
  }

  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(userId) as
    | { id: number; role: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, userId);
  if (status === 'suspended') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }
  res.json({ success: true, status });
});

router.get('/properties', (req, res) => {
  const status = sanitizeText(req.query.status, 30);
  let where = '1=1';
  const params: string[] = [];
  if (['pending', 'approved', 'rejected'].includes(status)) {
    where = 'p.approval_status = ?';
    params.push(status);
  }

  const rows = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business, u.email as landlord_email
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE ${where}
       ORDER BY p.updated_at DESC, p.id DESC`
    )
    .all(...params) as never[];

  res.json({ properties: hydratePropertyList(rows) });
});

router.patch('/properties/:id/review', (req, res) => {
  const propertyId = Number(req.params.id);
  const approvalStatus = sanitizeText(req.body?.approval_status, 20);
  const rejectionReason = sanitizeText(req.body?.rejection_reason, 500);
  const isFeatured = req.body?.is_featured;

  const existing = db.prepare('SELECT id FROM properties WHERE id = ?').get(propertyId);
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  if (approvalStatus) {
    if (!['approved', 'rejected', 'pending'].includes(approvalStatus)) {
      res.status(400).json({ error: 'Invalid approval status.' });
      return;
    }
    if (approvalStatus === 'rejected' && rejectionReason.length < 5) {
      res.status(400).json({ error: 'Please provide a clear rejection reason for the landlord.' });
      return;
    }
    db.prepare(
      `UPDATE properties
       SET approval_status = ?, rejection_reason = ?, is_featured = CASE WHEN ? != 'approved' THEN 0 ELSE is_featured END, updated_at = datetime('now')
       WHERE id = ?`
    ).run(approvalStatus, approvalStatus === 'rejected' ? rejectionReason : '', approvalStatus, propertyId);
  }

  if (typeof isFeatured === 'boolean') {
    db.prepare("UPDATE properties SET is_featured = ?, updated_at = datetime('now') WHERE id = ?").run(
      isFeatured ? 1 : 0,
      propertyId
    );
  }

  const updated = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business
       FROM properties p JOIN users u ON u.id = p.landlord_id WHERE p.id = ?`
    )
    .get(propertyId) as never;
  res.json({ property: hydratePropertyList([updated])[0] });
});

router.get('/reviews', (_req, res) => {
  const reviews = db
    .prepare(
      `SELECT r.*, p.title as property_title, u.full_name as student_name, u.email as student_email
       FROM reviews r
       JOIN properties p ON p.id = r.property_id
       JOIN users u ON u.id = r.student_id
       ORDER BY r.created_at DESC`
    )
    .all();
  res.json({ reviews });
});

router.patch('/reviews/:id', (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.moderation_status === 'hidden' ? 'hidden' : 'visible';
  db.prepare('UPDATE reviews SET moderation_status = ? WHERE id = ?').run(status, id);
  res.json({ success: true, moderation_status: status });
});

router.get('/reports', (_req, res) => {
  const reports = db
    .prepare(
      `SELECT rp.*, p.title as property_title, p.address as property_address,
              u.full_name as reporter_name, u.email as reporter_email
       FROM reports rp
       JOIN properties p ON p.id = rp.property_id
       JOIN users u ON u.id = rp.reporter_id
       ORDER BY CASE WHEN rp.status = 'open' THEN 0 ELSE 1 END, rp.created_at DESC`
    )
    .all();
  res.json({ reports });
});

router.patch('/reports/:id', (req, res) => {
  const id = Number(req.params.id);
  const status = ['open', 'resolved', 'dismissed'].includes(req.body?.status)
    ? req.body.status
    : 'resolved';
  const adminNotes = sanitizeText(req.body?.admin_notes, 500);
  db.prepare('UPDATE reports SET status = ?, admin_notes = ? WHERE id = ?').run(
    status,
    adminNotes,
    id
  );
  res.json({ success: true });
});

router.get('/contacts', (_req, res) => {
  const contacts = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 50').all();
  res.json({ contacts });
});

export default router;
