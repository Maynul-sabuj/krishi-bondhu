// Farm assistant: answers questions about the farmer's own data (prices, credit, orders, stock, weather).
// It is keyword-based, not a language model. Anything it cannot answer returns intent null,
// and the app falls back to its pre-written sample answers (disease advice).
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { creditScore, MIN_SALES_FOR_LOAN } from "../credit.js";
import { AVAILABLE_SQL } from "./orders.js";
import { getForecast } from "../weather.js";
import { agoDay } from "../sql.js";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bnNum = (v) => String(v).replace(/\d/g, (d) => BN_DIGITS[d]);
const taka = (v) => ({ bn: `৳${bnNum(Math.round(v).toLocaleString("en-US"))}`, en: `৳${Math.round(v).toLocaleString("en-US")}` });
const num = (v) => ({ bn: bnNum(v), en: String(v) });
const UNIT = { kg: ["কেজি", "kg"], pcs: ["পিস", "pcs"], maund: ["মণ", "maund"] };
const unit = (u) => UNIT[u] ?? [u, u];

// Crops with market prices. Crops found in listings are added at request time.
const MARKET_CROPS = [
  { en: "Tomato", bn: "টমেটো", alias: ["tomato", "টমেটো"] },
  { en: "Brinjal", bn: "বেগুন", alias: ["brinjal", "eggplant", "বেগুন"] },
  { en: "Potato", bn: "আলু", alias: ["potato", "আলু"] },
  { en: "Green chilli", bn: "কাঁচা মরিচ", alias: ["chilli", "chili", "মরিচ"] },
];

const KEYS = {
  loan: ["ঋণ", "লোন", "loan", "credit", "score", "স্কোর"],
  orders: ["অর্ডার", "order", "delivery", "ডেলিভারি"],
  weather: ["বৃষ্টি", "আবহাওয়া", "rain", "weather", "forecast"],
  stock: ["তালিকা", "listing", "stock", "মজুত", "আমার ফসল", "my crop"],
  price: ["দাম", "price"],
};
const has = (low, words) => words.some((w) => low.includes(w));

export default function assistantRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  const findCrop = async (low) => {
    const own = (await db.all("SELECT DISTINCT crop_en, crop_bn FROM listings")).map((c) => ({ en: c.crop_en, bn: c.crop_bn, alias: [c.crop_en.toLowerCase(), c.crop_bn] }));
    return [...MARKET_CROPS, ...own].find((c) => has(low, c.alias));
  };

  const price = async (user, low) => {
    const crop = await findCrop(low);
    const latest = db.prepare("SELECT price FROM market_prices WHERE crop_en = ? ORDER BY observed_on DESC, id DESC LIMIT 1");
    const range = db.prepare(`SELECT MIN(price) AS lo, MAX(price) AS hi FROM market_prices WHERE crop_en = ? AND observed_on >= ${agoDay("30 days")}`);
    if (!crop) {
      const rows = (await Promise.all(MARKET_CROPS.map(async (c) => ({ c, p: await latest.get(c.en) })))).filter((x) => x.p);
      if (!rows.length) return { bn: "এখনও কোনো বাজারদর নেই।", en: "No market prices yet." };
      return {
        bn: `সর্বশেষ বাজারদর (নমুনা তথ্য, ঢাকা):\n${rows.map((x) => `• ${x.c.bn}: ${taka(x.p.price).bn}/কেজি`).join("\n")}\n\nকোনো ফসলের নাম লিখলে বিস্তারিত বলব।`,
        en: `Latest market prices (sample data, Dhaka):\n${rows.map((x) => `• ${x.c.en}: ${taka(x.p.price).en}/kg`).join("\n")}\n\nName a crop and I'll give details.`,
      };
    }
    const p = await latest.get(crop.en);
    const rg = await range.get(crop.en);
    const others = await db.get(
      `SELECT COUNT(*) AS n, ROUND(AVG(l.price)::numeric, 1) AS avg FROM listings l
       WHERE l.status = 'active' AND l.unit = 'kg' AND LOWER(l.crop_en) = LOWER(?) AND l.farmer_id != ? AND ${AVAILABLE_SQL} > 0`
    , crop.en, user.id);
    const mine = await db.get("SELECT price, unit FROM listings WHERE status = 'active' AND farmer_id = ? AND LOWER(crop_en) = LOWER(?) ORDER BY id DESC LIMIT 1", user.id, crop.en);
    const bn = [`**${crop.bn}**`], en = [`**${crop.en}**`];
    if (p) {
      bn.push(`বাজারদর (নমুনা তথ্য): ${taka(p.price).bn}/কেজি। গত ৩০ দিনে ${taka(rg.lo).bn} থেকে ${taka(rg.hi).bn}।`);
      en.push(`Market price (sample data): ${taka(p.price).en}/kg. Range over 30 days: ${taka(rg.lo).en} to ${taka(rg.hi).en}.`);
    } else {
      bn.push("এই ফসলের বাজারদর এখনও নেই।"); en.push("No market price for this crop yet.");
    }
    if (others.n) {
      bn.push(`প্ল্যাটফর্মে অন্য কৃষকদের ${num(others.n).bn}টি তালিকার গড় দাম ${taka(others.avg).bn}/কেজি।`);
      en.push(`${others.n} other listing${others.n > 1 ? "s" : ""} on the platform average ${taka(others.avg).en}/kg.`);
    }
    if (mine) {
      bn.push(`আপনার তালিকার দাম: ${taka(mine.price).bn}/${unit(mine.unit)[0]}।`);
      en.push(`Your listing: ${taka(mine.price).en}/${unit(mine.unit)[1]}.`);
    } else {
      bn.push("এই ফসলের কোনো সক্রিয় তালিকা আপনার নেই। **বাজার** থেকে তালিকা দিন।");
      en.push("You have no active listing for this crop. Add one in **Market**.");
    }
    return { bn: bn.join("\n"), en: en.join("\n") };
  };

  const loan = async (user) => {
    const c = await creditScore(db, user);
    const sold = c.factors.find((f) => f.key === "order_count").note;
    const weak = [...c.factors].sort((a, b) => (100 - b.value) * b.weight - (100 - a.value) * a.weight)[0];
    const app = await db.get("SELECT amount, status FROM loan_applications WHERE farmer_id = ? ORDER BY id DESC LIMIT 1", user.id);
    const bn = [`আপনার ক্রেডিট স্কোর **${num(c.score).bn} (${c.band[0]})**।`], en = [`Your credit score is **${c.score} (${c.band[1]})**.`];
    if (c.maxLoan) {
      bn.push(`আপনি জামানত ছাড়া সর্বোচ্চ **${taka(c.maxLoan).bn}** ঋণের যোগ্য। **কৃষি ক্রেডিট** থেকে আবেদন করুন।`);
      en.push(`You qualify for up to **${taka(c.maxLoan).en}** without collateral. Apply in **Krishi credit**.`);
    } else {
      bn.push(`এখনও ঋণের যোগ্য নন: ঋণের জন্য অন্তত ${num(MIN_SALES_FOR_LOAN).bn}টি সম্পন্ন বিক্রি এবং মোটামুটি স্কোর লাগে (${sold[0]})।`);
      en.push(`Not eligible yet: a loan needs at least ${MIN_SALES_FOR_LOAN} completed sales and a Fair score (${sold[1]}).`);
    }
    bn.push(`স্কোর বাড়াতে সবচেয়ে কাজে লাগবে: ${weak.label[0]} (${weak.note[0]})।`);
    en.push(`Biggest room to improve: ${weak.label[1]} (${weak.note[1]}).`);
    if (app) {
      const st = { pending: ["অপেক্ষমাণ", "pending"], approved: ["অনুমোদিত", "approved"], declined: ["বাতিল", "declined"] }[app.status];
      bn.push(`সর্বশেষ আবেদন ${taka(app.amount).bn}: ${st[0]}।`); en.push(`Latest application, ${taka(app.amount).en}: ${st[1]}.`);
    }
    return { bn: bn.join("\n"), en: en.join("\n") };
  };

  const orders = async (user) => {
    const rows = await db.all(
      `SELECT o.id, o.status, o.qty, o.amount, l.crop_bn, l.crop_en, l.unit FROM orders o JOIN listings l ON l.id = o.listing_id
       WHERE l.farmer_id = ? AND o.status NOT IN ('released','cancelled') ORDER BY o.id DESC`, user.id
    );
    const done = (await db.get("SELECT COUNT(*) AS n FROM orders o JOIN listings l ON l.id = o.listing_id WHERE l.farmer_id = ? AND o.status = 'released'", user.id)).n;
    if (!rows.length) return { bn: `এখন কোনো চলমান অর্ডার নেই। সম্পন্ন বিক্রি: ${num(done).bn}টি।`, en: `No open orders right now. Completed sales: ${done}.` };
    const toShip = rows.filter((o) => o.status === "paid_escrow");
    const bn = [`চলমান অর্ডার ${num(rows.length).bn}টি, সম্পন্ন বিক্রি ${num(done).bn}টি।`], en = [`${rows.length} open order${rows.length > 1 ? "s" : ""}, ${done} completed sale${done === 1 ? "" : "s"}.`];
    if (toShip.length) {
      bn.push(`**পাঠানোর অপেক্ষায়** (পেমেন্ট এসক্রোতে জমা):\n${toShip.slice(0, 3).map((o) => `• KB-${bnNum(o.id)} ${o.crop_bn} ${bnNum(o.qty)} ${unit(o.unit)[0]}, ${taka(o.amount).bn}`).join("\n")}`);
      en.push(`**Ready to ship** (payment is in escrow):\n${toShip.slice(0, 3).map((o) => `• KB-${o.id} ${o.crop_en} ${o.qty} ${unit(o.unit)[1]}, ${taka(o.amount).en}`).join("\n")}`);
    }
    const wait = rows.length - toShip.length;
    if (wait) { bn.push(`${num(wait).bn}টি অর্ডার পথে বা ক্রেতার পেমেন্টের অপেক্ষায়।`); en.push(`${wait} more in transit or waiting for the buyer to pay.`); }
    return { bn: bn.join("\n"), en: en.join("\n") };
  };

  const stock = async (user) => {
    const rows = await db.all(`SELECT l.crop_bn, l.crop_en, l.price, l.unit, ${AVAILABLE_SQL} AS remaining FROM listings l WHERE l.farmer_id = ? AND l.status = 'active' ORDER BY l.id DESC`, user.id);
    if (!rows.length) return { bn: "আপনার কোনো সক্রিয় তালিকা নেই। **বাজার** থেকে ফসল তালিকাভুক্ত করুন।", en: "You have no active listings. Add a crop in **Market**." };
    return {
      bn: `আপনার সক্রিয় তালিকা:\n${rows.slice(0, 6).map((x) => `• ${x.crop_bn}: ${num(x.remaining).bn} ${unit(x.unit)[0]} বাকি, ${taka(x.price).bn}/${unit(x.unit)[0]}`).join("\n")}`,
      en: `Your active listings:\n${rows.slice(0, 6).map((x) => `• ${x.crop_en}: ${x.remaining} ${unit(x.unit)[1]} left at ${taka(x.price).en}/${unit(x.unit)[1]}`).join("\n")}`,
    };
  };

  const DAY = (d, lang) => new Date(`${d}T00:00:00`).toLocaleDateString(lang, { weekday: "long" });
  const weather = async (user) => {
    const w = await getForecast(user.district);
    if (!w) return { bn: "আবহাওয়ার তথ্য এখন পাওয়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।", en: "The weather service is not reachable right now. Please try again later." };
    const wet = w.days.filter((d) => d.rain >= 50);
    const bn = [`**${w.district}**: এখন ${num(w.current.temp).bn}°C। আগামী ৭ দিনে ${wet.length ? `${num(wet.length).bn} দিন বৃষ্টির সম্ভাবনা ৫০% বা বেশি` : "বৃষ্টির সম্ভাবনা কম"}।`];
    const en = [`**${w.district}**: ${w.current.temp}°C now. Over the next 7 days, ${wet.length ? `${wet.length} day${wet.length > 1 ? "s have" : " has"} a 50%+ chance of rain` : "rain looks unlikely"}.`];
    if (w.alert) {
      bn.push(`⚠️ **${DAY(w.alert.date, "bn-BD")}** ভারী বৃষ্টির সম্ভাবনা (${num(w.alert.prob).bn}%, ${num(w.alert.mm).bn} মিমি)। পাকা ফসল আগে তুলুন এবং জমির নালা পরিষ্কার রাখুন।`);
      en.push(`⚠️ Heavy rain likely on **${DAY(w.alert.date, "en-GB")}** (${w.alert.prob}%, ${w.alert.mm} mm). Harvest ripe crops early and keep field drains clear.`);
    }
    bn.push("সূত্র: Open-Meteo"); en.push("Source: Open-Meteo");
    return { bn: bn.join("\n"), en: en.join("\n") };
  };

  r.post("/", async (req, res) => {
    const message = req.body?.message;
    if (typeof message !== "string" || !message.trim() || message.length > 300) return res.status(400).json({ error: "message is required (up to 300 characters)" });
    const low = message.toLowerCase();
    const intent = has(low, KEYS.loan) ? "credit" : has(low, KEYS.weather) ? "weather" : has(low, KEYS.orders) ? "orders" : has(low, KEYS.stock) ? "stock" : has(low, KEYS.price) ? "price" : null;
    if (!intent) return res.json({ intent: null });
    const build = { credit: loan, orders, stock, weather, price: (u) => price(u, low) }[intent];
    res.json({ intent, reply: await build(req.user) });
  });

  return r;
}
