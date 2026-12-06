// ---------------------------------------------------------------------------
// D1 database layer — binding injected by Cloudflare Pages at runtime
// Access via: platform.env.DB in every +server.ts
// ---------------------------------------------------------------------------

export type D1Database = any; // Cloudflare D1Database — typed by wrangler-generated env

// ── Schema bootstrap (idempotent, safe to call on every request) ─────────────
export async function setupDB(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      phone_number TEXT UNIQUE NOT NULL,
      created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS expenses (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES users(id),
      amount       REAL    NOT NULL,
      category     TEXT    NOT NULL DEFAULT 'General',
      subcategory  TEXT,
      description  TEXT,
      tags         TEXT    DEFAULT '',
      created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS ai_rules (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id),
      rule_name  TEXT    NOT NULL,
      value      TEXT    NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`),
  ]);
}

// ── Helpers ───────────────────────────────────────────────────────────────────
export async function userByPhone(db: D1Database, phone: string) {
  return db.prepare('SELECT * FROM users WHERE phone_number = ?').bind(phone).first();
}

export async function ensureUser(db: D1Database, phone: string) {
  let user = await userByPhone(db, phone);
  if (!user) {
    await db.prepare('INSERT INTO users (phone_number) VALUES (?)').bind(phone).run();
    user = await userByPhone(db, phone);
  }
  return user;
}
