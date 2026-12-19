// Crop doctor: POST a plant photo, get a diagnosis from the AI model. Farmers only, limited per day to control cost.
import express, { Router } from "express";
import { requireAuth } from "../auth.js";
import { ago } from "../sql.js";
import { MAX_IMAGE_BYTES, ask, askLimit, dailyLimit, diagnose, doctorConfigured, doctorModel, sniffImage } from "../doctor.js";

// Tests replace this to avoid real network calls.
export const hooks = { fetchImpl: undefined };

export default function doctorRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));
  r.use(express.json({ limit: "8mb" }));

  const countToday = (d, id, kind) => d.get(`SELECT COUNT(*) AS n FROM doctor_scans WHERE user_id = ? AND kind = ? AND created_at >= ${ago("1 day")}`, id, kind);
  const usedToday = { get: (id) => countToday(db, id, "scan") };
  const askedToday = { get: (id) => countToday(db, id, "chat") };
  // Check the daily limit and record the attempt in one step, so quick double requests cannot slip past it.
  // Returns the new row id, or null when the limit is reached.
  const reserve = (userId, kind, limit) => db.tx(async (t) => {
    await t.get("SELECT pg_advisory_xact_lock(?)", userId);
    if ((await countToday(t, userId, kind)).n >= limit) return null;
    return (await t.get("INSERT INTO doctor_scans (user_id, kind, ok) VALUES (?, ?, 0) RETURNING id", userId, kind)).id;
  });

  // Tells the app whether the AI is available, so it can fall back to sample answers without uploading a photo.
  r.get("/status", async (req, res) => {
    const used = (await usedToday.get(req.user.id)).n;
    res.json({ configured: doctorConfigured(), limit: dailyLimit(), remaining: Math.max(0, dailyLimit() - used), ask_remaining: Math.max(0, askLimit() - (await askedToday.get(req.user.id)).n) });
  });

  r.get("/history", async (req, res) => {
    res.json(await db.all("SELECT id, crop, disease, confidence, created_at FROM doctor_scans WHERE user_id = ? AND kind = 'scan' AND ok = 1 ORDER BY id DESC LIMIT 20", req.user.id));
  });

  // Free-text farm question answered by the AI (used when the data assistant has no answer).
  r.post("/ask", async (req, res) => {
    if (!doctorConfigured()) return res.status(501).json({ error: "The AI assistant is not switched on yet", code: "not_configured" });
    const { message, history } = req.body ?? {};
    if (typeof message !== "string" || !message.trim() || message.length > 500) return res.status(400).json({ error: "Write a question of up to 500 characters" });
    const past = Array.isArray(history) ? history.slice(-6).filter((h) => h && typeof h.text === "string" && h.text).map((h) => ({ me: h.me === true, text: h.text.slice(0, 500) })) : [];
    const rowId = await reserve(req.user.id, "chat", askLimit());
    if (rowId == null) return res.status(429).json({ error: "Daily question limit reached, try again tomorrow", code: "limit" });
    try {
      const reply = await ask({ message: message.trim(), history: past, district: req.user.district }, hooks.fetchImpl);
      await db.run("UPDATE doctor_scans SET ok = 1 WHERE id = ?", rowId);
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

    // Count the attempt before calling out, so failures and double-clicks cannot run up cost.
    const scanId = await reserve(req.user.id, "scan", dailyLimit());
    if (scanId == null) return res.status(429).json({ error: "Daily scan limit reached, try again tomorrow or ask an expert", code: "limit" });
    try {
      const d = await diagnose({ base64: b64, mediaType, note: note?.trim(), lang }, hooks.fetchImpl);
      if (d.is_plant && d.clear_enough) {
        await db.run("UPDATE doctor_scans SET ok = 1, crop = ?, disease = ?, confidence = ? WHERE id = ?",
          d.crop.en || null, d.healthy ? "Healthy" : d.disease.en || null, d.confidence, scanId);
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
