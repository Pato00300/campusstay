import { Router } from 'express';
import {
  requireAuth,
  requireRole,
  sanitizeText,
  type AuthenticatedRequest,
} from '../auth.ts';
import { db } from '../db.ts';
import { hydratePropertyList } from './properties.ts';

const router = Router();

// --- SAVED PROPERTIES (STUDENT) ---
router.get('/student/saved', requireRole('student'), (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business
       FROM saved_properties sp
       JOIN properties p ON p.id = sp.property_id
       JOIN users u ON u.id = p.landlord_id
       WHERE sp.student_id = ? AND p.approval_status = 'approved'
       ORDER BY sp.created_at DESC`
    )
    .all(req.user!.id) as never[];

  res.json({ properties: hydratePropertyList(rows, req.user!.id) });
});

router.post('/student/saved/:propertyId', requireRole('student'), (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.propertyId);
  const prop = db
    .prepare("SELECT id FROM properties WHERE id = ? AND approval_status = 'approved'")
    .get(propertyId);
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(
    req.user!.id,
    propertyId
  );
  res.json({ saved: true });
});

router.delete('/student/saved/:propertyId', requireRole('student'), (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.propertyId);
  db.prepare('DELETE FROM saved_properties WHERE student_id = ? AND property_id = ?').run(
    req.user!.id,
    propertyId
  );
  res.json({ saved: false });
});

// --- INQUIRIES & MESSAGING ---
router.get('/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const role = req.user!.role;

  let where = '1=0';
  if (role === 'student') where = 'm.student_id = ?';
  else if (role === 'landlord') where = 'm.landlord_id = ?';
  else if (role === 'admin') where = '1=1';

  const params = role === 'admin' ? [] : [userId];

  const messages = db
    .prepare(
      `SELECT m.*,
              p.title as property_title, p.address as property_address,
              s.full_name as sender_name, s.role as sender_role,
              st.full_name as student_name, st.email as student_email, st.university as student_university,
              ll.full_name as landlord_name, ll.business_name as landlord_business
       FROM messages m
       JOIN properties p ON p.id = m.property_id
       JOIN users s ON s.id = m.sender_id
       JOIN users st ON st.id = m.student_id
       JOIN users ll ON ll.id = m.landlord_id
       WHERE ${where}
       ORDER BY m.created_at ASC, m.id ASC`
    )
    .all(...params);

  res.json({ messages });
});

router.post('/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const propertyId = Number(req.body?.property_id);
  const subject = sanitizeText(req.body?.subject, 180);
  const body = sanitizeText(req.body?.body, 2000);
  const targetStudentId = Number(req.body?.student_id);

  if (!Number.isInteger(propertyId) || propertyId <= 0) {
    res.status(400).json({ error: 'Valid property ID is required.' });
    return;
  }
  if (!body || body.length < 3) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const prop = db
    .prepare('SELECT id, landlord_id, title, approval_status FROM properties WHERE id = ?')
    .get(propertyId) as
    | { id: number; landlord_id: number; title: string; approval_status: string }
    | undefined;

  if (!prop) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  let studentId: number;
  let landlordId = prop.landlord_id;
  let receiverId: number;

  if (user.role === 'student') {
    if (prop.approval_status !== 'approved') {
      res.status(400).json({ error: 'You can only inquire about approved properties.' });
      return;
    }
    studentId = user.id;
    receiverId = landlordId;
  } else if (user.role === 'landlord') {
    if (prop.landlord_id !== user.id) {
      res.status(403).json({ error: 'You can only reply to inquiries on your own properties.' });
      return;
    }
    if (!Number.isInteger(targetStudentId) || targetStudentId <= 0) {
      res.status(400).json({ error: 'Target student ID is required.' });
      return;
    }
    studentId = targetStudentId;
    receiverId = targetStudentId;
  } else {
    res.status(403).json({ error: 'Administrators cannot send tenant inquiries.' });
    return;
  }

  const finalSubject = subject || `Inquiry regarding ${prop.title}`;
  const insert = db
    .prepare(
      `INSERT INTO messages (property_id, sender_id, receiver_id, student_id, landlord_id, subject, body, is_read)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(propertyId, user.id, receiverId, studentId, landlordId, finalSubject, body);

  const created = db
    .prepare(
      `SELECT m.*, p.title as property_title, p.address as property_address,
              s.full_name as sender_name, s.role as sender_role,
              st.full_name as student_name, st.email as student_email, st.university as student_university,
              ll.full_name as landlord_name, ll.business_name as landlord_business
       FROM messages m
       JOIN properties p ON p.id = m.property_id
       JOIN users s ON s.id = m.sender_id
       JOIN users st ON st.id = m.student_id
       JOIN users ll ON ll.id = m.landlord_id
       WHERE m.id = ?`
    )
    .get(insert.lastInsertRowid);

  res.status(201).json({ message: created });
});

router.patch('/messages/thread/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.body?.property_id);
  const studentId = Number(req.body?.student_id);
  if (!Number.isInteger(propertyId) || !Number.isInteger(studentId)) {
    res.status(400).json({ error: 'Invalid thread identifiers.' });
    return;
  }
  db.prepare(
    'UPDATE messages SET is_read = 1 WHERE property_id = ? AND student_id = ? AND receiver_id = ?'
  ).run(propertyId, studentId, req.user!.id);
  res.json({ success: true });
});

// --- OCULAR VISIT APPOINTMENTS ---
router.get('/appointments', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  let where = '1=0';
  if (user.role === 'student') where = 'a.student_id = ?';
  else if (user.role === 'landlord') where = 'a.landlord_id = ?';
  else if (user.role === 'admin') where = '1=1';

  const params = user.role === 'admin' ? [] : [user.id];

  const appointments = db
    .prepare(
      `SELECT a.*,
              p.title as property_title, p.address as property_address, p.monthly_price,
              st.full_name as student_name, st.email as student_email, st.phone as student_phone, st.university as student_university,
              ll.full_name as landlord_name, ll.business_name as landlord_business, ll.phone as landlord_phone
       FROM appointments a
       JOIN properties p ON p.id = a.property_id
       JOIN users st ON st.id = a.student_id
       JOIN users ll ON ll.id = a.landlord_id
       WHERE ${where}
       ORDER BY a.visit_date DESC, a.created_at DESC`
    )
    .all(...params);

  res.json({ appointments });
});

router.post('/appointments', requireRole('student'), (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.body?.property_id);
  const visitDate = sanitizeText(req.body?.visit_date, 20);
  const visitTime = sanitizeText(req.body?.visit_time, 30);
  const notes = sanitizeText(req.body?.notes, 500);

  if (!Number.isInteger(propertyId) || !visitDate || !visitTime) {
    res.status(400).json({ error: 'Property, preferred visit date, and time slot are required.' });
    return;
  }

  const prop = db
    .prepare("SELECT id, landlord_id FROM properties WHERE id = ? AND approval_status = 'approved'")
    .get(propertyId) as { id: number; landlord_id: number } | undefined;

  if (!prop) {
    res.status(404).json({ error: 'Property not found or unavailable.' });
    return;
  }

  const insert = db
    .prepare(
      `INSERT INTO appointments (property_id, student_id, landlord_id, visit_date, visit_time, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(propertyId, req.user!.id, prop.landlord_id, visitDate, visitTime, notes);

  const created = db
    .prepare(
      `SELECT a.*, p.title as property_title, p.address as property_address,
              ll.full_name as landlord_name, ll.business_name as landlord_business
       FROM appointments a
       JOIN properties p ON p.id = a.property_id
       JOIN users ll ON ll.id = a.landlord_id
       WHERE a.id = ?`
    )
    .get(insert.lastInsertRowid);

  res.status(201).json({ appointment: created });
});

router.patch('/appointments/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const nextStatus = sanitizeText(req.body?.status, 30);
  const landlordResponse = sanitizeText(req.body?.landlord_response, 400);

  const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as
    | { id: number; student_id: number; landlord_id: number; status: string }
    | undefined;

  if (!appt) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }

  if (req.user!.role === 'student') {
    if (appt.student_id !== req.user!.id || nextStatus !== 'cancelled') {
      res.status(403).json({ error: 'Students can only cancel their own appointments.' });
      return;
    }
    db.prepare(
      "UPDATE appointments SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?"
    ).run(id);
  } else if (req.user!.role === 'landlord') {
    if (appt.landlord_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only manage appointments for your own properties.' });
      return;
    }
    if (!['accepted', 'rejected', 'completed'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid appointment status transition.' });
      return;
    }
    db.prepare(
      "UPDATE appointments SET status = ?, landlord_response = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextStatus, landlordResponse, id);
  } else {
    res.status(403).json({ error: 'Unauthorized action.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
  res.json({ appointment: updated });
});

// --- REVIEWS & RATINGS ---
router.get('/student/reviews', requireRole('student'), (req: AuthenticatedRequest, res) => {
  const reviews = db
    .prepare(
      `SELECT r.*, p.title as property_title, p.address as property_address
       FROM reviews r
       JOIN properties p ON p.id = r.property_id
       WHERE r.student_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(req.user!.id);
  res.json({ reviews });
});

router.post('/properties/:id/reviews', requireRole('student'), (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.id);
  const rating = Number(req.body?.rating);
  const comment = sanitizeText(req.body?.comment, 1200);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    return;
  }
  if (comment.length < 10) {
    res.status(400).json({ error: 'Please write at least 10 characters in your review.' });
    return;
  }

  const prop = db
    .prepare("SELECT id FROM properties WHERE id = ? AND approval_status = 'approved'")
    .get(propertyId);
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  const existingReview = db
    .prepare('SELECT id FROM reviews WHERE property_id = ? AND student_id = ?')
    .get(propertyId, req.user!.id);
  if (existingReview) {
    res.status(409).json({ error: 'You have already submitted a review for this property.' });
    return;
  }

  // Verified tenant badge if student completed or had an accepted visit
  const visit = db
    .prepare(
      "SELECT id FROM appointments WHERE property_id = ? AND student_id = ? AND status IN ('completed', 'accepted') LIMIT 1"
    )
    .get(propertyId, req.user!.id);
  const verifiedTenant = visit ? 1 : 0;

  const insert = db
    .prepare(
      `INSERT INTO reviews (property_id, student_id, rating, comment, verified_tenant, moderation_status)
       VALUES (?, ?, ?, ?, ?, 'visible')`
    )
    .run(propertyId, req.user!.id, rating, comment, verifiedTenant);

  const created = db
    .prepare(
      `SELECT r.*, u.full_name as student_name, u.university as student_university
       FROM reviews r
       JOIN users u ON u.id = r.student_id
       WHERE r.id = ?`
    )
    .get(insert.lastInsertRowid);

  res.status(201).json({ review: created });
});

router.delete('/reviews/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const rev = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id) as
    | { id: number; student_id: number }
    | undefined;
  if (!rev) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && rev.student_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own reviews.' });
    return;
  }
  db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  res.json({ success: true });
});

// --- REPORTS & CONTACT FORM ---
router.post('/properties/:id/report', requireAuth, (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.id);
  const reason = sanitizeText(req.body?.reason, 180);
  const details = sanitizeText(req.body?.details, 1000);

  if (!reason) {
    res.status(400).json({ error: 'Please select or enter a reason for reporting.' });
    return;
  }

  const prop = db.prepare('SELECT id FROM properties WHERE id = ?').get(propertyId);
  if (!prop) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  db.prepare(
    "INSERT INTO reports (property_id, reporter_id, reason, details, status) VALUES (?, ?, ?, ?, 'open')"
  ).run(propertyId, req.user!.id, reason, details);

  res.status(201).json({ success: true });
});

router.post('/contact', (req, res) => {
  const fullName = sanitizeText(req.body?.fullName, 120);
  const email = sanitizeText(req.body?.email, 160);
  const subject = sanitizeText(req.body?.subject, 180);
  const message = sanitizeText(req.body?.message, 2000);

  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || message.length < 10) {
    res.status(400).json({ error: 'Please complete all fields with a valid email and message.' });
    return;
  }

  db.prepare(
    'INSERT INTO contact_messages (full_name, email, subject, message) VALUES (?, ?, ?, ?)'
  ).run(fullName, email, subject, message);

  res.status(201).json({ success: true });
});

export default router;
