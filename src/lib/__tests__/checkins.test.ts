import { generateSchedule } from '../schedule';
import presets from '../../data/species-presets.json';
import type { Species } from '../types';
import { createBatch, logMilestone, milestoneEstimates, previewMilestone } from '../../store/actions';
import { initialState } from '../../store/state';

const blue = (presets as unknown as Species[]).find((s) => s.id === 'blue_oyster')!;

describe('check-ins', () => {
  const sched = generateSchedule({ phases: blue.phases, maxFlushes: blue.maxFlushes, containerType: 'monotub', containerVolumeL: 20, startDate: '2026-01-01' });

  it('links colonization checks to the fully colonized milestone', () => {
    const col = sched.tasks.filter((t) => t.title.startsWith('Check colonization'));
    expect(col.length).toBeGreaterThan(0);
    expect(col.every((t) => t.milestone === 'fully_colonized')).toBe(true);
  });

  it('adds a pins check to phases without one', () => {
    const pins = sched.tasks.filter((t) => t.milestone === 'first_pins');
    expect(pins.length).toBeGreaterThan(0);
    expect(pins[0].title).toBe('Check: first pins yet?');
  });

  it('links harvest tasks to their flush', () => {
    const h = sched.tasks.filter((t) => t.title.startsWith('Harvest'));
    expect(h.map((t) => t.harvestFlush)).toEqual([1, 2, 3]);
  });

  it('previews and applies a milestone shift, keeping later phase lengths', () => {
    let s = initialState();
    const r = createBatch(s, { name: '', species: blue, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: '2026-01-01' }, '2026-01-05');
    s = r.state;
    const id = r.batch.id;
    const shift = previewMilestone(s, id, 'fully_colonized', '2026-01-05', '2026-01-05');
    expect(shift).toMatchObject({ phase: 'Fruiting initiation', to: '2026-01-05' });
    expect(shift!.from > '2026-01-05').toBe(true);
    s = logMilestone(s, id, 'fully_colonized', '2026-01-05', '', '2026-01-05');
    const open = s.tasks.filter((t) => t.batchId === id && t.milestone === 'fully_colonized' && !t.completedAt);
    expect(open).toHaveLength(0);
  });

  it('estimates unlogged milestones and moves them when one is logged', () => {
    let s = initialState();
    const r = createBatch(s, { name: '', species: blue, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: '2026-01-01' }, '2026-01-05');
    s = r.state;
    const id = r.batch.id;
    const est = milestoneEstimates(s, id, '2026-01-05');
    expect(est.fully_colonized! > '2026-01-05').toBe(true);
    expect(est.first_pins! > est.fully_colonized!).toBe(true);
    s = logMilestone(s, id, 'fully_colonized', '2026-01-05', '', '2026-01-05');
    const after = milestoneEstimates(s, id, '2026-01-05');
    expect(after.fully_colonized).toBeUndefined();
    // Initiation keeps its usual length, just starts earlier.
    expect(after.first_pins! < est.first_pins!).toBe(true);
  });
});
