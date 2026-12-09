// Weights are stored in grams; display follows the user's unit setting.
export const G_PER_OZ = 28.349523125;

export const gToOz = (g: number) => g / G_PER_OZ;
export const ozToG = (oz: number) => oz * G_PER_OZ;

export function formatWeight(g: number, unit: 'g' | 'oz'): string {
  if (unit === 'oz') return `${(Math.round(gToOz(g) * 10) / 10).toLocaleString()} oz`;
  return `${Math.round(g).toLocaleString()} g`;
}

/** Parse a user-entered weight in the given unit into grams (null if invalid). */
export function parseWeight(text: string, unit: 'g' | 'oz'): number | null {
  const v = parseFloat(text.replace(',', '.'));
  if (!isFinite(v) || v <= 0) return null;
  return unit === 'oz' ? ozToG(v) : v;
}

export type YieldMeasure = 'weight' | 'count';

export const formatCount = (n: number) => `${Math.round(n).toLocaleString()} mushroom${Math.round(n) === 1 ? '' : 's'}`;

/** A harvest or total as recorded: weight, count, or both ("350 g · 12 mushrooms"). */
export function formatYield(g: number, count: number, unit: 'g' | 'oz'): string {
  const parts = [g > 0 && formatWeight(g, unit), count > 0 && formatCount(count)].filter(Boolean);
  return parts.length ? parts.join(' · ') : '—';
}

/** One measure's value, formatted. */
export const formatMeasure = (v: number, measure: YieldMeasure, unit: 'g' | 'oz') =>
  measure === 'weight' ? formatWeight(v, unit) : formatCount(v);

/** Weight when anything was weighed, otherwise count. */
export const preferredMeasure = (totalG: number, totalCount: number): YieldMeasure =>
  totalG > 0 || totalCount === 0 ? 'weight' : 'count';

/** Parse a whole number of mushrooms (null if blank or invalid). */
export function parseCount(text: string): number | null {
  const v = parseInt(text, 10);
  return isFinite(v) && v > 0 ? v : null;
}
