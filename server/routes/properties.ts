import { Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {
  requireAuth,
  requireRole,
  sanitizeText,
  type AuthenticatedRequest,
} from '../auth.ts';
import { db } from '../db.ts';

const router = Router();

const uploadDir = path.resolve(process.cwd(), 'uploads', 'properties');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `prop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images up to 5MB are allowed.'));
    }
  },
});

interface PropertyRow {
  id: number;
  landlord_id: number;
  title: string;
  property_type: string;
  description: string;
  address: string;
  district: string;
  university_nearby: string;
  distance_meters: number;
  monthly_price: number;
  security_deposit: number;
  lease_terms: string;
  room_capacity: number;
  total_rooms: number;
  available_rooms: number;
  gender_preference: string;
  curfew_policy: string;
  latitude: number;
  longitude: number;
  approval_status: string;
  rejection_reason: string;
  is_featured: number;
  created_at: string;
  updated_at: string;
  landlord_name?: string;
  landlord_business?: string;
  landlord_phone?: string;
  landlord_email?: string;
}

export function hydratePropertyList(rows: PropertyRow[], studentId?: number) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const images = db
    .prepare(
      `SELECT id, property_id, image_url, is_primary, sort_order
       FROM property_images WHERE property_id IN (${placeholders})
       ORDER BY is_primary DESC, sort_order ASC, id ASC`
    )
    .all(...ids) as Array<{
    id: number;
    property_id: number;
    image_url: string;
    is_primary: number;
    sort_order: number;
  }>;

  const amenities = db
    .prepare(
      `SELECT pa.property_id, a.id, a.name, a.category
       FROM property_amenities pa
       JOIN amenities a ON a.id = pa.amenity_id
       WHERE pa.property_id IN (${placeholders})
       ORDER BY a.name ASC`
    )
    .all(...ids) as Array<{ property_id: number; id: number; name: string; category: string }>;

  const ratingStats = db
    .prepare(
      `SELECT property_id, ROUND(AVG(rating), 1) as avg_rating, COUNT(*) as review_count
       FROM reviews
       WHERE property_id IN (${placeholders}) AND moderation_status = 'visible'
       GROUP BY property_id`
    )
    .all(...ids) as Array<{ property_id: number; avg_rating: number; review_count: number }>;

  let savedSet = new Set<number>();
  if (studentId) {
    const savedRows = db
      .prepare(
        `SELECT property_id FROM saved_properties WHERE student_id = ? AND property_id IN (${placeholders})`
      )
      .all(studentId, ...ids) as Array<{ property_id: number }>;
    savedSet = new Set(savedRows.map((s) => s.property_id));
  }

  return rows.map((row) => {
    const propImages = images.filter((img) => img.property_id === row.id);
    const propAmenities = amenities
      .filter((a) => a.property_id === row.id)
      .map(({ id, name, category }) => ({ id, name, category }));
    const stats = ratingStats.find((r) => r.property_id === row.id);

    return {
      ...row,
      images: propImages,
      primary_image: propImages[0]?.image_url ?? '',
      amenities: propAmenities,
      avg_rating: stats?.avg_rating ?? 0,
      review_count: stats?.review_count ?? 0,
      is_saved: savedSet.has(row.id),
    };
  });
}

router.get('/amenities', (_req, res) => {
  const list = db.prepare('SELECT id, name, category FROM amenities ORDER BY category ASC, name ASC').all();
  res.json({ amenities: list });
});

router.get('/featured', (req: AuthenticatedRequest, res) => {
  const studentId = req.user?.role === 'student' ? req.user.id : undefined;

  const featuredRows = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE p.approval_status = 'approved' AND u.status = 'active' AND p.is_featured = 1
       ORDER BY p.created_at DESC
       LIMIT 3`
    )
    .all() as PropertyRow[];

  const recentRows = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE p.approval_status = 'approved' AND u.status = 'active'
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT 3`
    )
    .all() as PropertyRow[];

  res.json({
    featured: hydratePropertyList(featuredRows, studentId),
    recent: hydratePropertyList(recentRows, studentId),
  });
});

router.get('/', (req: AuthenticatedRequest, res) => {
  const q = sanitizeText(req.query.q, 120);
  const maxPrice = Number(req.query.maxPrice) || 0;
  const minPrice = Number(req.query.minPrice) || 0;
  const capacity = Number(req.query.capacity) || 0;
  const gender = sanitizeText(req.query.gender, 30);
  const propertyType = sanitizeText(req.query.type, 40);
  const amenityParam = sanitizeText(req.query.amenities, 200);
  const sort = sanitizeText(req.query.sort, 30) || 'newest';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 6));
  const offset = (page - 1) * limit;

  const whereParts: string[] = ["p.approval_status = 'approved'", "u.status = 'active'"];
  const params: Array<string | number> = [];

  if (q) {
    whereParts.push(
      '(p.title LIKE ? OR p.address LIKE ? OR p.district LIKE ? OR p.university_nearby LIKE ?)'
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (minPrice > 0) {
    whereParts.push('p.monthly_price >= ?');
    params.push(minPrice);
  }
  if (maxPrice > 0) {
    whereParts.push('p.monthly_price <= ?');
    params.push(maxPrice);
  }
  if (capacity > 0) {
    whereParts.push('p.room_capacity >= ?');
    params.push(capacity);
  }
  if (gender && ['Any', 'Male Only', 'Female Only'].includes(gender)) {
    if (gender !== 'Any') {
      whereParts.push('p.gender_preference = ?');
      params.push(gender);
    }
  }
  if (
    propertyType &&
    ['Boarding House', 'Dormitory', 'Apartment', 'Bedspace'].includes(propertyType)
  ) {
    whereParts.push('p.property_type = ?');
    params.push(propertyType);
  }

  if (amenityParam) {
    const amenityIds = amenityParam
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    for (const aId of amenityIds) {
      whereParts.push(
        'EXISTS (SELECT 1 FROM property_amenities pa WHERE pa.property_id = p.id AND pa.amenity_id = ?)'
      );
      params.push(aId);
    }
  }

  const whereClause = whereParts.join(' AND ');

  let orderBy = 'p.is_featured DESC, p.created_at DESC, p.id DESC';
  if (sort === 'price_asc') orderBy = 'p.monthly_price ASC';
  else if (sort === 'price_desc') orderBy = 'p.monthly_price DESC';
  else if (sort === 'distance') orderBy = 'p.distance_meters ASC';
  else if (sort === 'rating') {
    orderBy =
      "(SELECT COALESCE(AVG(r.rating), 0) FROM reviews r WHERE r.property_id = p.id AND r.moderation_status = 'visible') DESC, p.created_at DESC";
  }

  const countRow = db
    .prepare(
      `SELECT COUNT(*) as total
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE ${whereClause}`
    )
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as PropertyRow[];

  const studentId = req.user?.role === 'student' ? req.user.id : undefined;
  res.json({
    properties: hydratePropertyList(rows, studentId),
    pagination: {
      page,
      limit,
      total: countRow.total,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    },
  });
});

router.get('/landlord/mine', requireRole('landlord'), (req: AuthenticatedRequest, res) => {
  const landlordId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE p.landlord_id = ?
       ORDER BY p.updated_at DESC, p.id DESC`
    )
    .all(landlordId) as PropertyRow[];

  const hydrated = hydratePropertyList(rows);

  const pendingAppointments = db
    .prepare("SELECT COUNT(*) as c FROM appointments WHERE landlord_id = ? AND status = 'pending'")
    .get(landlordId) as { c: number };
  const unreadMessages = db
    .prepare('SELECT COUNT(*) as c FROM messages WHERE receiver_id = ? AND is_read = 0')
    .get(landlordId) as { c: number };

  res.json({
    properties: hydrated,
    stats: {
      totalListings: hydrated.length,
      approvedListings: hydrated.filter((p) => p.approval_status === 'approved').length,
      pendingListings: hydrated.filter((p) => p.approval_status === 'pending').length,
      rejectedListings: hydrated.filter((p) => p.approval_status === 'rejected').length,
      availableRooms: hydrated.reduce((acc, p) => acc + p.available_rooms, 0),
      pendingAppointments: pendingAppointments.c,
      unreadMessages: unreadMessages.c,
    },
  });
});

router.get('/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid property ID.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT p.*, u.full_name as landlord_name, u.business_name as landlord_business,
              u.phone as landlord_phone, u.email as landlord_email
       FROM properties p
       JOIN users u ON u.id = p.landlord_id
       WHERE p.id = ?`
    )
    .get(id) as PropertyRow | undefined;

  if (!row) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }

  const isOwner = req.user?.id === row.landlord_id;
  const isAdmin = req.user?.role === 'admin';
  if (row.approval_status !== 'approved' && !isOwner && !isAdmin) {
    res.status(404).json({ error: 'Property is not publicly available.' });
    return;
  }

  const studentId = req.user?.role === 'student' ? req.user.id : undefined;
  const [property] = hydratePropertyList([row], studentId);

  const reviews = db
    .prepare(
      `SELECT r.id, r.property_id, r.student_id, r.rating, r.comment, r.verified_tenant, r.created_at,
              u.full_name as student_name, u.university as student_university
       FROM reviews r
       JOIN users u ON u.id = r.student_id
       WHERE r.property_id = ? AND r.moderation_status = 'visible'
       ORDER BY r.created_at DESC`
    )
    .all(id);

  res.json({ property, reviews });
});

router.post('/', requireRole('landlord'), upload.array('images', 8), (req: AuthenticatedRequest, res) => {
  const landlordId = req.user!.id;
  const title = sanitizeText(req.body?.title, 180);
  const propertyType = sanitizeText(req.body?.property_type, 40);
  const description = sanitizeText(req.body?.description, 3000);
  const address = sanitizeText(req.body?.address, 250);
  const district = sanitizeText(req.body?.district, 120);
  const universityNearby = sanitizeText(req.body?.university_nearby, 180);
  const distanceMeters = Math.max(50, Math.min(20000, Number(req.body?.distance_meters) || 350));
  const monthlyPrice = Number(req.body?.monthly_price);
  const securityDeposit = Math.max(0, Number(req.body?.security_deposit) || 0);
  const leaseTerms =
    sanitizeText(req.body?.lease_terms, 180) || '1 month advance, 1 month deposit';
  const roomCapacity = Math.max(1, Math.min(12, Number(req.body?.room_capacity) || 1));
  const totalRooms = Math.max(1, Math.min(200, Number(req.body?.total_rooms) || 1));
  const availableRooms = Math.max(0, Math.min(totalRooms, Number(req.body?.available_rooms) ?? totalRooms));
  const genderPreference = ['Any', 'Male Only', 'Female Only'].includes(req.body?.gender_preference)
    ? req.body.gender_preference
    : 'Any';
  const curfewPolicy = sanitizeText(req.body?.curfew_policy, 140) || 'No curfew';
  const latitude = Number(req.body?.latitude) || 13.7841;
  const longitude = Number(req.body?.longitude) || 121.0744;

  if (title.length < 4 || description.length < 20 || !address || !district || !universityNearby) {
    res.status(400).json({ error: 'Please complete all required property details.' });
    return;
  }
  if (!['Boarding House', 'Dormitory', 'Apartment', 'Bedspace'].includes(propertyType)) {
    res.status(400).json({ error: 'Please choose a valid property type.' });
    return;
  }
  if (!Number.isFinite(monthlyPrice) || monthlyPrice <= 0) {
    res.status(400).json({ error: 'Monthly price must be greater than zero.' });
    return;
  }

  let amenityIds: number[] = [];
  if (typeof req.body?.amenity_ids === 'string') {
    try {
      const parsed = JSON.parse(req.body.amenity_ids);
      if (Array.isArray(parsed)) amenityIds = parsed.map(Number).filter((n) => Number.isInteger(n));
    } catch {
      amenityIds = req.body.amenity_ids
        .split(',')
        .map((s: string) => Number(s.trim()))
        .filter((n: number) => Number.isInteger(n) && n > 0);
    }
  } else if (Array.isArray(req.body?.amenity_ids)) {
    amenityIds = req.body.amenity_ids.map(Number).filter((n: number) => Number.isInteger(n));
  }

  const files = (req.files as Express.Multer.File[]) || [];
  if (files.length === 0) {
    res.status(400).json({ error: 'Please upload at least one property photo (JPG, PNG, or WebP).' });
    return;
  }

  const insertRes = db
    .prepare(
      `INSERT INTO properties (
        landlord_id, title, property_type, description, address, district, university_nearby,
        distance_meters, monthly_price, security_deposit, lease_terms, room_capacity, total_rooms, available_rooms,
        gender_preference, curfew_policy, latitude, longitude, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      landlordId,
      title,
      propertyType,
      description,
      address,
      district,
      universityNearby,
      distanceMeters,
      monthlyPrice,
      securityDeposit,
      leaseTerms,
      roomCapacity,
      totalRooms,
      availableRooms,
      genderPreference,
      curfewPolicy,
      latitude,
      longitude
    );

  const propertyId = insertRes.lastInsertRowid as number;

  const insertImg = db.prepare(
    'INSERT INTO property_images (property_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
  );
  files.forEach((f, idx) => {
    insertImg.run(propertyId, `/uploads/properties/${f.filename}`, idx === 0 ? 1 : 0, idx);
  });

  const insertAmenity = db.prepare(
    'INSERT OR IGNORE INTO property_amenities (property_id, amenity_id) VALUES (?, ?)'
  );
  for (const aId of amenityIds) {
    insertAmenity.run(propertyId, aId);
  }

  const created = db.prepare('SELECT * FROM properties WHERE id = ?').get(propertyId) as PropertyRow;
  res.status(201).json({ property: hydratePropertyList([created])[0] });
});

router.put('/:id', requireRole('landlord'), upload.array('images', 8), (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.id);
  const landlordId = req.user!.id;

  const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(propertyId) as
    | PropertyRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  if (existing.landlord_id !== landlordId) {
    res.status(403).json({ error: 'You can only edit your own property listings.' });
    return;
  }

  const title = sanitizeText(req.body?.title, 180) || existing.title;
  const propertyType = ['Boarding House', 'Dormitory', 'Apartment', 'Bedspace'].includes(
    req.body?.property_type
  )
    ? req.body.property_type
    : existing.property_type;
  const description = sanitizeText(req.body?.description, 3000) || existing.description;
  const address = sanitizeText(req.body?.address, 250) || existing.address;
  const district = sanitizeText(req.body?.district, 120) || existing.district;
  const universityNearby = sanitizeText(req.body?.university_nearby, 180) || existing.university_nearby;
  const distanceMeters = Math.max(50, Number(req.body?.distance_meters) || existing.distance_meters);
  const monthlyPrice = Number(req.body?.monthly_price) || existing.monthly_price;
  const securityDeposit = Math.max(0, Number(req.body?.security_deposit) ?? existing.security_deposit);
  const leaseTerms = sanitizeText(req.body?.lease_terms, 180) || existing.lease_terms;
  const roomCapacity = Math.max(1, Number(req.body?.room_capacity) || existing.room_capacity);
  const totalRooms = Math.max(1, Number(req.body?.total_rooms) || existing.total_rooms);
  const availableRooms = Math.max(
    0,
    Math.min(totalRooms, Number(req.body?.available_rooms) ?? existing.available_rooms)
  );
  const genderPreference = ['Any', 'Male Only', 'Female Only'].includes(req.body?.gender_preference)
    ? req.body.gender_preference
    : existing.gender_preference;
  const curfewPolicy = sanitizeText(req.body?.curfew_policy, 140) || existing.curfew_policy;
  const latitude = Number(req.body?.latitude) || existing.latitude;
  const longitude = Number(req.body?.longitude) || existing.longitude;

  // If rejected property is edited and resubmitted, move back to pending for admin verification
  const nextStatus = existing.approval_status === 'rejected' ? 'pending' : existing.approval_status;
  const nextReason = existing.approval_status === 'rejected' ? '' : existing.rejection_reason;

  db.prepare(
    `UPDATE properties
     SET title = ?, property_type = ?, description = ?, address = ?, district = ?, university_nearby = ?,
         distance_meters = ?, monthly_price = ?, security_deposit = ?, lease_terms = ?, room_capacity = ?, total_rooms = ?,
         available_rooms = ?, gender_preference = ?, curfew_policy = ?, latitude = ?, longitude = ?,
         approval_status = ?, rejection_reason = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    title,
    propertyType,
    description,
    address,
    district,
    universityNearby,
    distanceMeters,
    monthlyPrice,
    securityDeposit,
    leaseTerms,
    roomCapacity,
    totalRooms,
    availableRooms,
    genderPreference,
    curfewPolicy,
    latitude,
    longitude,
    nextStatus,
    nextReason,
    propertyId
  );

  // Update amenities if supplied
  if (req.body?.amenity_ids !== undefined) {
    let amenityIds: number[] = [];
    if (typeof req.body.amenity_ids === 'string') {
      try {
        const parsed = JSON.parse(req.body.amenity_ids);
        if (Array.isArray(parsed)) amenityIds = parsed.map(Number);
      } catch {
        amenityIds = req.body.amenity_ids.split(',').map((s: string) => Number(s.trim()));
      }
    } else if (Array.isArray(req.body.amenity_ids)) {
      amenityIds = req.body.amenity_ids.map(Number);
    }
    db.prepare('DELETE FROM property_amenities WHERE property_id = ?').run(propertyId);
    const ins = db.prepare(
      'INSERT OR IGNORE INTO property_amenities (property_id, amenity_id) VALUES (?, ?)'
    );
    for (const aId of amenityIds.filter((n) => Number.isInteger(n) && n > 0)) {
      ins.run(propertyId, aId);
    }
  }

  // Delete removed image IDs if provided
  if (req.body?.remove_image_ids) {
    let removeIds: number[] = [];
    try {
      const parsed =
        typeof req.body.remove_image_ids === 'string'
          ? JSON.parse(req.body.remove_image_ids)
          : req.body.remove_image_ids;
      if (Array.isArray(parsed)) removeIds = parsed.map(Number).filter((n) => Number.isInteger(n));
    } catch {
      removeIds = [];
    }
    if (removeIds.length > 0) {
      const currentCount = db
        .prepare('SELECT COUNT(*) as c FROM property_images WHERE property_id = ?')
        .get(propertyId) as { c: number };
      const uploadedCount = ((req.files as Express.Multer.File[]) || []).length;
      if (currentCount.c - removeIds.length + uploadedCount >= 1) {
        const delStmt = db.prepare(
          'DELETE FROM property_images WHERE id = ? AND property_id = ?'
        );
        for (const imgId of removeIds) {
          delStmt.run(imgId, propertyId);
        }
      }
    }
  }

  const files = (req.files as Express.Multer.File[]) || [];
  if (files.length > 0) {
    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM property_images WHERE property_id = ?')
      .get(propertyId) as { m: number };
    const insImg = db.prepare(
      'INSERT INTO property_images (property_id, image_url, is_primary, sort_order) VALUES (?, ?, 0, ?)'
    );
    files.forEach((f, idx) => {
      insImg.run(propertyId, `/uploads/properties/${f.filename}`, maxOrder.m + idx + 1);
    });
  }

  // Ensure at least one primary image exists
  const hasPrimary = db
    .prepare('SELECT id FROM property_images WHERE property_id = ? AND is_primary = 1')
    .get(propertyId);
  if (!hasPrimary) {
    const first = db
      .prepare('SELECT id FROM property_images WHERE property_id = ? ORDER BY sort_order ASC, id ASC LIMIT 1')
      .get(propertyId) as { id: number } | undefined;
    if (first) {
      db.prepare('UPDATE property_images SET is_primary = 1 WHERE id = ?').run(first.id);
    }
  }

  const updated = db.prepare('SELECT * FROM properties WHERE id = ?').get(propertyId) as PropertyRow;
  res.json({ property: hydratePropertyList([updated])[0] });
});

router.patch('/:id/availability', requireRole('landlord'), (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.id);
  const availableRooms = Number(req.body?.available_rooms);

  const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(propertyId) as
    | PropertyRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  if (existing.landlord_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only update your own listings.' });
    return;
  }
  if (!Number.isInteger(availableRooms) || availableRooms < 0 || availableRooms > existing.total_rooms) {
    res.status(400).json({
      error: `Available rooms must be between 0 and ${existing.total_rooms}.`,
    });
    return;
  }

  db.prepare(
    "UPDATE properties SET available_rooms = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(availableRooms, propertyId);

  res.json({ available_rooms: availableRooms });
});

router.delete('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const propertyId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(propertyId) as
    | PropertyRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Property not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.landlord_id !== req.user!.id) {
    res.status(403).json({ error: 'You do not have permission to delete this listing.' });
    return;
  }

  db.prepare('DELETE FROM properties WHERE id = ?').run(propertyId);
  res.json({ success: true });
});

export default router;
