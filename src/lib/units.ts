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
