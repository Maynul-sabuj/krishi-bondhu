// Courses: a farmer works through lessons in order; finishing all of them earns the certificate.
// There are no real videos yet, so a lesson is marked done by the farmer.
import { Router } from "express";
import { requireAuth } from "../auth.js";

export default function courseRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  const LIST = `SELECT c.*, COALESCE(p.lessons_done, 0) AS lessons_done,
      (SELECT COUNT(*) FROM course_progress WHERE course_id = c.id) AS enrolled
    FROM courses c LEFT JOIN course_progress p ON p.course_id = c.id AND p.user_id = ?`;
  const shape = (c) => ({ ...c, progress: Math.round((c.lessons_done / c.lessons) * 100), completed: c.lessons_done >= c.lessons });

  r.get("/", (req, res) => {
    const courses = db.prepare(`${LIST} ORDER BY c.id`).all(req.user.id).map(shape);
    res.json({ courses, certificates: courses.filter((c) => c.completed).length });
  });

  // Mark lesson `n` (1-based) done. Lessons unlock in order; repeating an old one changes nothing.
  r.post("/:id/lessons/:n/complete", (req, res) => {
    const c = db.prepare(`${LIST} WHERE c.id = ?`).get(req.user.id, Number(req.params.id));
    if (!c) return res.status(404).json({ error: "Course not found" });
    const n = Number(req.params.n);
    if (!Number.isInteger(n) || n < 1 || n > c.lessons) return res.status(400).json({ error: "No such lesson" });
    if (n > c.lessons_done + 1) return res.status(409).json({ error: "Finish the earlier lessons first" });
    if (n === c.lessons_done + 1) {
      db.prepare(
        `INSERT INTO course_progress (user_id, course_id, lessons_done) VALUES (?, ?, ?)
         ON CONFLICT (user_id, course_id) DO UPDATE SET lessons_done = excluded.lessons_done, updated_at = datetime('now')`
      ).run(req.user.id, c.id, n);
    }
    res.json({ course: shape(db.prepare(`${LIST} WHERE c.id = ?`).get(req.user.id, c.id)) });
  });

  return r;
}
