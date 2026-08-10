import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * Uses Node's built-in SQLite (node:sqlite, Node >= 22.5) rather than
 * better-sqlite3 so the app installs with no native compiler toolchain.
 *
 * The connection is opened lazily on first query, never at module scope:
 * `next build` collects route metadata across ~10 parallel worker processes,
 * and having each of them open and initialise the same file on import made the
 * build fail with SQLITE_BUSY.
 */

const storageRoot = process.env.SEEDANCE_STORAGE_ROOT || process.cwd();

export const DATA_DIR = path.join(storageRoot, "data");
export const OUTPUT_DIR = path.join(storageRoot, "output");

export function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Next's dev server re-evaluates modules on hot reload; cache on globalThis so
// we do not leak a new handle to the same file on every edit.
declare global {
  var __seedanceDb: DatabaseSync | undefined;
}

function open(): DatabaseSync {
  ensureDirs();
  const db = new DatabaseSync(path.join(DATA_DIR, "seedance.db"));

  // WAL lets the poller read while a write is in flight; busy_timeout makes
  // concurrent writers wait rather than immediately throwing SQLITE_BUSY.
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id             TEXT PRIMARY KEY,
      created_at     INTEGER NOT NULL,
      updated_at     INTEGER NOT NULL,
      state          TEXT NOT NULL,
      provider       TEXT NOT NULL,
      model_id       TEXT NOT NULL,
      model_name     TEXT NOT NULL,
      mode           TEXT NOT NULL,
      prompt         TEXT NOT NULL,
      negative_prompt TEXT,
      params_json    TEXT NOT NULL,
      refs_json      TEXT NOT NULL,
      task_id        TEXT,
      status_url     TEXT,
      result_url     TEXT,
      remote_video_url TEXT,
      local_file     TEXT,
      seed           INTEGER,
      error          TEXT,
      raw_json       TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs(created_at DESC);

    CREATE TABLE IF NOT EXISTS assets (
      id         TEXT PRIMARY KEY,
      job_id     TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      kind       TEXT NOT NULL,
      role       TEXT,
      name       TEXT NOT NULL,
      mime       TEXT NOT NULL,
      file       TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_assets_job ON assets(job_id);
  `);
  return db;
}

export function getDb(): DatabaseSync {
  if (!globalThis.__seedanceDb) globalThis.__seedanceDb = open();
  return globalThis.__seedanceDb;
}
