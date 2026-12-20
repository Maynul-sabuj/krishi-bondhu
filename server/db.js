// Postgres database. Production uses Supabase (set DATABASE_URL); local development and the tests use PGlite,
// a real Postgres that runs inside Node, so no database server is needed.
//
//   db.get(sql, ...params)   one row or undefined       db.all(sql, ...params)  array of rows
//   db.run(sql, ...params)   { changes }                db.exec(sql)            no parameters, several statements
//   db.prepare(sql)          { get, all, run } bound to the same sql
//   db.tx(async (t) => ...)  runs in one transaction; t has the same methods. Throw to roll back.
// Write `?` for parameters (converted to $1, $2 ...). To get a new row's id use `INSERT ... RETURNING id`.
import pg from "pg";
import { mkdirSync } from "node:fs";
import { COURSES } from "./courses.js";
import { parseVideoList } from "./videos.js";
import { NOW } from "./sql.js";

// bigint and numeric arrive as strings by default; every number here fits in a double.
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1700, Number);

// "?" -> "$1", "$2" ... (skips quoted text)
export function toPg(sql) {
  let n = 0, out = "", quote = false;
  for (const ch of sql) {
    if (ch === "'") quote = !quote;
    out += ch === "?" && !quote ? `$${++n}` : ch;
  }
  return out;
}

function api(run) {
  const q = async (sql, params) => run(toPg(sql), params);
  const db = {
    get: async (sql, ...p) => (await q(sql, p)).rows[0],
    all: async (sql, ...p) => (await q(sql, p)).rows,
    run: async (sql, ...p) => ({ changes: (await q(sql, p)).changes }),
    exec: async (sql) => { await run(sql, undefined, true); },
  };
  db.prepare = (sql) => ({ get: (...p) => db.get(sql, ...p), all: (...p) => db.all(sql, ...p), run: (...p) => db.run(sql, ...p) });
  return db;
}

async function connect(target, schema) {
  if (/^postgres(ql)?:\/\//.test(target)) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(target);
    const pool = new pg.Pool({
      connectionString: target, max: Number(process.env.DB_POOL_MAX) || 5,
      ssl: local ? false : { rejectUnauthorized: false }, // Supabase requires TLS
      ...(schema && { options: `-c search_path=${schema}` }), // tests: one private schema per database
    });
    pool.on("error", (e) => console.error("database pool:", e.message));
    const wrap = (c) => async (sql, params, script) => {
      const r = script ? await c.query(sql) : await c.query(sql, params);
      return { rows: r.rows ?? [], changes: r.rowCount ?? 0 };
    };
    const db = api(wrap(pool));
    db.tx = async (fn) => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const out = await fn(api(wrap(c)));
        await c.query("COMMIT");
        return out;
      } catch (e) {
        await c.query("ROLLBACK").catch(() => {});
        throw e;
      } finally { c.release(); }
    };
    db.close = () => pool.end();
    db.kind = "postgres";
    return db;
  }
  const { PGlite } = await import("@electric-sql/pglite"); // loaded only when needed, so production does not pay for it
  if (target !== ":memory:") mkdirSync(target, { recursive: true });
  const lite = new PGlite(target === ":memory:" ? undefined : target, { parsers: { 20: Number } });
  const wrap = (c) => async (sql, params, script) => {
    if (script) { await c.exec(sql); return { rows: [], changes: 0 }; }
    const r = await c.query(sql, params);
    // PGlite hands numeric columns back as strings (its parser option does not cover them), so convert here.
    const numeric = (r.fields ?? []).filter((f) => f.dataTypeID === 1700).map((f) => f.name);
    if (numeric.length) for (const row of r.rows) for (const k of numeric) if (row[k] != null) row[k] = Number(row[k]);
    return { rows: r.rows, changes: r.affectedRows ?? 0 };
  };
  const db = api(wrap(lite));
  db.tx = (fn) => lite.transaction((tx) => fn(api(wrap(tx))));
  db.close = () => lite.close();
  db.kind = "pglite";
  return db;
}

// openDb(): DATABASE_URL (Supabase) if set, else a local PGlite folder (DB_FILE, default server/data/pglite).
// openDb(":memory:") gives a throwaway database for tests.
// With TEST_DATABASE_URL set, openDb(":memory:") makes a private schema in that Postgres instead (to run the tests
// against a real server).
export async function openDb(target = process.env.DATABASE_URL || process.env.DB_FILE || "server/data/pglite") {
  let schema;
  if (target === ":memory:" && process.env.TEST_DATABASE_URL) {
    schema = `t_${process.pid}_${Date.now().toString(36)}`;
    const admin = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await admin.connect(); await admin.query(`CREATE SCHEMA ${schema}`); await admin.end();
    target = process.env.TEST_DATABASE_URL;
  }
  const db = await connect(target, schema);
  await db.exec(SCHEMA);
  // Supabase exposes the public schema through its Data API. Row level security with no policies means the
  // public (anon) key can read nothing; this server connects as the database owner, which is not affected.
  await db.exec(`DO $$ DECLARE t text; BEGIN
    FOR t IN SELECT c.relname FROM pg_class c WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity LOOP
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    END LOOP; END $$;`);
  // Course content is static, so it is (re)loaded on every start.
  for (const c of COURSES) {
    await db.run(
      "INSERT INTO courses (id, cat, title_bn, title_en, level_bn, level_en, lessons, mins, by_bn, by_en, emoji) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (id) DO NOTHING",
      c.id, c.cat, c.title_bn, c.title_en, c.level_bn, c.level_en, c.lessons, c.mins, c.by_bn, c.by_en, c.emoji
    );
    // Starter videos go in only while a course has none, so an admin's own list is never overwritten.
    const { videos } = parseVideoList(c.videos ?? []);
    if (videos?.length) await db.run("UPDATE courses SET videos = ?, lessons = ? WHERE id = ? AND videos = '[]'", JSON.stringify(videos), videos.length, c.id);
  }
  return db;
}

const SCHEMA = `

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  gender TEXT,
  district TEXT,
  role TEXT NOT NULL CHECK (role IN ('farmer','buyer','worker','expert','lender','admin')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);

-- Lenders cannot sign up directly: they apply here and an admin approves (which creates the lender account).
CREATE TABLE IF NOT EXISTS lender_applications (
  id SERIAL PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  org_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  license_no TEXT NOT NULL,
  place TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  decided_at TEXT
);

-- Photos are stored as base64 text and served by /api/images; one per listing or auction.
CREATE TABLE IF NOT EXISTS product_images (
  kind TEXT NOT NULL CHECK (kind IN ('listing','auction')),
  ref_id INTEGER NOT NULL,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  PRIMARY KEY (kind, ref_id)
);
-- An expert's proof of qualification. Private: only the expert and admins can open it.
CREATE TABLE IF NOT EXISTS expert_certificates (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);

CREATE TABLE IF NOT EXISTS otps (
  phone TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sms_log (
  id SERIAL PRIMARY KEY,
  phone TEXT NOT NULL,
  ip TEXT,
  ok INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_sms_phone ON sms_log(phone, id);

CREATE TABLE IF NOT EXISTS doctor_scans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL DEFAULT 'scan',
  ok INTEGER NOT NULL,
  crop TEXT,
  disease TEXT,
  confidence INTEGER,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_doctor_user ON doctor_scans(user_id, id);

CREATE TABLE IF NOT EXISTS listings (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  crop_bn TEXT NOT NULL,
  crop_en TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('A','B','C')),
  qty DOUBLE PRECISION NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  price DOUBLE PRECISION NOT NULL CHECK (price > 0),
  district TEXT,
  harvest_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','closed')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);

CREATE TABLE IF NOT EXISTS buyer_requests (
  id SERIAL PRIMARY KEY,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  crop_en TEXT NOT NULL,
  qty DOUBLE PRECISION NOT NULL,
  unit TEXT NOT NULL DEFAULT 'kg',
  offer_price DOUBLE PRECISION NOT NULL,
  needed_by TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','fulfilled','closed')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS request_offers (
  id SERIAL PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES buyer_requests(id),
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  qty DOUBLE PRECISION NOT NULL CHECK (qty > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_offers_request ON request_offers(request_id);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  qty DOUBLE PRECISION NOT NULL CHECK (qty > 0),
  amount DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed','paid_escrow','in_transit','delivered','released','cancelled')),
  cancelled_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK (kind IN ('charge','payout','refund')),
  user_id INTEGER NOT NULL REFERENCES users(id), -- who pays (charge) or receives (payout, refund)
  amount DOUBLE PRECISION NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'bkash',
  msisdn TEXT NOT NULL,                          -- masked, e.g. 017****0001
  status TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated','completed','failed','expired')),
  trx_id TEXT UNIQUE,
  otp_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id);

CREATE TABLE IF NOT EXISTS market_prices (
  id SERIAL PRIMARY KEY,
  crop_en TEXT NOT NULL,
  district TEXT,
  price DOUBLE PRECISION NOT NULL,
  observed_on TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id)  -- who produced the observation (a listing or a finished sale); NULL for imported data
);
ALTER TABLE market_prices ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id);
CREATE TABLE IF NOT EXISTS loan_applications (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  purpose TEXT NOT NULL,
  score_snapshot TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  decided_by INTEGER REFERENCES users(id),
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS auctions (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  crop_bn TEXT NOT NULL,
  crop_en TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('A','B','C')),
  qty DOUBLE PRECISION NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  start_price DOUBLE PRECISION NOT NULL CHECK (start_price > 0),
  reserve_price DOUBLE PRECISION NOT NULL,
  step DOUBLE PRECISION NOT NULL CHECK (step > 0),
  ends_at BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live','sold','unsold')),
  order_id INTEGER REFERENCES orders(id),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS bids (
  id SERIAL PRIMARY KEY,
  auction_id INTEGER NOT NULL REFERENCES auctions(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  amount DOUBLE PRECISION NOT NULL CHECK (amount > 0),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS worker_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  wage INTEGER NOT NULL DEFAULT 600 CHECK (wage BETWEEN 100 AND 5000),
  skills TEXT NOT NULL DEFAULT '[]',
  available INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS hire_requests (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  worker_id INTEGER NOT NULL REFERENCES users(id),
  skill INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  days INTEGER NOT NULL CHECK (days > 0),
  wage INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled','completed')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS expert_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  field TEXT NOT NULL DEFAULT 'General agronomy',
  verified INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS consultations (
  id SERIAL PRIMARY KEY,
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  expert_id INTEGER NOT NULL REFERENCES users(id),
  crop TEXT NOT NULL,
  question TEXT NOT NULL,
  reply TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered')),
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  answered_at TEXT
);
CREATE TABLE IF NOT EXISTS warehouses (
  id SERIAL PRIMARY KEY,
  name_bn TEXT NOT NULL, name_en TEXT NOT NULL,
  place_bn TEXT NOT NULL, place_en TEXT NOT NULL,
  owner_bn TEXT NOT NULL, owner_en TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('dry','cold')),
  cap DOUBLE PRECISION NOT NULL CHECK (cap > 0),
  per_ton_month INTEGER NOT NULL CHECK (per_ton_month > 0),
  feats TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS warehouse_bookings (
  id SERIAL PRIMARY KEY,
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  farmer_id INTEGER NOT NULL REFERENCES users(id),
  tons DOUBLE PRECISION NOT NULL CHECK (tons > 0),
  months INTEGER NOT NULL CHECK (months BETWEEN 1 AND 12),
  rent DOUBLE PRECISION NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled')),
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS community_posts (
  id SERIAL PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES users(id),
  tag TEXT NOT NULL CHECK (tag IN ('question','success','market')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS community_replies (
  id SERIAL PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES community_posts(id),
  author_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE IF NOT EXISTS community_likes (
  post_id INTEGER NOT NULL REFERENCES community_posts(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  params TEXT NOT NULL DEFAULT '{}',
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id);
CREATE TABLE IF NOT EXISTS ratings (
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('order','hire','consult')),
  ref_id INTEGER NOT NULL,
  rater_id INTEGER NOT NULL REFERENCES users(id),
  ratee_id INTEGER NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  UNIQUE (kind, ref_id)
);
CREATE TABLE IF NOT EXISTS farmer_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  village TEXT,
  land_acres DOUBLE PRECISION CHECK (land_acres IS NULL OR (land_acres >= 0 AND land_acres <= 10000)),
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
  emoji TEXT NOT NULL,
  videos TEXT NOT NULL DEFAULT '[]'  -- JSON list of {title, kind, src}: one video per lesson, set by an admin
);
ALTER TABLE courses ADD COLUMN IF NOT EXISTS videos TEXT NOT NULL DEFAULT '[]';
CREATE TABLE IF NOT EXISTS course_progress (
  user_id INTEGER NOT NULL REFERENCES users(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  lessons_done INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (${NOW}),
  PRIMARY KEY (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_ratings_ratee ON ratings(ratee_id);
CREATE INDEX IF NOT EXISTS idx_prices_crop ON market_prices(crop_en, observed_on);
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status, crop_en);
`;
