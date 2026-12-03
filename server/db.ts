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

db.pragma('busy_timeout = 5000');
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
      lease_terms TEXT NOT NULL DEFAULT '1 month advance, 1 month deposit',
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

  ensureSchemaMigrations();
  seedInitialData();
}

function ensureSchemaMigrations(): void {
  const columns = db.prepare('PRAGMA table_info(properties)').all() as Array<{ name: string }>;
  const hasLeaseTerms = columns.some((c) => c.name === 'lease_terms');
  if (!hasLeaseTerms) {
    db.exec(
      "ALTER TABLE properties ADD COLUMN lease_terms TEXT NOT NULL DEFAULT '1 month advance, 1 month deposit'"
    );
  }

  // Migrate legacy US seed dataset to Batangas State University - Alangilan Campus dataset once
  const legacyAdmin = db
    .prepare("SELECT id FROM users WHERE email = 'admin@campusstay.edu'")
    .get();
  if (legacyAdmin) {
    db.exec(`
      DELETE FROM reports;
      DELETE FROM reviews;
      DELETE FROM messages;
      DELETE FROM appointments;
      DELETE FROM saved_properties;
      DELETE FROM property_amenities;
      DELETE FROM property_images;
      DELETE FROM properties;
      DELETE FROM amenities;
      DELETE FROM sessions;
      DELETE FROM users;
    `);
  }

  // Migrate any legacy non-Philippine property photos to localized Philippine photos
  const imageMigrations: Array<[string, string]> = [
    [
      '/src/assets/images/hero_campus_residence_1794841821059.jpg',
      '/src/assets/images/ph_hero_dormitory_1796325851701.jpg',
    ],
    [
      '/src/assets/images/prop_dorm_studio_1794841817874.jpg',
      '/src/assets/images/ph_dorm_studio_1796325852532.jpg',
    ],
    [
      '/src/assets/images/prop_boarding_shared_1794841820330.jpg',
      '/src/assets/images/ph_boarding_bedspace_1796325852935.jpg',
    ],
    [
      '/src/assets/images/prop_apartment_loft_1794841819488.jpg',
      '/src/assets/images/ph_apartment_pad_1796325854717.jpg',
    ],
    [
      '/src/assets/images/prop_study_common_1794841821213.jpg',
      '/src/assets/images/ph_study_lounge_1796325854922.jpg',
    ],
    [
      '/src/assets/images/prop_ladies_residence_1794841856775.jpg',
      '/src/assets/images/ph_ladies_boarding_1796325863172.jpg',
    ],
  ];
  const updateImageUrl = db.prepare(
    'UPDATE property_images SET image_url = ? WHERE image_url = ?'
  );
  for (const [oldUrl, newUrl] of imageMigrations) {
    updateImageUrl.run(newUrl, oldUrl);
  }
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
    'Dr. Ramon Villanueva',
    'admin@campusstay.ph',
    passwordHash,
    'admin',
    '+63 917 512 4400',
    'Batangas State University – Alangilan Campus',
    '',
    'CampusStay Batangas Housing Authority'
  ).lastInsertRowid as number;

  const landlord1Id = insertUser.run(
    'Marites Dimaculangan',
    'marites.dimaculangan@campusstay.ph',
    passwordHash,
    'landlord',
    '+63 917 834 2219',
    '',
    '',
    'Golden Country Student Residences'
  ).lastInsertRowid as number;

  const landlord2Id = insertUser.run(
    'Rodelio Mendoza',
    'rodelio.mendoza@campusstay.ph',
    passwordHash,
    'landlord',
    '+63 928 491 7760',
    '',
    '',
    'Alangilan Scholars Dorms & Pads'
  ).lastInsertRowid as number;

  const student1Id = insertUser.run(
    'Bianca Hernandez',
    'bianca.hernandez@g.batstate-u.edu.ph',
    passwordHash,
    'student',
    '+63 919 642 3810',
    'Batangas State University – Alangilan Campus',
    '23-04821',
    ''
  ).lastInsertRowid as number;

  const student2Id = insertUser.run(
    'Paolo Castillo',
    'paolo.castillo@g.batstate-u.edu.ph',
    passwordHash,
    'student',
    '+63 927 315 8942',
    'Batangas State University – Alangilan Campus',
    '22-07194',
    ''
  ).lastInsertRowid as number;

  void adminId;

  const amenitySeed = [
    ['High-Speed Fiber Wi-Fi', 'Connectivity'],
    ['Quiet Study Lounge', 'Academic'],
    ['24/7 CCTV & Gate Security', 'Safety'],
    ['Air Conditioning', 'Comfort'],
    ['Shared Kitchen / Cooking Allowed', 'Dining'],
    ['Laundry & Drying Area', 'Utilities'],
    ['Water Included (Sub-metered Electric)', 'Utilities'],
    ['Private CR / Bathroom', 'Room'],
    ['Tricycle / Jeepney Access', 'Transit'],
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
      distance_meters, monthly_price, security_deposit, lease_terms, room_capacity, total_rooms, available_rooms,
      gender_preference, curfew_policy, latitude, longitude, approval_status, rejection_reason, is_featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertImg = db.prepare(
    'INSERT INTO property_images (property_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, ?)'
  );
  const insertPropAmenity = db.prepare(
    'INSERT INTO property_amenities (property_id, amenity_id) VALUES (?, ?)'
  );

  const imgHero = '/src/assets/images/ph_hero_dormitory_1796325851701.jpg';
  const imgStudio = '/src/assets/images/ph_dorm_studio_1796325852532.jpg';
  const imgShared = '/src/assets/images/ph_boarding_bedspace_1796325852935.jpg';
  const imgApartment = '/src/assets/images/ph_apartment_pad_1796325854717.jpg';
  const imgStudy = '/src/assets/images/ph_study_lounge_1796325854922.jpg';
  const imgFacade = '/src/assets/images/ph_ladies_boarding_1796325863172.jpg';

  const propertiesData = [
    {
      landlordId: landlord1Id,
      title: 'Golden Country Ladies Boarding House',
      type: 'Boarding House',
      description:
        'Safe, well-maintained female boarding house inside Golden Country Homes, just a 3-minute walk from the BatSU Alangilan main gate. Equipped with CCTV in all hallways, individual wooden cabinets, study desks, and 200 Mbps fiber Wi-Fi ideal for engineering and IT students.',
      address: 'Block 4 Lot 12, Golden Country Homes',
      district: 'Brgy. Alangilan, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 240,
      price: 3800,
      deposit: 3800,
      leaseTerms: '1 month advance, 1 month deposit · 6-mo min.',
      capacity: 2,
      totalRooms: 10,
      availableRooms: 3,
      gender: 'Female Only',
      curfew: '10:00 PM gate lock (late pass allowed)',
      lat: 13.7852,
      lng: 121.0736,
      status: 'approved',
      rejection: '',
      featured: 1,
      images: [imgFacade, imgShared, imgStudy],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        'Quiet Study Lounge',
        '24/7 CCTV & Gate Security',
        'Air Conditioning',
        'Laundry & Drying Area',
        'Water Included (Sub-metered Electric)',
      ],
    },
    {
      landlordId: landlord2Id,
      title: 'Red Spartans Courtyard Studio Dorms',
      type: 'Dormitory',
      description:
        'Modern solo studio rooms steps away from the BatSU Alangilan Engineering buildings. Each unit features a dedicated study workstation, private CR with hot shower, inverter aircon, and access to our glass-walled communal reading hall.',
      address: 'Phase 2, Golden Country Homes',
      district: 'Brgy. Alangilan, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 190,
      price: 6500,
      deposit: 6500,
      leaseTerms: '1 month advance, 1 month deposit · 6-mo min.',
      capacity: 1,
      totalRooms: 14,
      availableRooms: 4,
      gender: 'Any',
      curfew: 'No curfew (24/7 RFID gate)',
      lat: 13.7834,
      lng: 121.0755,
      status: 'approved',
      rejection: '',
      featured: 1,
      images: [imgStudio, imgHero, imgStudy],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        'Quiet Study Lounge',
        '24/7 CCTV & Gate Security',
        'Air Conditioning',
        'Private CR / Bathroom',
        'Backup Power Generator',
      ],
    },
    {
      landlordId: landlord1Id,
      title: 'Alangilan Highway Student Pads',
      type: 'Apartment',
      description:
        'Bright two-student loft pads located along the Alangilan National Highway with direct jeepney and tricycle access to BatSU and SM City Batangas. Includes compact kitchenette for light cooking, dining nook, dual study tables, and private CR.',
      address: '84 National Highway, Alangilan',
      district: 'Brgy. Alangilan, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 420,
      price: 9200,
      deposit: 9200,
      leaseTerms: '1 month advance, 2 months deposit · 1-yr lease',
      capacity: 2,
      totalRooms: 6,
      availableRooms: 2,
      gender: 'Any',
      curfew: 'No curfew (visitors until 9:00 PM)',
      lat: 13.7866,
      lng: 121.0718,
      status: 'approved',
      rejection: '',
      featured: 1,
      images: [imgApartment, imgStudio, imgFacade],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        'Air Conditioning',
        'Shared Kitchen / Cooking Allowed',
        'Private CR / Bathroom',
        'Laundry & Drying Area',
        'Tricycle / Jeepney Access',
      ],
    },
    {
      landlordId: landlord2Id,
      title: 'Spartan Ridge Twin-Share Boarding House',
      type: 'Boarding House',
      description:
        'Budget-friendly twin-sharing male boarding rooms in a quiet residential lane near Golden Country Homes. Includes individual study lamps, lockable cabinets, common kitchen for rice cooker and light meals, and weekly hallway cleaning.',
      address: '29 Sampaguita St., Golden Country Perimeter',
      district: 'Brgy. Alangilan, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 360,
      price: 3200,
      deposit: 3200,
      leaseTerms: '1 month advance, 1 month deposit',
      capacity: 2,
      totalRooms: 12,
      availableRooms: 5,
      gender: 'Male Only',
      curfew: '11:00 PM quiet hours',
      lat: 13.7825,
      lng: 121.0729,
      status: 'approved',
      rejection: '',
      featured: 0,
      images: [imgShared, imgStudy, imgFacade],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        '24/7 CCTV & Gate Security',
        'Shared Kitchen / Cooking Allowed',
        'Laundry & Drying Area',
        'Water Included (Sub-metered Electric)',
      ],
    },
    {
      landlordId: landlord1Id,
      title: 'Balagtas Junction Engineering Dormitory',
      type: 'Dormitory',
      description:
        'Four-story student dormitory near Balagtas Rotonda and Batangas Grand Terminal, one short tricycle ride from BatSU Alangilan. Features bright group drafting/study tables, biometric entry, standby generator for brownouts, and covered laundry deck.',
      address: '15 Diversion Road, Near Balagtas Rotonda',
      district: 'Brgy. Balagtas, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 680,
      price: 4200,
      deposit: 4200,
      leaseTerms: '1 month advance, 1 month deposit · Semester term',
      capacity: 4,
      totalRooms: 16,
      availableRooms: 6,
      gender: 'Any',
      curfew: 'No curfew (biometric gate)',
      lat: 13.7892,
      lng: 121.0749,
      status: 'approved',
      rejection: '',
      featured: 0,
      images: [imgHero, imgStudy, imgShared],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        'Quiet Study Lounge',
        '24/7 CCTV & Gate Security',
        'Air Conditioning',
        'Tricycle / Jeepney Access',
        'Backup Power Generator',
      ],
    },
    {
      landlordId: landlord2Id,
      title: 'Kumintang Quiet Solo Suites',
      type: 'Apartment',
      description:
        'Peaceful single-occupancy suites inside Pastor Village ideal for thesis-year, architecture, and board-exam review students. Includes acoustic windows, private bathroom, dedicated fiber line, and quick jeepney access along National Highway.',
      address: '112 Pastor Village, Kumintang Ibaba',
      district: 'Brgy. Kumintang Ibaba, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 850,
      price: 7800,
      deposit: 7800,
      leaseTerms: '1 month advance, 1 month deposit · 1-yr lease',
      capacity: 1,
      totalRooms: 5,
      availableRooms: 1,
      gender: 'Female Only',
      curfew: 'No curfew',
      lat: 13.7782,
      lng: 121.0764,
      status: 'approved',
      rejection: '',
      featured: 0,
      images: [imgStudio, imgApartment],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        '24/7 CCTV & Gate Security',
        'Air Conditioning',
        'Private CR / Bathroom',
        'Backup Power Generator',
      ],
    },
    {
      landlordId: landlord1Id,
      title: 'Gulod Labac Annex Boarding House',
      type: 'Boarding House',
      description:
        'Newly renovated twin-room boarding house along P. Herrera Extension with easy tricycle access to BatSU Alangilan. Features sturdy double-deck beds, individual study desks, ventilated sampayan/drying deck, and live-in caretaker.',
      address: '42 P. Herrera Extension',
      district: 'Brgy. Gulod Labac, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 740,
      price: 3400,
      deposit: 3400,
      leaseTerms: '1 month advance, 1 month deposit',
      capacity: 2,
      totalRooms: 8,
      availableRooms: 8,
      gender: 'Any',
      curfew: '10:30 PM gate lock',
      lat: 13.7810,
      lng: 121.0795,
      status: 'pending',
      rejection: '',
      featured: 0,
      images: [imgShared, imgFacade],
      amenities: [
        'High-Speed Fiber Wi-Fi',
        '24/7 CCTV & Gate Security',
        'Laundry & Drying Area',
        'Shared Kitchen / Cooking Allowed',
      ],
    },
    {
      landlordId: landlord2Id,
      title: 'Grand Terminal Budget Bedspace',
      type: 'Bedspace',
      description:
        'Economical six-bed shared room near Batangas City Grand Terminal for students commuting home on weekends.',
      address: '8 Diversion Road Alley',
      district: 'Brgy. Alangilan, Batangas City',
      university: 'Batangas State University – Alangilan Campus',
      distance: 950,
      price: 2200,
      deposit: 2200,
      leaseTerms: '1 month advance, 1 month deposit',
      capacity: 6,
      totalRooms: 3,
      availableRooms: 3,
      gender: 'Male Only',
      curfew: '10:00 PM curfew',
      lat: 13.7888,
      lng: 121.0695,
      status: 'rejected',
      rejection:
        'Missing fire exit clearance details and interior photos show fewer study desks than the listed 6-person capacity.',
      featured: 0,
      images: [imgFacade],
      amenities: ['High-Speed Fiber Wi-Fi', 'Water Included (Sub-metered Electric)'],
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
      prop.leaseTerms,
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
  db.prepare('INSERT INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(
    student1Id,
    insertedPropIds[0]
  );
  db.prepare('INSERT INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(
    student1Id,
    insertedPropIds[1]
  );
  db.prepare('INSERT INTO saved_properties (student_id, property_id) VALUES (?, ?)').run(
    student2Id,
    insertedPropIds[3]
  );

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
    'Would like to inspect a twin-share room on the 2nd floor with my mother.',
    'completed',
    'Welcome! Looking forward to showing you Room 204 near the Golden Country gate.'
  );
  insertAppointment.run(
    insertedPropIds[1],
    student1Id,
    landlord2Id,
    '2026-12-02',
    '02:30 PM',
    'Interested in a solo studio unit for the second semester at BatSU Alangilan.',
    'accepted',
    'Confirmed for 2:30 PM at the Phase 2 reception desk.'
  );
  insertAppointment.run(
    insertedPropIds[3],
    student2Id,
    landlord2Id,
    '2026-12-04',
    '11:00 AM',
    'Checking availability for two Mechanical Engineering classmates.',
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
    'Inquiry on water, electric sub-meter, and Wi-Fi',
    'Good day Ma’am Marites! Are water and fiber Wi-Fi already included in the ₱3,800 monthly rent, and how is electricity billed per room?',
    1
  );
  insertMsg.run(
    insertedPropIds[0],
    landlord1Id,
    student1Id,
    student1Id,
    landlord1Id,
    'Re: Inquiry on water, electric sub-meter, and Wi-Fi',
    'Hi Bianca! Yes, water and 200 Mbps fiber Wi-Fi are included in ₱3,800/month. Each room has its own Meralco electric sub-meter so roommates only split their actual kWh usage.',
    0
  );
  insertMsg.run(
    insertedPropIds[3],
    student2Id,
    landlord2Id,
    student2Id,
    landlord2Id,
    'Move-in schedule for 2nd semester',
    'Good day Sir Rodelio! Can we reserve two adjacent beds in Spartan Ridge Twin-Share starting January 12?',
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
    'Stayed here during my 2nd year at BatSU Alangilan. Super convenient 3-minute walk to the gate, quiet study area during midterm and finals week, and Ate Marites is very responsive.',
    1
  );
  insertReview.run(
    insertedPropIds[1],
    student2Id,
    5,
    'Reliable fiber internet for online submissions and clean rooms. The backup generator is a lifesaver whenever there is a scheduled power interruption in Batangas City.',
    1
  );
  insertReview.run(
    insertedPropIds[2],
    student1Id,
    4,
    'Spacious loft pad with cooking area and very easy jeepney ride along National Highway. Slightly pricier than regular boarding houses, but worth it if sharing with a roommate.',
    0
  );
  insertReview.run(
    insertedPropIds[3],
    student2Id,
    4,
    'Great value at ₱3,200/month near Golden Country Homes. Common kitchen is always tidy and neighbors are mostly BatSU engineering students.',
    1
  );

  // Seed one open report for admin moderation showcase
  db.prepare(`
    INSERT INTO reports (property_id, reporter_id, reason, details, status)
    VALUES (?, ?, ?, ?, 'open')
  `).run(
    insertedPropIds[4],
    student2Id,
    'Outdated room availability count',
    'Dropped by the Balagtas front desk yesterday and the caretaker said only 4 slots remain instead of 6.',
    'open'
  );
}
