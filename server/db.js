// SQLite database (Node's built-in node:sqlite, no native build needed).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { COURSES } from "./courses.js";

export function openDb(file = process.env.DB_FILE || "server/data/krishi.db") {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  // Databases created before orders had cancelled_by need the column added.
  if (!db.prepare("PRAGMA table_info(orders)").all().some((c) => c.name === "cancelled_by")) {
    db.exec("ALTER TABLE orders ADD COLUMN cancelled_by INTEGER REFERENCES users(id)");
  }
  if (!db.prepare("PRAGMA table_info(buyer_requests)").all().some((c) => c.name === "status")) {
    db.exec("ALTER TABLE buyer_requests ADD COLUMN status TEXT NOT NULL DEFAULT 'open'");
  }
  if (!db.prepare("PRAGMA table_info(doctor_scans)").all().some((c) => c.name === "kind")) {
    db.exec("ALTER TABLE doctor_scans ADD COLUMN kind TEXT NOT NULL DEFAULT 'scan'");
  }
  // Course content is static, so it is (re)loaded on every start; this also covers older databases.
  const addCourse = db.prepare(
    "INSERT OR IGNORE INTO courses (id, cat, title_bn, title_en, level_bn, level_en, lessons, mins, by_bn, by_en, emoji) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
  );
  for (const c of COURSES) addCourse.run(c.id, c.cat, c.title_bn, c.title_en, c.level_bn, c.level_en, c.lessons, c.mins, c.by_bn, c.by_en, c.emoji);
  return db;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  gender TEXT,
  district TEXT,
  role TEXT NOT NULL CHECK (role IN ('farmer','buyer','worker','expert','lender','admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS otps (
  phone TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sms_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  ip TEXT,
  ok INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sms_phone ON sms_log(phone, id);

CREATE TABLE IF NOT EXISTS doctor_scans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL DEFAULT 'scan',
  ok INTEGER NOT NULL,
  crop TEXT,
  disease TEXT,
  confidence INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_doctor_user ON doctor_scans(user_id, id);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  crop_bn TEXT NOT NULL,
  crop_en TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('A','B','C')),
  qty REAL NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  price REAL NOT NULL CHECK (price > 0),
  district TEXT,
  harvest_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS buyer_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  crop_en TEXT NOT NULL,
  qty REAL NOT NULL,
  unit TEXT NOT NULL DEFAULT 'kg',
  offer_price REAL NOT NULL,
  needed_by TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','fulfilled','closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS request_offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES buyer_requests(id),
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  qty REAL NOT NULL CHECK (qty > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_offers_request ON request_offers(request_id);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  qty REAL NOT NULL CHECK (qty > 0),
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed','paid_escrow','in_transit','delivered','released','cancelled')),
  cancelled_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK (kind IN ('charge','payout','refund')),
  user_id INTEGER NOT NULL REFERENCES users(id), -- who pays (charge) or receives (payout, refund)
  amount REAL NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'bkash',
  msisdn TEXT NOT NULL,                          -- masked, e.g. 017****0001
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated','completed','failed','expired')),
  trx_id TEXT UNIQUE,
  otp_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id);

CREATE TABLE IF NOT EXISTS market_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  crop_en TEXT NOT NULL,
  district TEXT,
  price REAL NOT NULL,
  observed_on TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loan_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  purpose TEXT NOT NULL,
  score_snapshot TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  decided_by INTEGER REFERENCES users(id),
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS auctions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  crop_bn TEXT NOT NULL,
  crop_en TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('A','B','C')),
  qty REAL NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  start_price REAL NOT NULL CHECK (start_price > 0),
  reserve_price REAL NOT NULL,
  step REAL NOT NULL CHECK (step > 0),
  ends_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live','sold','unsold')),
  order_id INTEGER REFERENCES orders(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS bids (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  auction_id INTEGER NOT NULL REFERENCES auctions(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL CHECK (amount > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS worker_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  wage INTEGER NOT NULL DEFAULT 600 CHECK (wage BETWEEN 100 AND 5000),
  skills TEXT NOT NULL DEFAULT '[]',
  available INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS hire_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  worker_id INTEGER NOT NULL REFERENCES users(id),
  skill INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  days INTEGER NOT NULL CHECK (days > 0),
  wage INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled','completed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS expert_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  field TEXT NOT NULL DEFAULT 'General agronomy',
  verified INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS consultations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  expert_id INTEGER NOT NULL REFERENCES users(id),
  crop TEXT NOT NULL,
  question TEXT NOT NULL,
  reply TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  answered_at TEXT
);
CREATE TABLE IF NOT EXISTS warehouses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_bn TEXT NOT NULL, name_en TEXT NOT NULL,
  place_bn TEXT NOT NULL, place_en TEXT NOT NULL,
  owner_bn TEXT NOT NULL, owner_en TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('dry','cold')),
  cap REAL NOT NULL CHECK (cap > 0),
  per_ton_month INTEGER NOT NULL CHECK (per_ton_month > 0),
  feats TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS warehouse_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  tons REAL NOT NULL CHECK (tons > 0),
  months INTEGER NOT NULL CHECK (months BETWEEN 1 AND 12),
  rent REAL NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS community_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id INTEGER NOT NULL REFERENCES users(id),
  tag TEXT NOT NULL CHECK (tag IN ('question','success','market')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS community_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES community_posts(id),
  author_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS community_likes (
  post_id INTEGER NOT NULL REFERENCES community_posts(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  params TEXT NOT NULL DEFAULT '{}',
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id);
CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('order','hire','consult')),
  ref_id INTEGER NOT NULL,
  rater_id INTEGER NOT NULL REFERENCES users(id),
  ratee_id INTEGER NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (kind, ref_id)
);
CREATE TABLE IF NOT EXISTS farmer_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  village TEXT,
  land_acres REAL CHECK (land_acres IS NULL OR (land_acres >= 0 AND land_acres <= 10000)),
  crops TEXT
);
CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY,
  cat INTEGER NOT NULL,
  title_bn TEXT NOT NULL, title_en TEXT NOT NULL,
  level_bn TEXT NOT NULL, level_en TEXT NOT NULL,
  lessons INTEGER NOT NULL,
  mins INTEGER NOT NULL,
  by_bn TEXT NOT NULL, by_en TEXT NOT NULL,
  emoji TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS course_progress (
  user_id INTEGER NOT NULL REFERENCES users(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  lessons_done INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_ratings_ratee ON ratings(ratee_id);
CREATE INDEX IF NOT EXISTS idx_prices_crop ON market_prices(crop_en, observed_on);
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status, crop_en);
`;
