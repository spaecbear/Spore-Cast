import type { SQLiteDatabase } from 'expo-sqlite';
import presets from '../data/species-presets.json';
import type { Species } from '../lib/types';
import { CREATE_TABLES, SCHEMA_VERSION } from './schema';

export const DB_NAME = 'spore-cast.db';

/** Passed to <SQLiteProvider onInit>. Creates tables and seeds presets on first launch. */
export async function migrateDb(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;

  if (current === 0) {
    await db.execAsync(CREATE_TABLES);
    await seedSpecies(db);
  }
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

export async function seedSpecies(db: SQLiteDatabase) {
  const list = presets as unknown as Species[];
  for (const [i, s] of list.entries()) {
    await db.runAsync(
      `INSERT OR IGNORE INTO species
       (id, name, category, default_substrate, max_flushes, notes, phases, is_custom, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      s.id,
      s.name,
      s.category,
      s.defaultSubstrate,
      s.maxFlushes,
      s.notes,
      JSON.stringify(s.phases),
      i,
    );
  }
}
