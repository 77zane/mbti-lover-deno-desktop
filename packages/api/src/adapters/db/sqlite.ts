import { DatabaseSync } from "node:sqlite";

/**
 * Open (or create) the SQLite database at `path` and ensure all tables exist.
 * Single shared schema for the desktop store — no migrations (this is a fresh
 * single-user file). `node:sqlite` is synchronous; repositories wrap it in Promises.
 */
export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      base_url TEXT NOT NULL,
      api_key TEXT NOT NULL,
      model TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS targets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      mbti TEXT NOT NULL,
      stage TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      mbti TEXT NOT NULL,
      name TEXT
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      target_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_target ON messages (target_id, created_at);
    CREATE TABLE IF NOT EXISTS target_memory (
      target_id TEXT PRIMARY KEY,
      summary TEXT,
      summary_through TEXT,
      mbti_notice TEXT
    );
    CREATE TABLE IF NOT EXISTS target_reports (
      target_id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  // Backfill the `name` column on databases created before it existed. ALTER ... ADD
  // COLUMN is not idempotent in SQLite, so swallow the "duplicate column" error.
  try {
    db.exec("ALTER TABLE user_profiles ADD COLUMN name TEXT");
  } catch {
    // column already present — nothing to do
  }
  return db;
}
