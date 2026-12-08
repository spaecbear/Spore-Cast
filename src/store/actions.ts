// Pure state transitions. Screens call these through useStore().update(...).
import { todayStr } from '../lib/dates';
import { generateSchedule, regenerateTasks, type Schedule } from '../lib/schedule';
import type { Batch, ContainerType, MilestoneType, Species, Substrate, Task } from '../lib/types';
import { newId, type AppState } from './state';

export interface NewBatchInput {
  name: string;
  species: Species;
  containerType: ContainerType;
  containerVolumeL: number;
  substrate: Substrate;
  startDate: string;
}

export function createBatch(
  s: AppState,
  input: NewBatchInput,
  today = todayStr(),
): { state: AppState; batch: Batch } {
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
  const { tasks } = batchSchedule(s, batch, today);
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

// ---- Task sync -------------------------------------------------------------------

/** Reconcile one batch's stored tasks with its current schedule (see regenerateTasks). */
export function syncBatch(s: AppState, batchId: string, today = todayStr()): AppState {
  const b = s.batches.find((x) => x.id === batchId);
  if (!b || b.status !== 'active') return s;
  const mine = s.tasks.filter((t) => t.batchId === batchId);
  const { tasks: fresh } = batchSchedule(s, b, today);
  const { keep, add } = regenerateTasks(mine, fresh, today);
  if (add.length === 0 && keep.length === mine.length) return s;
  return {
    ...s,
    tasks: [
      ...s.tasks.filter((t) => t.batchId !== batchId),
      ...keep,
      ...add.map((t) => ({ ...t, id: newId('t'), batchId })),
    ],
  };
}

/** Run on launch and when the app returns to the foreground (dates move on). */
export function syncAll(s: AppState, today = todayStr()): AppState {
  return s.batches.reduce((acc, b) => syncBatch(acc, b.id, today), s);
}

export const isOpen = (t: Task) => !t.completedAt && !t.skipped;

// ---- Checklist ---------------------------------------------------------------------

const patchTask = (s: AppState, id: string, patch: Partial<Task>): AppState => ({
  ...s,
  tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
});

/** Older missed occurrences of the same recurring task are marked skipped (caught up). */
function skipEarlierInGroup(s: AppState, id: string): AppState {
  const t = s.tasks.find((x) => x.id === id);
  if (!t?.recurrenceGroup) return s;
  return {
    ...s,
    tasks: s.tasks.map((x) =>
      x.batchId === t.batchId &&
      x.recurrenceGroup === t.recurrenceGroup &&
      x.dueDate < t.dueDate &&
      !x.completedAt &&
      !x.skipped
        ? { ...x, skipped: true }
        : x,
    ),
  };
}

export const completeTask = (s: AppState, id: string, at = new Date().toISOString()) =>
  skipEarlierInGroup(patchTask(s, id, { completedAt: at, skipped: false }), id);
export const skipTask = (s: AppState, id: string) =>
  skipEarlierInGroup(patchTask(s, id, { skipped: true, completedAt: null }), id);
export const reopenTask = (s: AppState, id: string) => patchTask(s, id, { skipped: false, completedAt: null });

export type DueTask = Task & { missed: number };

export interface TodayGroup {
  batch: Batch;
  tasks: DueTask[]; // due today or overdue (open), plus today's finished ones
}

/**
 * Collapse open overdue/today occurrences of the same recurring task into the latest one,
 * with a count of earlier missed occurrences.
 */
export function collapseDue(tasks: Task[]): DueTask[] {
  const latest = new Map<string, DueTask>();
  const out: DueTask[] = [];
  const sorted = [...tasks].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  for (const t of sorted) {
    const key = t.recurrenceGroup ? `${t.recurrenceGroup}|${t.title}` : null;
    if (key && isOpen(t)) {
      const seen = latest.get(key);
      if (seen) {
        seen.missed++;
        continue;
      }
      const d = { ...t, missed: 0 };
      latest.set(key, d);
      out.push(d);
    } else out.push({ ...t, missed: 0 });
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
}

/** Today view: open tasks due today or earlier, plus tasks due today already handled. */
export function todayGroups(s: AppState, today = todayStr()): TodayGroup[] {
  const active = s.batches.filter((b) => b.status === 'active');
  return active
    .map((batch) => ({
      batch,
      tasks: collapseDue(
        s.tasks.filter(
          (t) =>
            t.batchId === batch.id &&
            (t.completedAt || t.skipped ? t.dueDate === today : t.dueDate <= today),
        ),
      ),
    }))
    .filter((g) => g.tasks.length > 0);
}

