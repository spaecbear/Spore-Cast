// SQLite schema. Bump SCHEMA_VERSION and add a migration step when changing it.
export const SCHEMA_VERSION = 1;

export const CREATE_TABLES = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS species (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('indoor','outdoor')),
  default_substrate TEXT NOT NULL,
  max_flushes INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  phases TEXT NOT NULL,
  is_custom INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS batches (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  species_id TEXT NOT NULL REFERENCES species(id),
  container_type TEXT NOT NULL,
  container_volume_l REAL NOT NULL,
  substrate TEXT NOT NULL,
  start_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','ended')),
  end_reason TEXT,
  notes TEXT NOT NULL DEFAULT '',
  dry_weight_g REAL,
  phases TEXT NOT NULL,
  max_flushes INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  batch_id TEXT NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  phase TEXT NOT NULL,
  title TEXT NOT NULL,
  due_date TEXT NOT NULL,
  recurrence_group TEXT,
  completed_at TEXT,
  skipped INTEGER NOT NULL DEFAULT 0,
  remind INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tasks_batch ON tasks(batch_id);
CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date);

CREATE TABLE IF NOT EXISTS milestones (
  id TEXT PRIMARY KEY NOT NULL,
  batch_id TEXT NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS observations (
  id TEXT PRIMARY KEY NOT NULL,
  batch_id TEXT NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  photo_uri TEXT,
  is_contamination INTEGER NOT NULL DEFAULT 0,
  contamination_type TEXT
);

CREATE TABLE IF NOT EXISTS harvests (
  id TEXT PRIMARY KEY NOT NULL,
  batch_id TEXT NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  flush_number INTEGER NOT NULL,
  date TEXT NOT NULL,
  weight_g REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`;
