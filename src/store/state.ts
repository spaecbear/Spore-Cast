// Whole-app state, persisted on device as one JSON document (AsyncStorage).
// Pure helpers only: no React here, so it is testable and doubles as the backup format.
import presets from '../data/species-presets.json';
import {
  DEFAULT_SETTINGS,
  type Batch,
  type Harvest,
  type Milestone,
  type Observation,
  type Settings,
  type Species,
  type Task,
} from '../lib/types';

export const STATE_VERSION = 1;

export interface AppState {
  version: number;
  species: Species[];
  batches: Batch[];
  tasks: Task[];
  milestones: Milestone[];
  observations: Observation[];
  harvests: Harvest[];
  settings: Settings;
  /** Built-in preset ids this install has already received (so deleted ones stay deleted). */
  seededPresets: string[];
}

/** The presets shipped before seededPresets existed; older saves are assumed to have these. */
const ORIGINAL_PRESETS = ['blue_oyster', 'pink_oyster', 'golden_oyster', 'lions_mane', 'shiitake', 'wine_cap'];

const allPresets = () => structuredCloneJson(presets as unknown as Species[]);

/** Fresh state for first launch: presets copied in so they can be edited. */
export function initialState(): AppState {
  return {
    version: STATE_VERSION,
    species: allPresets(),
    batches: [],
    tasks: [],
    milestones: [],
    observations: [],
    harvests: [],
    settings: { ...DEFAULT_SETTINGS },
    seededPresets: allPresets().map((p) => p.id),
  };
}

/** Add presets shipped in an app update that this install hasn't received yet. */
function addNewPresets(species: Species[], seeded: string[]): { species: Species[]; seededPresets: string[] } {
  const fresh = allPresets().filter((p) => !seeded.includes(p.id) && !species.some((s) => s.id === p.id));
  return {
    species: [...species, ...fresh],
    seededPresets: [...new Set([...seeded, ...allPresets().map((p) => p.id)])],
  };
}

/** Parse stored/imported JSON, filling gaps so older saves keep loading. */
export function parseState(json: string | null): AppState {
  if (!json) return initialState();
  const raw = JSON.parse(json) as Partial<AppState>;
  const base = initialState();
  const presetsUpdate = raw.species?.length
    ? addNewPresets(raw.species, raw.seededPresets ?? ORIGINAL_PRESETS)
    : { species: base.species, seededPresets: base.seededPresets };
  return {
    version: STATE_VERSION,
    ...presetsUpdate,
    batches: raw.batches ?? [],
    tasks: raw.tasks ?? [],
    milestones: raw.milestones ?? [],
    observations: raw.observations ?? [],
    harvests: raw.harvests ?? [],
    settings: { ...DEFAULT_SETTINGS, ...raw.settings },
  };
}

function structuredCloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

let counter = 0;
export function newId(prefix = ''): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
