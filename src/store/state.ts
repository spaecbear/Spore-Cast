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
}

/** Fresh state for first launch: presets copied in so they can be edited. */
export function initialState(): AppState {
  return {
    version: STATE_VERSION,
    species: structuredCloneJson(presets as unknown as Species[]),
    batches: [],
    tasks: [],
    milestones: [],
    observations: [],
    harvests: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Parse stored/imported JSON, filling gaps so older saves keep loading. */
export function parseState(json: string | null): AppState {
  if (!json) return initialState();
  const raw = JSON.parse(json) as Partial<AppState>;
  const base = initialState();
  return {
    version: STATE_VERSION,
    species: raw.species?.length ? raw.species : base.species,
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
