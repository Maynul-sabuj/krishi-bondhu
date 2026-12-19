// In-app notifications. A row holds a `kind` and small `params`; the app turns them into Bangla or English text.
// `db` can be the database or a transaction. Always await these.
export async function notify(db, userId, kind, params = {}) {
  if (userId == null) return;
  await db.run("INSERT INTO notifications (user_id, kind, params) VALUES (?, ?, ?)", userId, kind, JSON.stringify(params));
}
export async function notifyRole(db, role, kind, params = {}) {
  for (const u of await db.all("SELECT id FROM users WHERE role = ?", role)) await notify(db, u.id, kind, params);
}
