// Fun facts and "what to expect" notes for the built-in species.
import guide from '../data/species-guide.json';
import { daysBetween } from './dates';
import { MILESTONE_ORDER } from './labels';
import type { MilestoneType } from './types';

interface SpeciesGuide {
  facts: string[];
  milestones: Partial<Record<MilestoneType, string>>;
}

const GUIDE = guide as Record<string, SpeciesGuide>;

export const speciesGuide = (speciesId: string): SpeciesGuide | null => GUIDE[speciesId] ?? null;

/** What to look for at a milestone, if this species has a note for it. */
export const milestoneHint = (speciesId: string, m: MilestoneType): string | null => GUIDE[speciesId]?.milestones[m] ?? null;

/**
 * The next milestone worth explaining: the first not yet logged, skipping the
 * optional early ones (first mycelium, 50% colonized) once they are likely past.
 * `colonizedAt` is the estimated full-colonization day number, if known.
 */
export function nextMilestone(logged: Partial<Record<MilestoneType, string>>, day = 0, colonizedAt?: number): MilestoneType | null {
  const past = (m: MilestoneType) =>
    (m === 'first_mycelium' && day >= 5) || (m === 'half_colonized' && colonizedAt !== undefined && day >= colonizedAt / 2);
  return MILESTONE_ORDER.find((m) => m !== 'batch_ended' && !logged[m] && !past(m)) ?? null;
}

/** A fact that changes once a day, so each visit can show something new. */
export function factOfTheDay(speciesId: string, today: string): string | null {
  const facts = GUIDE[speciesId]?.facts;
  if (!facts?.length) return null;
  const n = daysBetween('2026-01-01', today);
  return facts[((n % facts.length) + facts.length) % facts.length];
}
