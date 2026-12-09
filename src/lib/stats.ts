// Derived batch stats, computed at read time (never stored).
import { daysBetween } from './dates';
import type { Batch, Harvest, Milestone, MilestoneType } from './types';

export interface BatchStats {
  daysToColonize: number | null;
  daysToFirstPins: number | null;
  daysToFirstHarvest: number | null;
  durationDays: number | null; // start to "Batch ended"
  totalYieldG: number;
  /** Mushrooms picked, summed over harvests that were counted. */
  totalCount: number;
  flushes: number;
  /** Fresh yield / dry substrate weight, as a percentage. */
  biologicalEfficiency: number | null;
  /** Day (since start) each logged milestone hit. */
  milestoneDays: Partial<Record<MilestoneType, number>>;
}

export function batchStats(batch: Batch, milestones: Milestone[], harvests: Harvest[]): BatchStats {
  const ms = milestones.filter((m) => m.batchId === batch.id);
  const hs = harvests.filter((h) => h.batchId === batch.id);
  const milestoneDays: Partial<Record<MilestoneType, number>> = {};
  for (const m of ms) {
    const d = daysBetween(batch.startDate, m.date);
    if (milestoneDays[m.type] === undefined || d < milestoneDays[m.type]!) milestoneDays[m.type] = d;
  }
  const firstHarvestDate = hs.map((h) => h.date).sort()[0];
  const harvestDay = firstHarvestDate ? daysBetween(batch.startDate, firstHarvestDate) : undefined;
  const daysToFirstHarvest = [milestoneDays.first_harvest, harvestDay].filter((x): x is number => x !== undefined);
  const total = hs.reduce((n, h) => n + h.weightG, 0);
  return {
    daysToColonize: milestoneDays.fully_colonized ?? null,
    daysToFirstPins: milestoneDays.first_pins ?? null,
    daysToFirstHarvest: daysToFirstHarvest.length ? Math.min(...daysToFirstHarvest) : null,
    durationDays: milestoneDays.batch_ended ?? null,
    totalYieldG: total,
    totalCount: hs.reduce((n, h) => n + (h.count ?? 0), 0),
    flushes: new Set(hs.map((h) => h.flushNumber)).size,
    biologicalEfficiency: batch.dryWeightG ? (total / batch.dryWeightG) * 100 : null,
    milestoneDays,
  };
}

export const average = (xs: (number | null)[]): number | null => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
