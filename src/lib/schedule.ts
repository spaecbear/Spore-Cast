// Schedule generator: turns a species' phase definitions into concrete dated tasks.
// Pure functions only; all inputs are explicit (including "today") so this is testable.
import { addDays, daysBetween, maxDate, type DateStr } from './dates';
import { MILESTONE_LABELS, MILESTONE_ORDER } from './labels';
import type { ContainerType, MilestoneType, PhaseDef, PhaseKind, Task, TaskDef } from './types';

export interface ScheduleInput {
  phases: PhaseDef[];
  maxFlushes: number | null;
  containerType: ContainerType;
  containerVolumeL: number;
  startDate: DateStr;
  /** Logged milestone dates; a milestone ends the phase it triggers on that day. */
  milestones?: Partial<Record<MilestoneType, DateStr>>;
  /** Actual harvest dates by flush number; a harvest ends that flush's fruiting phase. */
  harvests?: Record<number, DateStr>;
  /** Needed for the "overdue milestone" rule. Defaults to startDate (pure planning). */
  today?: DateStr;
}

export interface PhaseInstance {
  key: string; // unique within a batch, e.g. "fruit#2"
  name: string; // display name, e.g. "Fruiting (flush 2)"
  kind: PhaseKind;
  flush: number | null;
  start: DateStr;
  /** Exclusive: the next phase starts on this day. */
  end: DateStr;
  /** True while a milestone-ended phase is waiting past its expected end. */
  overdue: boolean;
}

export type GeneratedTask = Omit<Task, 'id' | 'batchId'>;

export interface Schedule {
  phases: PhaseInstance[];
  tasks: GeneratedTask[];
}

// ---- Container scaling -------------------------------------------------------

export type VolumeClass = 'small' | 'medium' | 'large';

export function volumeClass(liters: number): VolumeClass {
  if (liters < 6) return 'small';
  if (liters <= 30) return 'medium';
  return 'large';
}

/** Colonization-type phases use low / mid / high of the range by container size. */
export function phaseDuration(p: PhaseDef, volumeL: number): number {
  const mid = Math.round((p.minDays + p.maxDays) / 2);
  if (!p.scalesWithVolume) return mid;
  const c = volumeClass(volumeL);
  return c === 'small' ? p.minDays : c === 'medium' ? mid : p.maxDays;
}

/** Misting times per day by container (research-checked, see README). */
export const MISTING_PER_DAY: Record<Exclude<ContainerType, 'outdoor_bed'>, number> = {
  monotub: 1, // lidded tub holds humidity
  shoebox: 2, // holes dry it out faster
  grow_bag: 2, // open bag
  bucket: 2,
  jar: 3, // small, open, dries fast
};

/** Outdoor beds swap misting for watering every 2 days when it hasn't rained. */
export const OUTDOOR_WATER_EVERY_N_DAYS = 2;

interface ResolvedTask {
  title: string;
  everyNDays: number;
  /** Recurring tasks done N times a day become N separate checkable tasks. */
  timesPerDay: number;
}

/** Title of the i-th (1-based) occurrence on a day, e.g. "Mist walls (2 of 3)". */
export const occurrenceTitle = (title: string, i: number, times: number) => (times > 1 ? `${title} (${i} of ${times})` : title);

export function resolveTask(t: TaskDef, container: ContainerType): ResolvedTask {
  let every = Math.max(1, t.everyNDays ?? 1);
  let times = Math.max(1, t.timesPerDay ?? 1);
  const title = t.title;
  if (t.scaling === 'misting') {
    if (container === 'outdoor_bed') {
      return { title: 'Water bed (skip if it rained)', everyNDays: OUTDOOR_WATER_EVERY_N_DAYS, timesPerDay: 1 };
    }
    times = MISTING_PER_DAY[container];
  }
  return { title, everyNDays: every, timesPerDay: t.type === 'recurring' ? times : 1 };
}

// ---- Phase expansion -----------------------------------------------------------

/**
 * Expand phase definitions into the ordered list of phase instances:
 * prefix (colonization, initiation, ...) then a fruiting/rest cycle per flush,
 * with no rest after the final flush.
 */
function expandPhases(phases: PhaseDef[], maxFlushes: number | null) {
  const firstCycle = phases.findIndex((p) => p.kind === 'fruiting');
  if (firstCycle < 0) return phases.map((def) => ({ def, flush: null as number | null }));
  const prefix = phases.slice(0, firstCycle);
  const rest = phases.slice(firstCycle);
  const cycle = rest.filter((p) => p.kind === 'fruiting' || p.kind === 'rest');
  const suffix = rest.filter((p) => p.kind !== 'fruiting' && p.kind !== 'rest');
  const flushes = Math.max(1, maxFlushes ?? 1);
  const out: { def: PhaseDef; flush: number | null }[] = prefix.map((def) => ({ def, flush: null }));
  for (let f = 1; f <= flushes; f++) {
    for (const def of cycle) {
      if (def.kind === 'rest' && f === flushes) continue;
      out.push({ def, flush: flushes > 1 ? f : null });
    }
  }
  return out.concat(suffix.map((def) => ({ def, flush: null })));
}

// ---- Generator -------------------------------------------------------------------

export function generateSchedule(input: ScheduleInput): Schedule {
  const { containerType, containerVolumeL, startDate } = input;
  const milestones = input.milestones ?? {};
  const today = input.today ?? startDate;
  const used = new Set<MilestoneType>();
  // Later evidence (a later milestone or any harvest) means an unlogged earlier
  // milestone did happen; don't hold its phase open as overdue.
  const loggedIdx = (Object.keys(milestones) as MilestoneType[]).map((m) => MILESTONE_ORDER.indexOf(m));
  const hasHarvest = Object.keys(input.harvests ?? {}).length > 0;
  const progressedPast = (m: MilestoneType) =>
    hasHarvest || loggedIdx.some((i) => i > MILESTONE_ORDER.indexOf(m));

  const phases: PhaseInstance[] = [];
  const tasks: GeneratedTask[] = [];
  let cursor = startDate;

  for (const { def, flush } of expandPhases(input.phases, input.maxFlushes)) {
    const key = flush ? `${def.id}#${flush}` : def.id;
    const name = flush ? `${def.name} (flush ${flush})` : def.name;
    const start = cursor;
    const expectedEnd = addDays(start, phaseDuration(def, containerVolumeL));
    let end = expectedEnd;
    let overdue = false;

    const harvested = def.kind === 'fruiting' ? input.harvests?.[flush ?? 1] : undefined;
    if (harvested) end = addDays(maxDate(harvested, start), 1); // rest starts the day after

    if (!harvested && def.endsOn.type === 'milestone') {
      const m = def.endsOn.milestone;
      const logged = !used.has(m) ? milestones[m] : undefined;
      if (logged) {
        used.add(m);
        end = maxDate(logged, start);
      } else if (expectedEnd <= today && !progressedPast(m)) {
        // Milestone hasn't happened yet: hold the phase open and keep checking
        // every 2 days instead of moving on.
        overdue = true;
        end = addDays(today, 1);
        for (let d = expectedEnd; d < end; d = addDays(d, 2)) {
          tasks.push({
            phase: name,
            title: `Check: ${MILESTONE_LABELS[m].toLowerCase()} yet?`,
            dueDate: d,
            recurrenceGroup: `${key}:overdue-check`,
            completedAt: null,
            skipped: false,
            remind: false,
            milestone: m,
          });
        }
      }
    }

    phases.push({ key, name, kind: def.kind, flush, start, end, overdue });
    // While overdue, the phase's own tasks stop at the expected end; the checks take over.
    tasks.push(...phaseTasks(def, key, name, start, overdue ? expectedEnd : end, containerType, flush));
    cursor = end;
  }

  tasks.sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0));
  return { phases, tasks };
}

function phaseTasks(
  def: PhaseDef,
  key: string,
  name: string,
  start: DateStr,
  end: DateStr,
  container: ContainerType,
  flush: number | null,
): GeneratedTask[] {
  const len = daysBetween(start, end);
  if (len <= 0) return [];
  const out: GeneratedTask[] = [];
  const milestone = def.endsOn.type === 'milestone' ? def.endsOn.milestone : undefined;
  const checkIn = (title: string): Pick<GeneratedTask, 'milestone' | 'harvestFlush'> => {
    if (milestone && /^check\b/i.test(title)) return { milestone };
    if (def.kind === 'fruiting' && /^(harvest|scout)\b/i.test(title)) return { harvestFlush: flush ?? 1 };
    return {};
  };
  // A milestone phase with no check task of its own (e.g. waiting for pins)
  // gets one every 2 days, so there is always somewhere to report it.
  if (milestone && !def.tasks.some((t) => checkIn(t.title).milestone)) {
    for (let d = 1; d < len; d += 2)
      out.push({
        phase: name,
        title: `Check: ${MILESTONE_LABELS[milestone].toLowerCase()} yet?`,
        dueDate: addDays(start, d),
        recurrenceGroup: `${key}:check`,
        completedAt: null,
        skipped: false,
        remind: false,
        milestone,
      });
  }
  for (const t of def.tasks) {
    const { title, everyNDays, timesPerDay } = resolveTask(t, container);
    const base = {
      phase: name,
      title,
      recurrenceGroup: `${key}:${t.id}`,
      completedAt: null,
      skipped: false,
      remind: !!t.remind,
      ...checkIn(title),
    };
    if (t.type === 'recurring') {
      for (let d = 0; d < len; d += everyNDays)
        for (let i = 1; i <= timesPerDay; i++)
          out.push({ ...base, title: occurrenceTitle(title, i, timesPerDay), dueDate: addDays(start, d) });
    } else {
      const off = t.dayOffset ?? 0;
      const day = Math.min(len - 1, Math.max(0, off >= 0 ? off : len + off));
      out.push({ ...base, dueDate: addDays(start, day) });
    }
  }
  return out;
}

// ---- Reading a schedule -------------------------------------------------------

/** Day number since start (start day = day 0, matching the compare timeline). */
export const batchDay = (startDate: DateStr, today: DateStr) => daysBetween(startDate, today);

export function currentPhase(phases: PhaseInstance[], today: DateStr): PhaseInstance | null {
  if (!phases.length) return null;
  if (today < phases[0].start) return phases[0];
  return phases.find((p) => p.start <= today && today < p.end) ?? phases[phases.length - 1];
}

/** 0..1 progress through the whole planned schedule. */
export function scheduleProgress(phases: PhaseInstance[], today: DateStr): number {
  if (!phases.length) return 0;
  const total = daysBetween(phases[0].start, phases[phases.length - 1].end);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, daysBetween(phases[0].start, today) / total));
}

// ---- Regeneration ---------------------------------------------------------------

export const taskKey = (t: Pick<GeneratedTask, 'recurrenceGroup' | 'title' | 'dueDate'>) =>
  `${t.recurrenceGroup}|${t.title}|${t.dueDate}`;

/**
 * Reconcile a batch's stored tasks with a freshly generated schedule.
 * - Completed and skipped tasks are never regenerated or removed.
 * - Open tasks still in the plan are kept as-is (stable ids; missed ones show as overdue).
 * - Open tasks the plan no longer contains (phases shifted) are dropped.
 * - New plan tasks are added from `fromDate` on, plus any overdue milestone checks.
 * Idempotent: running it twice with the same inputs changes nothing.
 */
export function regenerateTasks<T extends GeneratedTask>(
  existing: T[],
  fresh: GeneratedTask[],
  fromDate: DateStr,
): { keep: T[]; add: GeneratedTask[]; refreshed: boolean } {
  const freshByKey = new Map(fresh.map((t) => [taskKey(t), t]));
  let refreshed = false;
  const keep = existing
    .filter((t) => t.completedAt || t.skipped || freshByKey.has(taskKey(t)))
    .map((t) => {
      // Carry check-in links onto tasks stored before they existed.
      const f = freshByKey.get(taskKey(t));
      if (!f || (f.milestone === t.milestone && f.harvestFlush === t.harvestFlush)) return t;
      refreshed = true;
      return { ...t, milestone: f.milestone, harvestFlush: f.harvestFlush };
    });
  const have = new Set(existing.map(taskKey));
  const add = fresh.filter(
    (t) =>
      !have.has(taskKey(t)) &&
      (t.dueDate >= fromDate || !!t.recurrenceGroup?.endsWith(':overdue-check')),
  );
  return { keep, add, refreshed };
}
