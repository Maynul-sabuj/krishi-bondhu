import { Router } from "express";
import { requireAuth } from "../auth.js";
import { creditScore } from "../credit.js";
import { notify, notifyRole } from "../notify.js";

const toJson = ({ score_snapshot, ...row }) => ({ ...row, credit: JSON.parse(score_snapshot) });

export default function creditRoutes(db) {
  const r = Router();
  const byId = db.prepare("SELECT * FROM loan_applications WHERE id = ?");

  r.get("/score", requireAuth(db, "farmer"), (req, res) => res.json(creditScore(db, req.user)));

  // Farmers see their own applications. Lenders see all, each one shared with the farmer's consent.
  r.get("/applications", requireAuth(db, "farmer", "lender"), (req, res) => {
    const isLender = req.user.role === "lender";
    const rows = db
      .prepare(
        `SELECT a.*, u.name AS farmer_name, u.district FROM loan_applications a
         JOIN users u ON u.id = a.farmer_id
         WHERE ? = 1 OR a.farmer_id = ?
         ORDER BY a.id DESC`
      )
      .all(isLender ? 1 : 0, req.user.id);
    res.json({ applications: rows.map(toJson) });
  });

  r.post("/applications", requireAuth(db, "farmer"), (req, res) => {
    const { amount, purpose, consent } = req.body ?? {};
    if (consent !== true) return res.status(400).json({ error: "Consent to share your score with lenders is required" });
    if (!Number.isInteger(amount) || amount <= 0) return res.status(400).json({ error: "amount must be a positive whole number" });
    if (typeof purpose !== "string" || !purpose.trim() || purpose.length > 200) {
      return res.status(400).json({ error: "purpose is required (up to 200 characters)" });
    }
    const credit = creditScore(db, req.user);
    if (amount > credit.maxLoan) {
      return res.status(422).json({ error: "Amount is above your eligibility", maxLoan: credit.maxLoan });
    }
    if (db.prepare("SELECT 1 FROM loan_applications WHERE farmer_id = ? AND status = 'pending'").get(req.user.id)) {
      return res.status(409).json({ error: "You already have a pending application" });
    }
    const info = db
      .prepare("INSERT INTO loan_applications (farmer_id, amount, purpose, score_snapshot) VALUES (?, ?, ?, ?)")
      .run(req.user.id, amount, purpose.trim(), JSON.stringify(credit));
    notifyRole(db, "lender", "loan_new", { id: info.lastInsertRowid, amount, name: req.user.name });
    res.status(201).json({ application: toJson(byId.get(info.lastInsertRowid)) });
  });

  r.patch("/applications/:id", requireAuth(db, "lender"), (req, res) => {
    const { status } = req.body ?? {};
    if (!["approved", "declined"].includes(status)) return res.status(400).json({ error: "status must be approved or declined" });
    const info = db
      .prepare(
        `UPDATE loan_applications SET status = ?, decided_by = ?, decided_at = datetime('now')
         WHERE id = ? AND status = 'pending'`
      )
      .run(status, req.user.id, req.params.id);
    if (!info.changes) return res.status(404).json({ error: "No pending application with that id" });
    const decided = byId.get(req.params.id);
    notify(db, decided.farmer_id, "loan_decided", { id: decided.id, status, amount: decided.amount });
    res.json({ application: toJson(decided) });
  });

  return r;
}
