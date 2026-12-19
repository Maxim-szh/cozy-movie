import { startBackups } from './backups';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'path';
import { randomUUID } from 'crypto';

// A single local SQLite file — no cloud account, no internet dependency for
// the app to function (only movie search needs internet, for the Kinopoisk
// API). Lives at data/app.db, created automatically on first run.
const DB_PATH = path.join(process.cwd(), 'data', 'app.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  const existing = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='movies'").get();
  const backups = path.join(path.dirname(DB_PATH), 'backups');
  if (existing) startBackups(db, backups);
  migrate(db);
  const fields = db.pragma('table_info(movies)') as {name:string}[];
  for (const [key,type] of Object.entries({ minutes:'INTEGER', genres:'TEXT', together:'INTEGER' })) {
    if (!fields.some(f=>f.name===key)) db.exec('ALTER TABLE movies ADD COLUMN '+key+' '+type);
  }
  migrateAppStateColumns(db);
  if (!existing) startBackups(db, backups);
  return db;
}

function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar_key TEXT NOT NULL DEFAULT 'amber',
      turn_order INTEGER NOT NULL UNIQUE CHECK (turn_order IN (1, 2)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      current_turn_member_id TEXT REFERENCES members(id),
      favorites_threshold INTEGER NOT NULL DEFAULT 8,
      sound_enabled INTEGER NOT NULL DEFAULT 0,
      last_picked_movie_id TEXT REFERENCES movies(id)
    );

    CREATE TABLE IF NOT EXISTS movies (
      id TEXT PRIMARY KEY,
      added_by TEXT NOT NULL REFERENCES members(id),
      kp_id INTEGER,
      title TEXT NOT NULL,
      release_year INTEGER,
      poster_url TEXT,
      kp_rating REAL,
      source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('kinopoisk', 'manual')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'watching', 'watched', 'rejected', 'archived')),
      skipped_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      watched_at TEXT,
      archived_at TEXT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS movies_unique_active_kp
      ON movies (added_by, kp_id)
      WHERE source = 'kinopoisk' AND kp_id IS NOT NULL AND status = 'active';

    CREATE TABLE IF NOT EXISTS movie_ratings (
      id TEXT PRIMARY KEY,
      movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id),
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 10),
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (movie_id, member_id)
    );
  `);
}

/** `CREATE TABLE IF NOT EXISTS` above only creates `app_state` with its
 * current full column set on a brand-new database — it does nothing for a
 * database that already existed before `last_picked_movie_id` was added.
 * This adds any such missing column in place, once, on every existing
 * database (checked via `pragma table_info` so it's a no-op after the
 * first run). Without it, the anti-repeat logic in the spin route would
 * throw on every spin for anyone with an existing app.db. */
function migrateAppStateColumns(database: Database.Database) {
  const columns = database.prepare("PRAGMA table_info(app_state)").all() as { name: string }[];
  const hasLastPicked = columns.some((c) => c.name === 'last_picked_movie_id');
  if (!hasLastPicked) {
    database.exec('ALTER TABLE app_state ADD COLUMN last_picked_movie_id TEXT REFERENCES movies(id)');
  }
}

export function newId(): string {
  return randomUUID();
}
