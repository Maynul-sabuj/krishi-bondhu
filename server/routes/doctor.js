// Crop doctor: POST a plant photo, get a diagnosis from the AI model. Farmers only, limited per day to control cost.
import express, { Router } from "express";
import { requireAuth } from "../auth.js";
import { MAX_IMAGE_BYTES, ask, askLimit, dailyLimit, diagnose, doctorConfigured, doctorModel, sniffImage } from "../doctor.js";

// Tests replace this to avoid real network calls.
export const hooks = { fetchImpl: undefined };

export default function doctorRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));
  r.use(express.json({ limit: "8mb" }));

  const usedToday = db.prepare("SELECT COUNT(*) AS n FROM doctor_scans WHERE user_id = ? AND kind = 'scan' AND created_at >= datetime('now', '-1 day')");
  const askedToday = db.prepare("SELECT COUNT(*) AS n FROM doctor_scans WHERE user_id = ? AND kind = 'chat' AND created_at >= datetime('now', '-1 day')");

  // Tells the app whether the AI is available, so it can fall back to sample answers without uploading a photo.
  r.get("/status", (req, res) => {
    const used = usedToday.get(req.user.id).n;
    res.json({ configured: doctorConfigured(), limit: dailyLimit(), remaining: Math.max(0, dailyLimit() - used), ask_remaining: Math.max(0, askLimit() - askedToday.get(req.user.id).n) });
  });

  r.get("/history", (req, res) => {
    res.json(db.prepare("SELECT id, crop, disease, confidence, created_at FROM doctor_scans WHERE user_id = ? AND kind = 'scan' AND ok = 1 ORDER BY id DESC LIMIT 20").all(req.user.id));
  });

  // Free-text farm question answered by the AI (used when the data assistant has no answer).
  r.post("/ask", async (req, res) => {
    if (!doctorConfigured()) return res.status(501).json({ error: "The AI assistant is not switched on yet", code: "not_configured" });
    const { message, history } = req.body ?? {};
    if (typeof message !== "string" || !message.trim() || message.length > 500) return res.status(400).json({ error: "Write a question of up to 500 characters" });
    const past = Array.isArray(history) ? history.slice(-6).filter((h) => h && typeof h.text === "string" && h.text).map((h) => ({ me: h.me === true, text: h.text.slice(0, 500) })) : [];
    if (askedToday.get(req.user.id).n >= askLimit()) return res.status(429).json({ error: "Daily question limit reached, try again tomorrow", code: "limit" });
    const row = db.prepare("INSERT INTO doctor_scans (user_id, kind, ok) VALUES (?, 'chat', 0)").run(req.user.id);
    try {
      const reply = await ask({ message: message.trim(), history: past, district: req.user.district }, hooks.fetchImpl);
      db.prepare("UPDATE doctor_scans SET ok = 1 WHERE id = ?").run(row.lastInsertRowid);
      res.json({ reply });
    } catch (e) {
      if (e?.status) return res.status(e.status).json({ error: e.message });
      console.error("farm assistant", e);
      res.status(502).json({ error: "The AI service could not be reached" });
    }
  });

  r.post("/", async (req, res) => {
    if (!doctorConfigured()) return res.status(501).json({ error: "The AI crop doctor is not switched on yet", code: "not_configured" });
    const { image, note, lang } = req.body ?? {};
    if (typeof image !== "string" || !image) return res.status(400).json({ error: "Send a photo" });
    // Accept a bare base64 string or a data URL.
    const b64 = image.replace(/^data:image\/[a-z+.-]+;base64,/i, "");
    if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) return res.status(400).json({ error: "The photo could not be read" });
    const buf = Buffer.from(b64, "base64");
    if (buf.length > MAX_IMAGE_BYTES) return res.status(413).json({ error: "The photo is too large (5 MB at most)" });
    const mediaType = sniffImage(buf);
    if (!mediaType) return res.status(400).json({ error: "Use a JPEG, PNG or WebP photo" });
    if (note != null && (typeof note !== "string" || note.length > 300)) return res.status(400).json({ error: "The note is too long (300 characters at most)" });

    if (usedToday.get(req.user.id).n >= dailyLimit()) {
      return res.status(429).json({ error: "Daily scan limit reached, try again tomorrow or ask an expert", code: "limit" });
    }
    // Count the attempt before calling out, so failures and double-clicks cannot run up cost.
    const scan = db.prepare("INSERT INTO doctor_scans (user_id, kind, ok) VALUES (?, 'scan', 0)").run(req.user.id);
    try {
      const d = await diagnose({ base64: b64, mediaType, note: note?.trim(), lang }, hooks.fetchImpl);
      if (d.is_plant && d.clear_enough) {
        db.prepare("UPDATE doctor_scans SET ok = 1, crop = ?, disease = ?, confidence = ? WHERE id = ?")
          .run(d.crop.en || null, d.healthy ? "Healthy" : d.disease.en || null, d.confidence, scan.lastInsertRowid);
      }
      res.json({ diagnosis: d, model: doctorModel() });
    } catch (e) {
      if (e?.status) return res.status(e.status).json({ error: e.message });
      console.error("crop doctor", e);
      res.status(502).json({ error: "The AI service could not be reached" });
    }
  });

  // Body-parser failures (too big, bad JSON) are the sender's mistake, not a server error.
  r.use((err, _req, res, next) => {
    if (err?.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.status === 413 ? "The photo is too large" : "Bad request" });
    next(err);
  });
  return r;
}
