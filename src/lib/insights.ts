// Derived views for History: growth curves, flush totals, journal timeline and overview.
import { daysBetween } from './dates';
import { MILESTONE_LABELS } from './labels';
import { average, batchStats } from './stats';
import type { Batch, Harvest, Milestone, Observation, Species } from './types';

export interface YieldPoint {
  day: number;
  date: string;
  flush: number;
  weightG: number;
  cumulativeG: number;
}

/** Cumulative yield over time, one point per harvest (chronological). */
export function yieldCurve(batch: Batch, harvests: Harvest[]): YieldPoint[] {
  let total = 0;
  return harvests
    .filter((h) => h.batchId === batch.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.flushNumber - b.flushNumber)
    .map((h) => {
      total += h.weightG;
      return { day: daysBetween(batch.startDate, h.date), date: h.date, flush: h.flushNumber, weightG: h.weightG, cumulativeG: total };
    });
}

/** Total weight per flush number, ascending. */
export function flushTotals(batchId: string, harvests: Harvest[]): { flush: number; weightG: number }[] {
  const by = new Map<number, number>();
  for (const h of harvests) if (h.batchId === batchId) by.set(h.flushNumber, (by.get(h.flushNumber) ?? 0) + h.weightG);
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([flush, weightG]) => ({ flush, weightG }));
}

export type JournalEntry =
  | { kind: 'note'; date: string; day: number; observation: Observation }
  | { kind: 'milestone'; date: string; day: number; label: string; note: string }
  | { kind: 'harvest'; date: string; day: number; flush: number; weightG: number };

const KIND_ORDER = { milestone: 0, harvest: 1, note: 2 };

/** Notes, milestones and harvests for one batch, newest first. */
export function batchJournal(batch: Batch, milestones: Milestone[], observations: Observation[], harvests: Harvest[]): JournalEntry[] {
  const day = (d: string) => daysBetween(batch.startDate, d);
  const entries: JournalEntry[] = [
    ...milestones
      .filter((m) => m.batchId === batch.id)
      .map((m): JournalEntry => ({ kind: 'milestone', date: m.date, day: day(m.date), label: MILESTONE_LABELS[m.type], note: m.note })),
    ...harvests
      .filter((h) => h.batchId === batch.id)
      .map((h): JournalEntry => ({ kind: 'harvest', date: h.date, day: day(h.date), flush: h.flushNumber, weightG: h.weightG })),
    ...observations
      .filter((o) => o.batchId === batch.id)
      .map((o): JournalEntry => ({ kind: 'note', date: o.date, day: day(o.date), observation: o })),
  ];
  return entries.sort((a, b) => b.date.localeCompare(a.date) || KIND_ORDER[b.kind] - KIND_ORDER[a.kind]);
}

/** Latest note text and photo count, for History cards. */
export function noteSummary(batchId: string, observations: Observation[]): { latest: Observation | null; notes: number; photos: number } {
  const mine = observations.filter((o) => o.batchId === batchId).sort((a, b) => b.date.localeCompare(a.date));
  return {
    latest: mine.find((o) => o.text.trim()) ?? null,
    notes: mine.length,
    photos: mine.filter((o) => o.photoUri).length,
  };
}

export interface SpeciesSummary {
  speciesId: string;
  name: string;
  grows: number;
  contaminated: number;
  totalYieldG: number;
  avgYieldG: number | null;
  avgDaysToFirstHarvest: number | null;
}

export interface HistoryOverview {
  grows: number;
  contaminated: number;
  totalYieldG: number;
  bySpecies: SpeciesSummary[];
}

/** Totals across finished batches. Averages skip batches that never fruited. */
export function historyOverview(batches: Batch[], species: Species[], milestones: Milestone[], harvests: Harvest[]): HistoryOverview {
  const ended = batches.filter((b) => b.status === 'ended');
  const stats = new Map(ended.map((b) => [b.id, batchStats(b, milestones, harvests)]));
  const ids = [...new Set(ended.map((b) => b.speciesId))];
  const bySpecies = ids
    .map((id): SpeciesSummary => {
      const bs = ended.filter((b) => b.speciesId === id);
      const st = bs.map((b) => stats.get(b.id)!);
      const fruited = st.filter((s) => s.totalYieldG > 0);
      return {
        speciesId: id,
        name: species.find((s) => s.id === id)?.name ?? 'Unknown',
        grows: bs.length,
        contaminated: bs.filter((b) => b.endReason === 'contaminated').length,
        totalYieldG: st.reduce((n, s) => n + s.totalYieldG, 0),
        avgYieldG: average(fruited.map((s) => s.totalYieldG)),
        avgDaysToFirstHarvest: average(st.map((s) => s.daysToFirstHarvest)),
      };
    })
    .sort((a, b) => b.totalYieldG - a.totalYieldG || a.name.localeCompare(b.name));
  return {
    grows: ended.length,
    contaminated: ended.filter((b) => b.endReason === 'contaminated').length,
    totalYieldG: bySpecies.reduce((n, s) => n + s.totalYieldG, 0),
    bySpecies,
  };
}
