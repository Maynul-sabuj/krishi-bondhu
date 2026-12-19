// Seeds demo users, listings and 30 days of synthetic market prices.
// Prices are illustrative, to be replaced by real DAM (Dept. of Agricultural Marketing) data on Day 3.
import { addMoney } from "./payments.js";
import { shift, shiftDay } from "./sql.js";

// Runs in one transaction, so a crash half way never leaves a half-seeded database.
export async function seed(database) {
  if ((await database.get("SELECT COUNT(*) AS n FROM users")).n > 0) return false;
  return database.tx(fill);
}

async function fill(db) {
  const addUser = async (...v) => (await db.get("INSERT INTO users (phone, name, gender, district, role) VALUES (?, ?, ?, ?, ?) RETURNING id", ...v)).id;
  const rahim = await addUser("01711000001", "Rahim Uddin", "male", "Jhenaidah", "farmer");
  const salma = await addUser("01711000002", "Salma Begum", "female", "Jashore", "farmer");
  await addUser("01811000003", "Shwapno Supershop (Khulna)", null, "Khulna", "buyer");

  const addL = (...v) => db.run("INSERT INTO listings (farmer_id, crop_bn, crop_en, grade, qty, unit, price, district) VALUES (?,?,?,?,?,?,?,?)", ...v);
  await addL(rahim, "টমেটো", "Tomato", "A", 450, "kg", 26, "Jhenaidah");
  await addL(salma, "বেগুন", "Brinjal", "A", 300, "kg", 31, "Jashore");

  const karim = await addUser("01611000005", "Abdul Karim", "male", "Jashore", "worker");
  const jashim = await addUser("01611000006", "Md. Jashim", "male", "Jhenaidah", "worker");
  const addWorker = (...v) => db.run("INSERT INTO worker_profiles (user_id, wage, skills, available) VALUES (?, ?, ?, ?)", ...v);
  await addWorker(karim, 600, "[0,2,3]", 1);
  await addWorker(jashim, 550, "[1,4,5]", 1);
  const tanzila = await addUser("01511000007", "Tanzila Rahman", "female", "Jhenaidah", "expert");
  await db.run("INSERT INTO expert_profiles (user_id, field, verified) VALUES (?, ?, 1)", tanzila, "Plant pathology");
  // Demo warehouses (illustrative, not real businesses).
  const addW = (...v) => db.run("INSERT INTO warehouses (name_bn, name_en, place_bn, place_en, owner_bn, owner_en, type, cap, per_ton_month, feats) VALUES (?,?,?,?,?,?,?,?,?,?)", ...v);
  await addW("রহমান কৃষি গুদাম", "Rahman Agri Warehouse", "যশোর", "Jashore", "আব্দুর রহমান", "Abdur Rahman", "dry", 100, 450, JSON.stringify([["২৪/৭ নিরাপত্তা", "24/7 security"], ["সিসিটিভি", "CCTV"], ["কীটপতঙ্গ নিয়ন্ত্রণ", "Pest control"]]));
  await addW("নর্থ বেঙ্গল কোল্ড স্টোরেজ", "North Bengal Cold Storage", "বগুড়া", "Bogura", "মো. কামাল", "Md. Kamal", "cold", 500, 1200, JSON.stringify([["২–৪°C তাপমাত্রা", "2–4°C"], ["জেনারেটর ব্যাকআপ", "Generator backup"], ["বীমা", "Insured"]]));
  await addW("সবজি কোল্ড চেইন হাব", "Vegetable Cold Chain Hub", "ঝিনাইদহ", "Jhenaidah", "কৃষক সমবায়", "Farmers' co-op", "cold", 60, 1400, JSON.stringify([["৪–৮°C সবজি কক্ষ", "4–8°C veg room"], ["শেয়ার্ড ভ্যান", "Shared van pickup"]]));
  await addUser("01911000004", "BRAC Microfinance (Jhenaidah)", null, "Jhenaidah", "lender");
  // Admin: set ADMIN_PHONE before the first start to use your own number.
  await addUser(process.env.ADMIN_PHONE || "01999000000", "Krishi Bondhu Admin", null, "Jhenaidah", "admin");

  // Demo sales history for Rahim, so the credit score has something to read.
  const sold = (await db.get(
    `INSERT INTO listings (farmer_id, crop_bn, crop_en, grade, qty, unit, price, district, status) VALUES (?,?,?,?,?,?,?,?,'sold') RETURNING id`,
    rahim, "আলু", "Potato", "A", 2400, "kg", 20, "Jhenaidah"
  )).id;
  const buyer = (await db.get("SELECT id FROM users WHERE phone = '01811000003'")).id;
  const addOrder = async (...v) => (await db.get(
    `INSERT INTO orders (listing_id, buyer_id, qty, amount, status, created_at) VALUES (?, ?, ?, ?, 'released', ${shift()}) RETURNING id`, ...v
  )).id;
  for (let i = 0; i < 8; i++) {
    const id = await addOrder(sold, buyer, 300, 6000, `-${i * 20} days`);
    // Matching money history: the buyer's charge and the farmer's payout.
    await addMoney(db, { orderId: id, kind: "charge", userId: buyer, amount: 6000, daysAgo: i * 20 });
    await addMoney(db, { orderId: id, kind: "payout", userId: rahim, amount: 6000, daysAgo: i * 20 });
  }
  await db.run(`UPDATE users SET created_at = ${shift()} WHERE id = ?`, "-9 months", rahim);

  const base = { Tomato: 26, Brinjal: 31, Potato: 19, "Green chilli": 95 };
  const addP = (...v) => db.run(`INSERT INTO market_prices (crop_en, district, price, observed_on) VALUES (?,?,?,${shiftDay()})`, ...v);
  for (const [crop, p] of Object.entries(base)) {
    for (let d = 0; d < 30; d++) {
      const wobble = 1 + Math.sin(d * 1.7 + crop.length) * 0.06; // deterministic, no randomness
      await addP(crop, "Dhaka", Math.round(p * wobble * 100) / 100, `-${d} days`);
    }
  }
  return true;
}
