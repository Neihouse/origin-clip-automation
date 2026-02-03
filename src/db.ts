import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export function openDb(dataDir: string) {
  const dbPath = path.join(dataDir, 'db.sqlite');
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  migrate(db);
  return db;
}

export type Db = ReturnType<typeof openDb>;

function migrate(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clips (
      clip_id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      views INTEGER NOT NULL,
      duration REAL NOT NULL,
      title TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL,
      local_path TEXT NOT NULL,
      checksum TEXT NOT NULL,
      ingested_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS runs (
      run_id TEXT PRIMARY KEY,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      month_target TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS selections (
      run_id TEXT NOT NULL,
      clip_id TEXT NOT NULL,
      score REAL NOT NULL,
      rank INTEGER NOT NULL,
      PRIMARY KEY (run_id, clip_id)
    );

    CREATE TABLE IF NOT EXISTS edls (
      clip_id TEXT PRIMARY KEY,
      start_sec REAL NOT NULL,
      end_sec REAL NOT NULL,
      analysis_version TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS renders (
      clip_id TEXT PRIMARY KEY,
      export_path TEXT NOT NULL,
      exported_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schedules (
      clip_id TEXT PRIMARY KEY,
      scheduled_time TEXT NOT NULL,
      ig_media_id TEXT NOT NULL,
      status TEXT NOT NULL
    );
  `);
}
