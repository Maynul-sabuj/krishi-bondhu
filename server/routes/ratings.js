// Star ratings (1 to 5), one per finished order, hire or expert answer, given by the paying or asking side.
import { Router } from "express";
import { requireAuth } from "../auth.js";

// What each kind of rating needs: the record, who may rate it, who is rated, and which state it must be in.
const KINDS = {
  order: {
    find: (db, id) => db.get("SELECT o.status, o.buyer_id AS rater, l.farmer_id AS ratee FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.id = ?", id),
    done: "released",
  },
  hire: {
    find: (db, id) => db.get("SELECT status, farmer_id AS rater, worker_id AS ratee FROM hire_requests WHERE id = ?", id),
    done: "completed",
  },
  consult: {
    find: (db, id) => db.get("SELECT status, farmer_id AS rater, expert_id AS ratee FROM consultations WHERE id = ?", id),
    done: "answered",
  },
};

export default function ratingRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "buyer"));

  // Which of your finished items you have already rated.
  r.get("/mine", async (req, res) => {
    res.json({ ratings: await db.all("SELECT kind, ref_id, stars FROM ratings WHERE rater_id = ?", req.user.id) });
  });

  r.post("/", async (req, res) => {
    const { kind, ref_id, stars } = req.body ?? {};
    const rule = Object.hasOwn(KINDS, kind) ? KINDS[kind] : null;
    if (!rule || !Number.isInteger(ref_id)) return res.status(400).json({ error: "kind and ref_id are required" });
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: "stars must be a whole number from 1 to 5" });
    const item = ref_id > 0 && ref_id <= 2147483647 ? await rule.find(db, ref_id) : null;
    if (!item || item.rater !== req.user.id) return res.status(404).json({ error: "Nothing to rate" });
    if (item.status !== rule.done) return res.status(409).json({ error: "You can rate this once it is finished" });
    // UNIQUE (kind, ref_id) makes "one rating per item" race-safe: a concurrent duplicate inserts nothing.
    const ins = await db.run(
      "INSERT INTO ratings (kind, ref_id, rater_id, ratee_id, stars) VALUES (?, ?, ?, ?, ?) ON CONFLICT (kind, ref_id) DO NOTHING",
      kind, ref_id, req.user.id, item.ratee, stars
    );
    if (!ins.changes) return res.status(409).json({ error: "You have already rated this" });
    res.status(201).json({ kind, ref_id, stars });
  });

  return r;
}
