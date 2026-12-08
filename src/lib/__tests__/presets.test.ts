import presets from '../../data/species-presets.json';
import type { Species } from '../types';

const list = presets as unknown as Species[];

describe('species presets', () => {
  it('ships the built-in species', () => {
    expect(list.map((s) => s.id)).toEqual([
      'blue_oyster', 'grey_oyster', 'pink_oyster', 'golden_oyster', 'lions_mane', 'shiitake', 'wine_cap',
    ]);
  });

  it.each(list.map((s) => [s.name, s] as const))('%s has valid phases', (_n, s) => {
    expect(s.phases[0].kind).toBe('colonization');
    expect(s.phases[0].endsOn).toEqual({ type: 'milestone', milestone: 'fully_colonized' });
    const ids = new Set<string>();
    for (const p of s.phases) {
      expect(p.minDays).toBeGreaterThan(0);
      expect(p.maxDays).toBeGreaterThanOrEqual(p.minDays);
      for (const t of p.tasks) {
        expect(ids.has(t.id)).toBe(false);
        ids.add(t.id);
        if (t.type === 'once') expect(typeof t.dayOffset).toBe('number');
      }
    }
  });

  it('matches design-doc colonization ranges', () => {
    const col = Object.fromEntries(list.map((s) => [s.id, [s.phases[0].minDays, s.phases[0].maxDays]]));
    expect(col).toEqual({
      blue_oyster: [10, 21], grey_oyster: [10, 18], pink_oyster: [10, 14], golden_oyster: [10, 18],
      lions_mane: [14, 28], shiitake: [60, 90], wine_cap: [60, 120],
    });
  });
});
