import { Router } from "express";
import { requireAuth } from "../auth.js";
import { creditScore } from "../credit.js";
import { notify, notifyRole } from "../notify.js";
import { NOW } from "../sql.js";

const toJson = ({ score_snapshot, ...row }) => ({ ...row, credit: JSON.parse(score_snapshot) });

export default function creditRoutes(db) {
  const r = Router();
  const byId = (d, id) => d.get("SELECT * FROM loan_applications WHERE id = ?", id);

  r.get("/score", requireAuth(db, "farmer"), async (req, res) => res.json(await creditScore(db, req.user)));

  // Farmers see their own applications. Lenders see all, each one shared with the farmer's consent.
  r.get("/applications", requireAuth(db, "farmer", "lender"), async (req, res) => {
    const isLender = req.user.role === "lender";
    const rows = await db.all(
      `SELECT a.*, u.name AS farmer_name, u.district FROM loan_applications a
       JOIN users u ON u.id = a.farmer_id
       WHERE ?::int = 1 OR a.farmer_id = ?
       ORDER BY a.id DESC`,
      isLender ? 1 : 0, req.user.id
    );
    res.json({ applications: rows.map(toJson) });
  });

  r.post("/applications", requireAuth(db, "farmer"), async (req, res) => {
    const { amount, purpose, consent } = req.body ?? {};
    if (consent !== true) return res.status(400).json({ error: "Consent to share your score with lenders is required" });
    if (!Number.isInteger(amount) || amount <= 0) return res.status(400).json({ error: "amount must be a positive whole number" });
    if (typeof purpose !== "string" || !purpose.trim() || purpose.length > 200) {
      return res.status(400).json({ error: "purpose is required (up to 200 characters)" });
    }
    const credit = await creditScore(db, req.user);
    if (amount > credit.maxLoan) {
      return res.status(422).json({ error: "Amount is above your eligibility", maxLoan: credit.maxLoan });
    }
    // Lock the farmer's row so two simultaneous requests cannot both pass the "one pending application" check.
    const out = await db.tx(async (t) => {
      await t.get("SELECT id FROM users WHERE id = ? FOR UPDATE", req.user.id);
      if (await t.get("SELECT 1 AS x FROM loan_applications WHERE farmer_id = ? AND status = 'pending'", req.user.id)) {
        return { status: 409, body: { error: "You already have a pending application" } };
      }
      const { id } = await t.get("INSERT INTO loan_applications (farmer_id, amount, purpose, score_snapshot) VALUES (?, ?, ?, ?) RETURNING id", req.user.id, amount, purpose.trim(), JSON.stringify(credit));
      await notifyRole(t, "lender", "loan_new", { id, amount, name: req.user.name });
      return { status: 201, body: { application: toJson(await byId(t, id)) } };
    });
    res.status(out.status).json(out.body);
  });

  r.patch("/applications/:id", requireAuth(db, "lender"), async (req, res) => {
    const { status } = req.body ?? {};
    if (!["approved", "declined"].includes(status)) return res.status(400).json({ error: "status must be approved or declined" });
    const id = /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null;
    // The UPDATE only matches a still-pending row, so two lenders cannot both decide the same application.
    const out = await db.tx(async (t) => {
      const info = id == null ? { changes: 0 } : await t.run(
        `UPDATE loan_applications SET status = ?, decided_by = ?, decided_at = ${NOW}
         WHERE id = ? AND status = 'pending'`,
        status, req.user.id, id
      );
      if (!info.changes) return { status: 404, body: { error: "No pending application with that id" } };
      const decided = await byId(t, id);
      await notify(t, decided.farmer_id, "loan_decided", { id: decided.id, status, amount: decided.amount });
      return { status: 200, body: { application: toJson(decided) } };
    });
    res.status(out.status).json(out.body);
  });

  return r;
}
