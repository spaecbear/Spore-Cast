// Custom species: create, duplicate, edit, validate, apply to active batches.
import type { PhaseDef, Species, TaskDef } from '../lib/types';
import { syncBatch } from './actions';
import { newId, type AppState } from './state';

export function blankTask(): TaskDef {
  return { id: newId('k'), title: 'New task', type: 'recurring', everyNDays: 1, timesPerDay: 1 };
}

export function blankPhase(kind: PhaseDef['kind'] = 'custom'): PhaseDef {
  return { id: newId('p'), name: 'New phase', kind, minDays: 7, maxDays: 10, endsOn: { type: 'fixed' }, tasks: [] };
}

export function blankSpecies(): Species {
  return {
    id: newId('s'),
    name: '',
    category: 'indoor',
    defaultSubstrate: 'coco_verm',
    maxFlushes: 2,
    notes: '',
    isCustom: true,
    phases: [
      { ...blankPhase('colonization'), name: 'Colonization', minDays: 10, maxDays: 21, scalesWithVolume: true, endsOn: { type: 'milestone', milestone: 'fully_colonized' } },
      { ...blankPhase('initiation'), name: 'Fruiting initiation', minDays: 3, maxDays: 7, endsOn: { type: 'milestone', milestone: 'first_pins' } },
      { ...blankPhase('fruiting'), name: 'Fruiting', minDays: 5, maxDays: 7 },
      { ...blankPhase('rest'), name: 'Rest and rehydrate', minDays: 7, maxDays: 10 },
    ],
  };
}

/** Deep copy with fresh ids, e.g. Blue oyster -> "Blue oyster (copy)" to make Pearl oyster. */
export function duplicateSpecies(s: Species): Species {
  const copy: Species = JSON.parse(JSON.stringify(s));
  return { ...copy, id: newId('s'), name: `${s.name} (copy)`, isCustom: true };
}

export function validateSpecies(s: Species, all: Species[]): string[] {
  const errs: string[] = [];
  if (!s.name.trim()) errs.push('Give the species a name.');
  if (all.some((x) => x.id !== s.id && x.name.trim().toLowerCase() === s.name.trim().toLowerCase()))
    errs.push('Another species already has that name.');
  if (!s.phases.length) errs.push('Add at least one phase.');
  if (s.maxFlushes !== null && (!Number.isInteger(s.maxFlushes) || s.maxFlushes < 1)) errs.push('Max flushes must be 1 or more.');
  s.phases.forEach((p, i) => {
    const label = p.name.trim() || `Phase ${i + 1}`;
    if (!p.name.trim()) errs.push(`Phase ${i + 1} needs a name.`);
    if (!(p.minDays >= 1) || !(p.maxDays >= p.minDays)) errs.push(`${label}: days must be at least 1, and max at least min.`);
    p.tasks.forEach((t, j) => {
      if (!t.title.trim()) errs.push(`${label}: task ${j + 1} needs a title.`);
      if (t.type === 'recurring' && !((t.everyNDays ?? 1) >= 1 && (t.timesPerDay ?? 1) >= 1))
        errs.push(`${label}: "${t.title}" needs every N ≥ 1 and times/day ≥ 1.`);
      if (t.type === 'once' && !Number.isInteger(t.dayOffset ?? 0)) errs.push(`${label}: "${t.title}" needs a whole-number day.`);
    });
  });
  return errs;
}

export function saveSpecies(state: AppState, s: Species): AppState {
  const exists = state.species.some((x) => x.id === s.id);
  return {
    ...state,
    species: exists ? state.species.map((x) => (x.id === s.id ? s : x)) : [...state.species, s],
  };
}

export const speciesInUse = (state: AppState, id: string) => state.batches.some((b) => b.speciesId === id);

/** Only species no batch refers to can be deleted (history keeps its link). */
export function deleteSpecies(state: AppState, id: string): AppState {
  if (speciesInUse(state, id)) return state;
  return { ...state, species: state.species.filter((s) => s.id !== id) };
}

/** True when a batch's schedule snapshot differs from its species' current definition. */
export function batchOutOfDate(state: AppState, batchId: string): boolean {
  const b = state.batches.find((x) => x.id === batchId);
  const s = b && state.species.find((x) => x.id === b.speciesId);
  if (!b || !s) return false;
  return JSON.stringify(b.phases) !== JSON.stringify(s.phases) || b.maxFlushes !== s.maxFlushes;
}

/** Opt-in: adopt the species' current steps and regenerate this batch's future tasks. */
export function applySpeciesToBatch(state: AppState, batchId: string, today?: string): AppState {
  const b = state.batches.find((x) => x.id === batchId);
  const s = b && state.species.find((x) => x.id === b.speciesId);
  if (!b || !s) return state;
  const next: AppState = {
    ...state,
    batches: state.batches.map((x) =>
      x.id === batchId ? { ...x, phases: JSON.parse(JSON.stringify(s.phases)), maxFlushes: s.maxFlushes } : x,
    ),
  };
  return syncBatch(next, batchId, today);
}
