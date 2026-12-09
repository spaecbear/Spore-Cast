import presets from '../../data/species-presets.json';
import guide from '../../data/species-guide.json';
import { factOfTheDay, milestoneHint, nextMilestone } from '../guide';

describe('species guide', () => {
  it('covers every preset species and milestone', () => {
    const g = guide as Record<string, { facts: string[]; milestones: Record<string, string> }>;
    for (const s of presets as { id: string }[]) {
      expect(g[s.id]?.facts.length).toBeGreaterThan(2);
      for (const m of ['first_mycelium', 'half_colonized', 'fully_colonized', 'first_pins', 'first_harvest', 'second_flush'])
        expect(g[s.id].milestones[m]).toBeTruthy();
    }
  });

  it('picks the next unlogged milestone and rotates facts daily', () => {
    expect(nextMilestone({ first_mycelium: '2026-01-02' })).toBe('half_colonized');
    expect(nextMilestone({}, 2, 20)).toBe('first_mycelium');
    expect(nextMilestone({}, 7, 20)).toBe('half_colonized');
    expect(nextMilestone({}, 12, 20)).toBe('fully_colonized');
    expect(milestoneHint('custom_x', 'first_pins')).toBeNull();
    const a = factOfTheDay('blue_oyster', '2026-03-01');
    expect(a).toBeTruthy();
    expect(factOfTheDay('blue_oyster', '2026-03-02')).not.toBe(a);
  });
});
