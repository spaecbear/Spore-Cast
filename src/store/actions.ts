// Pure state transitions. Screens call these through useStore().update(...).
import { addDays, todayStr } from '../lib/dates';
import { generateSchedule, regenerateTasks, type Schedule } from '../lib/schedule';
import type {
  Batch,
  ContainerType,
  EndReason,
  Harvest,
  MilestoneType,
  Observation,
  Species,
  Substrate,
  Task,
} from '../lib/types';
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

/** Earliest recorded harvest date per flush. */
export function harvestDates(s: AppState, batchId: string): Record<number, string> {
  const out: Record<number, string> = {};
  for (const h of s.harvests)
    if (h.batchId === batchId && (!out[h.flushNumber] || h.date < out[h.flushNumber])) out[h.flushNumber] = h.date;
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
    harvests: harvestDates(s, b.id),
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
  const { keep, add, refreshed } = regenerateTasks(mine, fresh, today);
  if (add.length === 0 && keep.length === mine.length && !refreshed) return s;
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


// ---- Milestones -----------------------------------------------------------------

/** Log (or re-date) a milestone, then regenerate the batch's future tasks to match. */
export function logMilestone(
  s: AppState,
  batchId: string,
  type: MilestoneType,
  date: string,
  note = '',
  today = todayStr(),
): AppState {
  const existing = s.milestones.find((m) => m.batchId === batchId && m.type === type);
  const milestones = existing
    ? s.milestones.map((m) => (m === existing ? { ...m, date, note: note || m.note } : m))
    : [...s.milestones, { id: newId('m'), batchId, type, date, note }];
  const synced = syncBatch({ ...s, milestones }, batchId, today);
  // Logging the milestone answers every open check-in that was asking about it.
  const at = new Date().toISOString();
  return {
    ...synced,
    tasks: synced.tasks.map((t) =>
      t.batchId === batchId && t.milestone === type && !t.completedAt && !t.skipped ? { ...t, completedAt: at } : t,
    ),
  };
}

export function removeMilestone(s: AppState, batchId: string, type: MilestoneType, today = todayStr()): AppState {
  return syncBatch(
    { ...s, milestones: s.milestones.filter((m) => !(m.batchId === batchId && m.type === type)) },
    batchId,
    today,
  );
}

// ---- Observations ------------------------------------------------------------------

export function addObservation(s: AppState, o: Omit<Observation, 'id'>): AppState {
  return { ...s, observations: [...s.observations, { ...o, id: newId('o') }] };
}

export function deleteObservation(s: AppState, id: string): AppState {
  return { ...s, observations: s.observations.filter((o) => o.id !== id) };
}

// ---- Harvests -----------------------------------------------------------------------

export function nextFlushNumber(s: AppState, batchId: string): number {
  const nums = s.harvests.filter((h) => h.batchId === batchId).map((h) => h.flushNumber);
  return nums.length ? Math.max(...nums) + 1 : 1;
}

/**
 * Record a flush's fresh weight. The first harvest also logs "First harvest",
 * and flush 2 logs "Second flush", if those milestones aren't logged yet.
 */
export function addHarvest(s: AppState, h: Omit<Harvest, 'id'>, today = todayStr()): AppState {
  let next: AppState = { ...s, harvests: [...s.harvests, { ...h, id: newId('h') }] };
  const has = (t: MilestoneType) => next.milestones.some((m) => m.batchId === h.batchId && m.type === t);
  if (h.flushNumber === 1 && !has('first_harvest')) next = logMilestone(next, h.batchId, 'first_harvest', h.date, '', today);
  if (h.flushNumber === 2 && !has('second_flush')) next = logMilestone(next, h.batchId, 'second_flush', h.date, '', today);
  return syncBatch(next, h.batchId, today);
}

export function deleteHarvest(s: AppState, id: string, today = todayStr()): AppState {
  const h = s.harvests.find((x) => x.id === id);
  const next = { ...s, harvests: s.harvests.filter((x) => x.id !== id) };
  return h ? syncBatch(next, h.batchId, today) : next;
}

// ---- Ending a batch ------------------------------------------------------------------

/** End a batch: record the reason and "Batch ended", drop its open tasks (done ones stay). */
export function endBatch(s: AppState, batchId: string, reason: EndReason, date: string): AppState {
  const withMilestone = {
    ...s,
    milestones: [
      ...s.milestones.filter((m) => !(m.batchId === batchId && m.type === 'batch_ended')),
      { id: newId('m'), batchId, type: 'batch_ended' as const, date, note: '' },
    ],
  };
  return {
    ...withMilestone,
    batches: s.batches.map((b) => (b.id === batchId ? { ...b, status: 'ended', endReason: reason } : b)),
    tasks: s.tasks.filter((t) => t.batchId !== batchId || !isOpen(t)),
  };
}

/** Undo an accidental end. Open tasks are regenerated from today. */
export function reopenBatch(s: AppState, batchId: string, today = todayStr()): AppState {
  const reopened: AppState = {
    ...s,
    batches: s.batches.map((b) => (b.id === batchId ? { ...b, status: 'active', endReason: null } : b)),
    milestones: s.milestones.filter((m) => !(m.batchId === batchId && m.type === 'batch_ended')),
  };
  return syncBatch(reopened, batchId, today);
}

export function deleteBatch(s: AppState, batchId: string): AppState {
  const keep = <T extends { batchId: string }>(xs: T[]) => xs.filter((x) => x.batchId !== batchId);
  return {
    ...s,
    batches: s.batches.filter((b) => b.id !== batchId),
    tasks: keep(s.tasks),
    milestones: keep(s.milestones),
    observations: keep(s.observations),
    harvests: keep(s.harvests),
  };
}

export function updateBatch(s: AppState, batchId: string, patch: Partial<Pick<Batch, 'name' | 'notes' | 'dryWeightG'>>): AppState {
  return { ...s, batches: s.batches.map((b) => (b.id === batchId ? { ...b, ...patch } : b)) };
}

export function updateSettings(s: AppState, patch: Partial<AppState['settings']>): AppState {
  return { ...s, settings: { ...s.settings, ...patch } };
}

export interface ScheduleShift {
  phase: string;
  from: string;
  to: string;
}

/** What logging milestone `type` on `date` would move: the first phase whose start changes. */
export function previewMilestone(s: AppState, batchId: string, type: MilestoneType, date: string, today = todayStr()): ScheduleShift | null {
  const b = s.batches.find((x) => x.id === batchId);
  if (!b) return null;
  const before = batchSchedule(s, b, today).phases;
  const milestones = [
    ...s.milestones.filter((m) => !(m.batchId === batchId && m.type === type)),
    { id: 'preview', batchId, type, date, note: '' },
  ];
  const after = batchSchedule({ ...s, milestones }, b, today).phases;
  for (let i = 0; i < after.length; i++) {
    if (before[i] && after[i].start !== before[i].start) return { phase: after[i].name, from: before[i].start, to: after[i].start };
  }
  return null;
}

/** Expected date of each milestone not yet logged, from the current schedule. */
export function milestoneEstimates(s: AppState, batchId: string, today = todayStr()): Partial<Record<MilestoneType, string>> {
  const b = s.batches.find((x) => x.id === batchId);
  if (!b || b.status !== 'active') return {};
  const logged = milestoneDates(s, batchId);
  const out: Partial<Record<MilestoneType, string>> = {};
  for (const p of batchSchedule(s, b, today).phases) {
    const def = b.phases.find((d) => d.id === p.key.split('#')[0]);
    if (def?.endsOn.type === 'milestone' && !logged[def.endsOn.milestone] && !out[def.endsOn.milestone])
      out[def.endsOn.milestone] = p.overdue ? today : p.end;
    if (p.kind === 'fruiting' && p.flush === 1 && !logged.first_harvest && !out.first_harvest) out.first_harvest = addDays(p.end, -1);
    if (p.kind === 'fruiting' && p.flush === 2 && !logged.second_flush && !out.second_flush) out.second_flush = addDays(p.end, -1);
  }
  return out;
}
