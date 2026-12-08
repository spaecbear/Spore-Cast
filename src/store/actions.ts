// Pure state transitions. Screens call these through useStore().update(...).
import { todayStr } from '../lib/dates';
import { generateSchedule, type Schedule } from '../lib/schedule';
import type { Batch, ContainerType, MilestoneType, Species, Substrate } from '../lib/types';
import { newId, type AppState } from './state';

export interface NewBatchInput {
  name: string;
  species: Species;
  containerType: ContainerType;
  containerVolumeL: number;
  substrate: Substrate;
  startDate: string;
}

export function createBatch(s: AppState, input: NewBatchInput): { state: AppState; batch: Batch } {
  const batch: Batch = {
    id: newId('b'),
    name: input.name.trim() || defaultBatchName(s, input.species),
    speciesId: input.species.id,
    containerType: input.containerType,
    containerVolumeL: input.containerVolumeL,
    substrate: input.substrate,
    startDate: input.startDate,
    status: 'active',
    endReason: null,
    notes: '',
    dryWeightG: null,
    // Snapshot: editing the species later won't change this batch.
    phases: JSON.parse(JSON.stringify(input.species.phases)),
    maxFlushes: input.species.maxFlushes,
  };
  const { tasks } = batchSchedule(s, batch);
  return {
    batch,
    state: {
      ...s,
      batches: [...s.batches, batch],
      tasks: [...s.tasks, ...tasks.map((t) => ({ ...t, id: newId('t'), batchId: batch.id }))],
    },
  };
}

/** "Blue oyster #3": next number among batches of this species. */
export function defaultBatchName(s: AppState, species: Species): string {
  const n = s.batches.filter((b) => b.speciesId === species.id).length + 1;
  return `${species.name} #${n}`;
}

export function milestoneDates(s: AppState, batchId: string): Partial<Record<MilestoneType, string>> {
  const out: Partial<Record<MilestoneType, string>> = {};
  for (const m of s.milestones) if (m.batchId === batchId && !out[m.type]) out[m.type] = m.date;
  return out;
}

/** The batch's schedule as it stands today, given logged milestones. */
export function batchSchedule(s: AppState, b: Batch, today = todayStr()): Schedule {
  return generateSchedule({
    phases: b.phases,
    maxFlushes: b.maxFlushes,
    containerType: b.containerType,
    containerVolumeL: b.containerVolumeL,
    startDate: b.startDate,
    milestones: milestoneDates(s, b.id),
    today: today < b.startDate ? b.startDate : today,
  });
}
