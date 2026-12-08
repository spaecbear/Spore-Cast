// History transfer: move finished grows between devices.
// Unlike the full backup (which replaces everything), a history file is MERGED:
// batches already on the device (same id) are skipped, so importing twice is safe.
// Photos travel inside the file as base64 so they survive the move.
import type { Batch, Harvest, Milestone, Observation, Species, Task } from '../lib/types';
import { BACKUP_APP } from './backup';
import type { AppState } from './state';

export const HISTORY_KIND = 'history';

export interface HistoryFile {
  app: typeof BACKUP_APP;
  kind: typeof HISTORY_KIND;
  exportedAt: string;
  batches: Batch[];
  tasks: Task[];
  milestones: Milestone[];
  observations: Observation[];
  harvests: Harvest[];
  /** Species the batches refer to, so names and phases resolve on the new device. */
  species: Species[];
  /** Original photo URI -> base64 JPEG/PNG data. */
  photos: Record<string, string>;
}

export interface HistorySelection {
  batches: Batch[];
  tasks: Task[];
  milestones: Milestone[];
  observations: Observation[];
  harvests: Harvest[];
  species: Species[];
  /** Photo URIs to embed (read by the caller). */
  photoUris: string[];
}

/** Ended batches plus everything that belongs to them. */
export function selectHistory(state: AppState): HistorySelection {
  const batches = state.batches.filter((b) => b.status === 'ended');
  const ids = new Set(batches.map((b) => b.id));
  const mine = <T extends { batchId: string }>(xs: T[]) => xs.filter((x) => ids.has(x.batchId));
  const observations = mine(state.observations);
  // data: URLs (web build) are already inside the observation; only files need embedding
  const speciesIds = new Set(batches.map((b) => b.speciesId));
  return {
    batches,
    tasks: mine(state.tasks),
    milestones: mine(state.milestones),
    observations,
    harvests: mine(state.harvests),
    species: state.species.filter((s) => speciesIds.has(s.id)),
    photoUris: observations.map((o) => o.photoUri).filter((u): u is string => !!u && !u.startsWith('data:')),
  };
}

export function toHistoryFile(sel: HistorySelection, photos: Record<string, string>, now = new Date()): string {
  const { photoUris: _unused, ...rest } = sel;
  const file: HistoryFile = { app: BACKUP_APP, kind: HISTORY_KIND, exportedAt: now.toISOString(), ...rest, photos };
  return JSON.stringify(file);
}

export function parseHistoryFile(json: string): HistoryFile {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const f = raw as Partial<HistoryFile>;
  if (!f || f.app !== BACKUP_APP || f.kind !== HISTORY_KIND) throw new Error("That file isn't a Spore-Cast history export.");
  for (const key of ['batches', 'tasks', 'milestones', 'observations', 'harvests', 'species'] as const) {
    if (!Array.isArray(f[key])) throw new Error(`History file is damaged (${key}).`);
  }
  return { ...(f as HistoryFile), photos: f.photos && typeof f.photos === 'object' ? f.photos : {} };
}

export interface MergeResult {
  state: AppState;
  added: number;
  skipped: number;
  speciesAdded: number;
}

/**
 * Merge history into the device. `photoMap` maps an imported photo URI to where the
 * caller saved it on this device (missing entries mean the photo is dropped).
 */
export function mergeHistory(state: AppState, file: HistoryFile, photoMap: Record<string, string> = {}): MergeResult {
  const existing = new Set(state.batches.map((b) => b.id));
  const incoming = file.batches.filter((b) => !existing.has(b.id));
  const ids = new Set(incoming.map((b) => b.id));
  const mine = <T extends { batchId: string }>(xs: T[]) => xs.filter((x) => ids.has(x.batchId));

  const haveSpecies = new Set(state.species.map((s) => s.id));
  const neededSpecies = new Set(incoming.map((b) => b.speciesId));
  const newSpecies = file.species.filter((s) => neededSpecies.has(s.id) && !haveSpecies.has(s.id));

  const observations = mine(file.observations).map((o) => ({
    ...o,
    photoUri: !o.photoUri ? null : o.photoUri.startsWith('data:') ? o.photoUri : photoMap[o.photoUri] ?? null,
  }));

  return {
    added: incoming.length,
    skipped: file.batches.length - incoming.length,
    speciesAdded: newSpecies.length,
    state: {
      ...state,
      species: [...state.species, ...newSpecies],
      batches: [...state.batches, ...incoming],
      tasks: [...state.tasks, ...mine(file.tasks)],
      milestones: [...state.milestones, ...mine(file.milestones)],
      observations: [...state.observations, ...observations],
      harvests: [...state.harvests, ...mine(file.harvests)],
    },
  };
}

/** Photo URIs in the file that belong to batches the merge will add. */
export function photosToRestore(state: AppState, file: HistoryFile): string[] {
  const existing = new Set(state.batches.map((b) => b.id));
  const ids = new Set(file.batches.filter((b) => !existing.has(b.id)).map((b) => b.id));
  return file.observations
    .filter((o) => ids.has(o.batchId) && o.photoUri && file.photos[o.photoUri])
    .map((o) => o.photoUri as string);
}
