// JSON backup format and import rules (pure). File I/O lives in backupFiles.ts.
import type { Species } from '../lib/types';
import { newId, parseState, type AppState } from './state';

export const BACKUP_APP = 'spore-cast';

export interface BackupFile {
  app: typeof BACKUP_APP;
  exportedAt: string;
  data: AppState;
}

export function toBackup(state: AppState, now = new Date()): string {
  const file: BackupFile = { app: BACKUP_APP, exportedAt: now.toISOString(), data: state };
  return JSON.stringify(file, null, 2);
}

/** Validate and normalise a backup. Throws a readable Error on bad input. */
export function parseBackup(json: string): AppState {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const file = raw as Partial<BackupFile>;
  if (!file || file.app !== BACKUP_APP || typeof file.data !== 'object' || !file.data)
    throw new Error("That file isn't a Spore-Cast backup.");
  const d = file.data as Partial<AppState>;
  for (const key of ['species', 'batches', 'tasks', 'milestones', 'observations', 'harvests'] as const) {
    if (d[key] !== undefined && !Array.isArray(d[key])) throw new Error(`Backup is damaged (${key}).`);
  }
  return parseState(JSON.stringify(d));
}

export interface SpeciesImportResult {
  state: AppState;
  added: number;
  updated: number;
}

/**
 * Bring in only custom species (for sharing recipes). Same id -> updated;
 * a new id whose name clashes gets " (imported)" appended.
 */
export function importCustomSpecies(state: AppState, incoming: Species[]): SpeciesImportResult {
  let added = 0;
  let updated = 0;
  let species = [...state.species];
  for (const s of incoming.filter((x) => x.isCustom)) {
    const idx = species.findIndex((x) => x.id === s.id);
    if (idx >= 0) {
      species[idx] = s;
      updated++;
      continue;
    }
    const clash = species.some((x) => x.name.toLowerCase() === s.name.toLowerCase());
    species = [...species, { ...s, id: s.id || newId('s'), name: clash ? `${s.name} (imported)` : s.name }];
    added++;
  }
  return { state: { ...state, species }, added, updated };
}
