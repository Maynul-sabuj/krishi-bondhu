// Star ratings (1 to 5), one per finished order, hire or expert answer, given by the paying or asking side.
import { Router } from "express";
import { requireAuth } from "../auth.js";

// What each kind of rating needs: the record, who may rate it, who is rated, and which state it must be in.
const KINDS = {
  order: {
    find: (db, id) => db.prepare("SELECT o.status, o.buyer_id AS rater, l.farmer_id AS ratee FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.id = ?").get(id),
    done: "released",
  },
  hire: {
    find: (db, id) => db.prepare("SELECT status, farmer_id AS rater, worker_id AS ratee FROM hire_requests WHERE id = ?").get(id),
    done: "completed",
  },
  consult: {
    find: (db, id) => db.prepare("SELECT status, farmer_id AS rater, expert_id AS ratee FROM consultations WHERE id = ?").get(id),
    done: "answered",
  },
};

export default function ratingRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer", "buyer"));

  // Which of your finished items you have already rated.
  r.get("/mine", (req, res) => {
    res.json({ ratings: db.prepare("SELECT kind, ref_id, stars FROM ratings WHERE rater_id = ?").all(req.user.id) });
  });

  r.post("/", (req, res) => {
    const { kind, ref_id, stars } = req.body ?? {};
    const rule = Object.hasOwn(KINDS, kind) ? KINDS[kind] : null;
    if (!rule || !Number.isInteger(ref_id)) return res.status(400).json({ error: "kind and ref_id are required" });
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: "stars must be a whole number from 1 to 5" });
    const item = rule.find(db, ref_id);
    if (!item || item.rater !== req.user.id) return res.status(404).json({ error: "Nothing to rate" });
    if (item.status !== rule.done) return res.status(409).json({ error: "You can rate this once it is finished" });
    try {
      db.prepare("INSERT INTO ratings (kind, ref_id, rater_id, ratee_id, stars) VALUES (?, ?, ?, ?, ?)").run(kind, ref_id, req.user.id, item.ratee, stars);
    } catch {
      return res.status(409).json({ error: "You have already rated this" });
    }
    res.status(201).json({ kind, ref_id, stars });
  });

  return r;
}
