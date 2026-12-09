// Core domain types shared by the DB layer, schedule generator and UI.

export type SpeciesCategory = 'indoor' | 'outdoor';

export type ContainerType =
  | 'monotub'
  | 'shoebox'
  | 'grow_bag'
  | 'jar'
  | 'bucket'
  | 'outdoor_bed';

export type Substrate =
  | 'coco_verm'
  | 'hardwood_sawdust'
  | 'supplemented_hardwood'
  | 'straw'
  | 'coffee_grounds'
  | 'grain'
  | 'wood_chips';

export type MilestoneType =
  | 'first_mycelium'
  | 'half_colonized'
  | 'fully_colonized'
  | 'first_pins'
  | 'first_harvest'
  | 'second_flush'
  | 'batch_ended';

/** Phase kinds drive generator behaviour (e.g. rest/fruiting repeat per flush). */
export type PhaseKind = 'colonization' | 'initiation' | 'fruiting' | 'rest' | 'custom';

/**
 * How a task's frequency adapts to the container.
 * - 'misting': times/day is replaced by the container-based misting rule.
 *   Outdoor beds swap it for a watering task every 2-3 days.
 */
export type TaskScaling = 'none' | 'misting';

export interface TaskDef {
  id: string;
  title: string;
  type: 'recurring' | 'once';
  /** recurring: run every N days (default 1). */
  everyNDays?: number;
  /** recurring: N times on each due day (default 1). */
  timesPerDay?: number;
  /** once: day offset within the phase (0 = first day; negative counts from the end, -1 = last day). */
  dayOffset?: number;
  scaling?: TaskScaling;
  /** Suggest a per-task reminder notification (time-sensitive). */
  remind?: boolean;
}

export type PhaseEnd =
  | { type: 'milestone'; milestone: MilestoneType }
  | { type: 'fixed' };

export interface PhaseDef {
  id: string;
  name: string;
  kind: PhaseKind;
  minDays: number;
  maxDays: number;
  /** Colonization length scales with container volume (low/mid/high of range). */
  scalesWithVolume?: boolean;
  endsOn: PhaseEnd;
  tasks: TaskDef[];
}

export interface Species {
  id: string;
  name: string;
  category: SpeciesCategory;
  defaultSubstrate: Substrate;
  /** null = seasonal / open-ended. */
  maxFlushes: number | null;
  notes: string;
  phases: PhaseDef[];
  isCustom: boolean;
}

export type BatchStatus = 'active' | 'ended';
export type EndReason = 'harvested_out' | 'contaminated' | 'abandoned';

export interface Batch {
  id: string;
  name: string;
  speciesId: string;
  containerType: ContainerType;
  containerVolumeL: number;
  substrate: Substrate;
  startDate: string; // yyyy-MM-dd
  status: BatchStatus;
  endReason: EndReason | null;
  notes: string;
  dryWeightG: number | null;
  /** Snapshot of the species phases used to generate this batch's schedule. */
  phases: PhaseDef[];
  maxFlushes: number | null;
}

export interface Task {
  id: string;
  batchId: string;
  phase: string; // phase name, e.g. "Fruiting (flush 2)"
  title: string;
  dueDate: string; // yyyy-MM-dd
  recurrenceGroup: string | null;
  completedAt: string | null;
  skipped: boolean;
  remind: boolean;
  /** Check-in: ticking it asks whether this milestone has happened (and when). */
  milestone?: MilestoneType;
  /** Harvest check-in: ticking it opens the harvest log for this flush. */
  harvestFlush?: number;
}

export interface Milestone {
  id: string;
  batchId: string;
  type: MilestoneType;
  date: string;
  note: string;
}

export type ContaminationType = 'green_mold' | 'cobweb' | 'bacterial' | 'other';

export interface Observation {
  id: string;
  batchId: string;
  date: string;
  text: string;
  photoUri: string | null;
  isContamination: boolean;
  contaminationType: ContaminationType | null;
}

export interface Harvest {
  id: string;
  batchId: string;
  flushNumber: number;
  date: string;
  /** Fresh weight; 0 when only counted. */
  weightG: number;
  /** Number of mushrooms picked, if counted. */
  count?: number | null;
}

export interface Settings {
  digestTime: string; // HH:mm
  eveningNudgeEnabled: boolean;
  nudgeTime: string; // HH:mm
  /** Separate reminders for time-sensitive tasks (fresh air, harvest window). */
  taskRemindersEnabled: boolean;
  reminderTime: string; // HH:mm
  weightUnit: 'g' | 'oz';
  tempUnit: 'F' | 'C';
  /** Light / dark ("espresso") / follow the phone. */
  theme: 'system' | 'light' | 'dark';
}

export const DEFAULT_SETTINGS: Settings = {
  digestTime: '08:00',
  eveningNudgeEnabled: true,
  nudgeTime: '20:00',
  taskRemindersEnabled: true,
  reminderTime: '12:00',
  weightUnit: 'g',
  tempUnit: 'F',
  theme: 'system',
};
