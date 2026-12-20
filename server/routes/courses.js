// Courses: a farmer works through lessons in order; finishing all of them earns the certificate.
// There are no real videos yet, so a lesson is marked done by the farmer.
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { NOW } from "../sql.js";

export default function courseRoutes(db) {
  const r = Router();
  r.use(requireAuth(db, "farmer"));

  const LIST = `SELECT c.*, COALESCE(p.lessons_done, 0) AS lessons_done,
      (SELECT COUNT(*) FROM course_progress WHERE course_id = c.id) AS enrolled
    FROM courses c LEFT JOIN course_progress p ON p.course_id = c.id AND p.user_id = ?`;
  const shape = (c) => ({ ...c, videos: JSON.parse(c.videos || "[]"), progress: Math.min(100, Math.round((c.lessons_done / c.lessons) * 100)), completed: c.lessons_done >= c.lessons });

  r.get("/", async (req, res) => {
    const courses = (await db.all(`${LIST} ORDER BY c.id`, req.user.id)).map(shape);
    res.json({ courses, certificates: courses.filter((c) => c.completed).length });
  });

  // Mark lesson `n` (1-based) done. Lessons unlock in order; repeating an old one changes nothing.
  r.post("/:id/lessons/:n/complete", async (req, res) => {
    const out = await db.tx(async (t) => {
      const c = await t.get(`${LIST} WHERE c.id = ?`, req.user.id, Number(req.params.id));
      if (!c) return { status: 404, error: "Course not found" };
      const n = Number(req.params.n);
      if (!Number.isInteger(n) || n < 1 || n > c.lessons) return { status: 400, error: "No such lesson" };
      // Lock this farmer's progress row so two quick taps cannot both advance from the same lesson.
      await t.run("INSERT INTO course_progress (user_id, course_id, lessons_done) VALUES (?, ?, 0) ON CONFLICT (user_id, course_id) DO NOTHING", req.user.id, c.id);
      const row = await t.get("SELECT lessons_done FROM course_progress WHERE user_id = ? AND course_id = ? FOR UPDATE", req.user.id, c.id);
      if (n > row.lessons_done + 1) return { status: 409, error: "Finish the earlier lessons first" };
      if (n === row.lessons_done + 1) {
        await t.run(`UPDATE course_progress SET lessons_done = ?, updated_at = ${NOW} WHERE user_id = ? AND course_id = ?`, n, req.user.id, c.id);
      }
      return { course: shape(await t.get(`${LIST} WHERE c.id = ?`, req.user.id, c.id)) };
    });
    if (out.error) return res.status(out.status).json({ error: out.error });
    res.json(out);
  });

  return r;
}
