// In-app notifications. A row holds a `kind` and small `params`; the app turns them into Bangla or English text.
export function notify(db, userId, kind, params = {}) {
  if (userId == null) return;
  db.prepare("INSERT INTO notifications (user_id, kind, params) VALUES (?, ?, ?)").run(userId, kind, JSON.stringify(params));
}
export function notifyRole(db, role, kind, params = {}) {
  for (const u of db.prepare("SELECT id FROM users WHERE role = ?").all(role)) notify(db, u.id, kind, params);
}
