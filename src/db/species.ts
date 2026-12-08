import type { SQLiteDatabase } from 'expo-sqlite';
import type { Species } from '../lib/types';

interface SpeciesRow {
  id: string;
  name: string;
  category: Species['category'];
  default_substrate: Species['defaultSubstrate'];
  max_flushes: number | null;
  notes: string;
  phases: string;
  is_custom: number;
}

const fromRow = (r: SpeciesRow): Species => ({
  id: r.id,
  name: r.name,
  category: r.category,
  defaultSubstrate: r.default_substrate,
  maxFlushes: r.max_flushes,
  notes: r.notes,
  phases: JSON.parse(r.phases),
  isCustom: !!r.is_custom,
});

export async function listSpecies(db: SQLiteDatabase): Promise<Species[]> {
  const rows = await db.getAllAsync<SpeciesRow>(
    'SELECT * FROM species ORDER BY is_custom, sort_order, name',
  );
  return rows.map(fromRow);
}

export async function getSpecies(db: SQLiteDatabase, id: string): Promise<Species | null> {
  const r = await db.getFirstAsync<SpeciesRow>('SELECT * FROM species WHERE id = ?', id);
  return r ? fromRow(r) : null;
}

export async function upsertSpecies(db: SQLiteDatabase, s: Species) {
  await db.runAsync(
    `INSERT INTO species (id, name, category, default_substrate, max_flushes, notes, phases, is_custom, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1000)
     ON CONFLICT(id) DO UPDATE SET name=excluded.name, category=excluded.category,
       default_substrate=excluded.default_substrate, max_flushes=excluded.max_flushes,
       notes=excluded.notes, phases=excluded.phases, is_custom=excluded.is_custom`,
    s.id,
    s.name,
    s.category,
    s.defaultSubstrate,
    s.maxFlushes,
    s.notes,
    JSON.stringify(s.phases),
    s.isCustom ? 1 : 0,
  );
}
