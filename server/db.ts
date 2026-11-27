import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const uploadsDir = path.resolve(process.cwd(), 'uploads', 'properties');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'campusstay.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'landlord', 'admin')),
      phone TEXT DEFAULT '',
      university TEXT DEFAULT '',
      student_id_number TEXT DEFAULT '',
      business_name TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      landlord_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('Boarding House', 'Dormitory', 'Apartment', 'Bedspace')),
      description TEXT NOT NULL,
      address TEXT NOT NULL,
      district TEXT NOT NULL,
      university_nearby TEXT NOT NULL,
      distance_meters INTEGER NOT NULL DEFAULT 300,
      monthly_price REAL NOT NULL,
      security_deposit REAL NOT NULL DEFAULT 0,
      room_capacity INTEGER NOT NULL DEFAULT 1,
      total_rooms INTEGER NOT NULL DEFAULT 1,
      available_rooms INTEGER NOT NULL DEFAULT 1,
      gender_preference TEXT NOT NULL DEFAULT 'Any' CHECK(gender_preference IN ('Any', 'Male Only', 'Female Only')),
      curfew_policy TEXT NOT NULL DEFAULT 'No curfew',
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      approval_status TEXT NOT NULL DEFAULT 'pending' CHECK(approval_status IN ('pending', 'approved', 'rejected')),
      rejection_reason TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (landlord_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(approval_status);
    CREATE INDEX IF NOT EXISTS idx_properties_landlord ON properties(landlord_id);
    CREATE INDEX IF NOT EXISTS idx_properties_price ON properties(monthly_price);

    CREATE TABLE IF NOT EXISTS property_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS amenities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS property_amenities (
      property_id INTEGER NOT NULL,
      amenity_id INTEGER NOT NULL,
      PRIMARY KEY (property_id, amenity_id),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (amenity_id) REFERENCES amenities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      landlord_id INTEGER NOT NULL,
      visit_date TEXT NOT NULL,
      visit_time TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected', 'completed', 'cancelled')),
      landlord_response TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (landlord_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_student ON appointments(student_id);
    CREATE INDEX IF NOT EXISTS idx_appointments_landlord ON appointments(landlord_id);

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      landlord_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_participants ON messages(student_id, landlord_id, property_id);

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      verified_tenant INTEGER NOT NULL DEFAULT 0,
      moderation_status TEXT NOT NULL DEFAULT 'visible' CHECK(moderation_status IN ('visible', 'hidden')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_properties (
      student_id INTEGER NOT NULL,
      property_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (student_id, property_id),
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      reporter_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'resolved', 'dismissed')),
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) return;

  const passwordHash = bcrypt.hashSync('CampusStay2026!', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, phone, university, student_id_number, business_name, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `);

  const adminId = insertUser.run(
    'Dr. Victor Alvarez',
    'admin@campusstay.edu',
    passwordHash,
    'admin',
    '+1 (555) 210-4400',
    'Metro State University',
    '',
    'CampusStay Housing Authority'
  ).lastInsertRowid as number;

  const landlord1Id = insertUser.run(
    'Elena Vance',
    'elena.vance@campusstay.edu',
    passwordHash,
    'landlord',
    '+1 (555) 340-8812',
    '',
    '',
    'Northgate Student Residences'
  ).lastInsertRowid as number;

  const landlord2Id = insertUser.run(
    'Marcus Chen',
    'marcus.chen@campusstay.edu',
    passwordHash,
    'landlord',
    '+1 (555) 791-2204',
    '',
    '',
    'Oakridge Campus Living'
  ).lastInsertRowid as number;

  const student1Id = insertUser.run(
    'Claire Santos',
    'claire.santos@campusstay.edu',
    passwordHash,
    'student',
    '+1 (555) 612-3901',
    'Metro State University',
    'MSU-2024-0842',
    ''
  ).lastInsertRowid as number;

  const student2Id = insertUser.run(
    'Daniel Reyes',
    'daniel.reyes@campusstay.edu',
    passwordHash,
    'student',
    '+1 (555) 844-1193',
    'Metro State University',
    'MSU-2023-1920',
    ''
  ).lastInsertRowid as number;

  // Silence unused warning for adminId while keeping seed traceable
  void adminId;

  const amenitySeed = [
    ['High-Speed Wi-Fi', 'Connectivity'],
    ['Study Lounge', 'Academic'],
    ['24/7 Security & CCTV', 'Safety'],
    ['Air Conditioning', 'Comfort'],
    ['Shared Kitchen', 'Dining'],
    ['Laundry Facility', 'Utilities'],
    ['Water & Electricity Included', 'Utilities'],
    ['Private Bathroom', 'Room'],
    ['Bicycle Parking', 'Transit'],
    ['Backup Power Generator', 'Safety'],
  ];

  const insertAmenity = db.prepare('INSERT INTO amenities (name, category) VALUES (?, ?)');
  const amenityIds: Record<string, number> = {};
  for (const [name, category] of amenitySeed) {
    const res = insertAmenity.run(name, category);
    amenityIds[name] = res.lastInsertRowid as number;
  }

  const insertProperty = db.prepare(`
    INSERT INTO properties (
      landlord_id, title, property_type, description, address, district, university_nearby,
      distance_meters, monthly_price, security_deposit, room_capacity, total_rooms, available_rooms,
      gender_preference, curfew_policy, latitude, longitude, approval_status, rejection_reason, is_featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertImg = db.prepare('INSERT INTO property_images (property_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)');
  const insertPropAmenity = db.prepare('INSERT INTO property_amenities (property_id, amenity_id) VALUES (?, ?)');

  const imgHero = '/src/assets/images/hero_campus_residence_1794841821059.jpg';
  const imgStudio = '/src/assets/images/prop_dorm_studio_1794841817874.jpg';
  const imgShared = '/src/assets/images/prop_boarding_shared_1794841820330.jpg';
  const imgApartment = '/src/assets/images/prop_apartment_loft_1794841819488.jpg';
  const imgStudy = '/src/assets/images/prop_study_common_1794841821213.jpg';
  const imgFacade = '/src/assets/images/prop_ladies_residence_1794841856775.jpg';

  const propertiesData = [
    {
      landlordId: landlord1Id,
      title: 'Northgate Scholars Residence',
      type: 'Boarding House',
      description:
        'A secure, thoughtfully managed female student residence three minutes on foot from the North Campus Gate. Features keycard entry, quiet study halls, individual oak wardrobes, and high-speed fiber internet across all floors.',
      address: '214 University Avenue, North Gate',
      district: 'North Campus District',
      university: 'Metro State University',
      distance: 280,
      price: 380,
      deposit: 380,
      capacity: 2,
      totalRooms: 10,
      availableRooms: 3,
      gender: 'Female Only',
      curfew: '11:00 PM gate lock (late pass available)',
      lat: 14.6549,
      lng: 121.0685,
      status: 'approved',
      rejection: '',
      featured: 1,
      images: [imgFacade, imgShared, imgStudy],
      amenities: ['High-Speed Wi-Fi', 'Study Lounge', '24/7 Security & CCTV', 'Air Conditioning', 'Laundry Facility', 'Water & Electricity Included'],
    },
    {
      landlordId: landlord2Id,
      title: 'Oakridge Courtyard Studio Dorms',
      type: 'Dormitory',
      description:
        'Private sunlit student studio rooms built specifically for focused academic life. Each studio includes an ergonomic study desk, solid wood bed frame, en-suite bathroom, and direct access to a glass-walled communal reading lounge.',
      address: '88 Oakridge Lane, East Wing',
      district: 'Oakridge Academic Quarter',
      university: 'Metro State University',
      distance: 220,
      price: 495,
      deposit: 495,
      capacity: 1,
      totalRooms: 14,
      availableRooms: 4,
      gender: 'Any',
      curfew: 'No curfew (24/7 RFID access)',
      lat: 14.6512,
      lng: 121.0738,
      status: 'approved',
      rejection: '',
      featured: 1,
      images: [imgStudio, imgHero, imgStudy],
      amenities: ['High-Speed Wi-Fi', 'Study Lounge', '24/7 Security & CCTV', 'Air Conditioning', 'Private Bathroom', 'Backup Power Generator'],
    },
    {
      landlordId: landlord1Id,
      title: 'Maple Avenue Student Lofts',
      type: 'Apartment',
      description:
        'Bright two-person loft apartments tailored for upperclassmen and graduate students. Includes a compact modern kitchenette, induction cooktop, dining nook, sunlit dual workstations, and covered bicycle storage.',
      address: '45 Maple Avenue, West Block',
      district: 'Maple Student Village',
      university: 'Metro State University',
      distance: 460,
      price: 620,
      deposit: 620,
      capacity: 2,
      totalRooms: 6,
      availableRooms: 2,
      gender: 'Any',
      curfew: 'No curfew',
      lat: 14.6495,
      lng: 121.0621,
      status: 'approved',
      rejection: '',
      featured: 1,
      images: [imgApartment, imgStudio, imgFacade],
      amenities: ['High-Speed Wi-Fi', 'Air Conditioning', 'Shared Kitchen', 'Private Bathroom', 'Laundry Facility', 'Bicycle Parking'],
    },
    {
      landlordId: landlord2Id,
      title: 'Eastgate Twin-Share Boarding House',
      type: 'Boarding House',
      description:
        'Affordable twin-sharing boarding rooms along the main campus shuttle route. Equipped with individual reading lamps, lockable storage cabinets, shared pantry per floor, and weekly common-area housekeeping.',
      address: '132 College Park Boulevard',
      district: 'Eastgate Corridor',
      university: 'Metro State University',
      distance: 390,
      price: 290,
      deposit: 290,
      capacity: 2,
      totalRooms: 12,
      availableRooms: 5,
      gender: 'Male Only',
      curfew: '11:30 PM quiet hours',
      lat: 14.6568,
      lng: 121.0715,
      status: 'approved',
      rejection: '',
      featured: 0,
      images: [imgShared, imgStudy, imgFacade],
      amenities: ['High-Speed Wi-Fi', '24/7 Security & CCTV', 'Shared Kitchen', 'Laundry Facility', 'Water & Electricity Included'],
    },
    {
      landlordId: landlord1Id,
      title: 'Scholars Hub Courtyard Dormitory',
      type: 'Dormitory',
      description:
        'Modern four-story university dormitory featuring floor-to-ceiling study lounges, landscaped courtyard seating, biometric gate access, and dedicated group project rooms for engineering and architecture students.',
      address: '19 Scholars Row, Central Quad',
      district: 'Central Campus Perimeter',
      university: 'Metro State University',
      distance: 160,
      price: 345,
      deposit: 345,
      capacity: 4,
      totalRooms: 16,
      availableRooms: 6,
      gender: 'Any',
      curfew: 'No curfew (RFID entry)',
      lat: 14.6531,
      lng: 121.0664,
      status: 'approved',
      rejection: '',
      featured: 0,
      images: [imgHero, imgStudy, imgShared],
      amenities: ['High-Speed Wi-Fi', 'Study Lounge', '24/7 Security & CCTV', 'Air Conditioning', 'Bicycle Parking', 'Backup Power Generator'],
    },
    {
      landlordId: landlord2Id,
      title: 'Cedar Lane Quiet Suites',
      type: 'Apartment',
      description:
        'Peaceful single-occupancy suites ideal for medical, law, and thesis-year students seeking zero distractions. Sound-insulated windows, blackout shades, private shower, and dedicated fiber line.',
      address: '71 Cedar Lane, South Gate',
      district: 'South Medical District',
      university: 'Metro State University',
      distance: 550,
      price: 540,
      deposit: 540,
      capacity: 1,
      totalRooms: 5,
      availableRooms: 1,
      gender: 'Female Only',
      curfew: 'No curfew',
      lat: 14.6474,
      lng: 121.0692,
      status: 'approved',
      rejection: '',
      featured: 0,
      images: [imgStudio, imgApartment],
      amenities: ['High-Speed Wi-Fi', '24/7 Security & CCTV', 'Air Conditioning', 'Private Bathroom', 'Backup Power Generator'],
    },
    {
      landlordId: landlord1Id,
      title: 'Westfield Annex Boarding House',
      type: 'Boarding House',
      description:
        'Newly renovated twin-room boarding house near the West Athletic Field. Includes sturdy wooden bunk beds, study desks, ventilated laundry area, and on-site caretaker.',
      address: '304 Westfield Road',
      district: 'West Campus District',
      university: 'Metro State University',
      distance: 510,
      price: 310,
      deposit: 310,
      capacity: 2,
      totalRooms: 8,
      availableRooms: 8,
      gender: 'Any',
      curfew: '11:00 PM',
      lat: 14.6524,
      lng: 121.0598,
      status: 'pending',
      rejection: '',
      featured: 0,
      images: [imgShared, imgFacade],
      amenities: ['High-Speed Wi-Fi', '24/7 Security & CCTV', 'Laundry Facility', 'Shared Kitchen'],
    },
    {
      landlordId: landlord2Id,
      title: 'Pinehurst Budget Bedspace',
      type: 'Bedspace',
      description:
        'Economical six-bed shared dormitory room within walking distance of the south shuttle terminal.',
      address: '12 Pinehurst Alley',
      district: 'South Perimeter',
      university: 'Metro State University',
      distance: 920,
      price: 185,
      deposit: 185,
      capacity: 6,
      totalRooms: 3,
      availableRooms: 3,
      gender: 'Male Only',
      curfew: '10:30 PM',
      lat: 14.6458,
      lng: 121.0745,
      status: 'rejected',
      rejection: 'Missing fire exit clearance details and interior room photos show fewer study desks than listed room capacity.',
      featured: 0,
      images: [imgFacade],
      amenities: ['High-Speed Wi-Fi', 'Water & Electricity Included'],
    },
  ];

  const insertedPropIds: number[] = [];
  for (const prop of propertiesData) {
    const res = insertProperty.run(
      prop.landlordId,
      prop.title,
      prop.type,
      prop.description,
      prop.address,
      prop.district,
      prop.university,
      prop.distance,
      prop.price,
      prop.deposit,
      prop.capacity,
      prop.totalRooms,
      prop.availableRooms,
      prop.gender,
      prop.curfew,
      prop.lat,
      prop.lng,
      prop.status,
      prop.rejection,
      prop.featured
    );
    const propId = res.lastInsertRowid as number;
    insertedPropIds.push(propId);

    prop.images.forEach((url, idx) => {
      insertImg.run(propId, url, idx === 0 ? 1 : 0, idx);
    });

    for (const aName of prop.amenities) {
      if (amenityIds[aName]) {
        insertPropAmenity.run(propId, amenityIds[aName]);
      }
    }
  }

  // Seed saved properties
  db.prepare('INSERT INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(student1Id, insertedPropIds[0]);
  db.prepare('INSERT INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(student1Id, insertedPropIds[1]);
  db.prepare('INSERT INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(student2Id, insertedPropIds[3]);

  // Seed appointments
  const insertAppointment = db.prepare(`
    INSERT INTO appointments (property_id, student_id, landlord_id, visit_date, visit_time, notes, status, landlord_response)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertAppointment.run(
    insertedPropIds[0],
    student1Id,
    landlord1Id,
    '2026-10-12',
    '10:00 AM',
    'Would like to inspect a twin-share room on the 2nd floor.',
    'completed',
    'Welcome! Looking forward to showing you Room 204.'
  );
  insertAppointment.run(
    insertedPropIds[1],
    student1Id,
    landlord2Id,
    '2026-11-22',
    '02:30 PM',
    'Interested in a single studio unit for next semester.',
    'accepted',
    'Confirmed for 2:30 PM at the Courtyard reception desk.'
  );
  insertAppointment.run(
    insertedPropIds[3],
    student2Id,
    landlord2Id,
    '2026-11-24',
    '11:00 AM',
    'Checking availability for two engineering classmates.',
    'pending',
    ''
  );

  // Seed messages
  const insertMsg = db.prepare(`
    INSERT INTO messages (property_id, sender_id, receiver_id, student_id, landlord_id, subject, body, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertMsg.run(
    insertedPropIds[0],
    student1Id,
    landlord1Id,
    student1Id,
    landlord1Id,
    'Question about utility billing and Wi-Fi speed',
    'Hello Ms. Vance, are water and fiber internet both included in the $380 monthly rent, or are there separate meter charges for air conditioning?',
    1
  );
  insertMsg.run(
    insertedPropIds[0],
    landlord1Id,
    student1Id,
    student1Id,
    landlord1Id,
    'Re: Question about utility billing and Wi-Fi speed',
    'Hi Claire! Water and 300 Mbps Wi-Fi are fully included. Rooms have individual sub-meters only for air-conditioning usage so you only pay what you use.',
    0
  );
  insertMsg.run(
    insertedPropIds[3],
    student2Id,
    landlord2Id,
    student2Id,
    landlord2Id,
    'Move-in schedule for January term',
    'Good day! Can we reserve two adjacent beds in Eastgate Twin-Share starting January 5?',
    0
  );

  // Seed reviews
  const insertReview = db.prepare(`
    INSERT INTO reviews (property_id, student_id, rating, comment, verified_tenant, moderation_status)
    VALUES (?, ?, ?, ?, ?, 'visible')
  `);

  insertReview.run(
    insertedPropIds[0],
    student1Id,
    5,
    'Stayed here during my sophomore year. The study lounge stays genuinely quiet during finals week and the keycard entrance made late library walks feel safe.',
    1
  );
  insertReview.run(
    insertedPropIds[1],
    student2Id,
    5,
    'Great natural daylight and reliable internet even during rainy evenings. Management responds quickly whenever maintenance is requested.',
    1
  );
  insertReview.run(
    insertedPropIds[2],
    student1Id,
    4,
    'Clean kitchenette and spacious desks. Slightly longer walk to the science building, but very peaceful at night.',
    0
  );
  insertReview.run(
    insertedPropIds[3],
    student2Id,
    4,
    'Solid value for the monthly price. Common kitchen is cleaned regularly and the shuttle stop is right outside.',
    1
  );

  // Seed one report for admin moderation showcase
  db.prepare(`
    INSERT INTO reports (property_id, reporter_id, reason, details, status)
    VALUES (?, ?, ?, ?, 'open')
  `).run(
    insertedPropIds[4],
    student2Id,
    'Outdated room availability count',
    'Visited the front desk yesterday and they mentioned only 4 beds remain instead of 6.',
    'open'
  );
}
