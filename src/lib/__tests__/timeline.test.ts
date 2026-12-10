import presets from '../../data/species-presets.json';
import { generateSchedule } from '../schedule';
import { timelineSteps } from '../timeline';
import type { Species } from '../types';

const blue = (presets as unknown as Species[]).find((s) => s.id === 'blue_oyster')!;

describe('timelineSteps', () => {
  const today = '2026-01-05';
  const sched = generateSchedule({ phases: blue.phases, maxFlushes: blue.maxFlushes, containerType: 'grow_bag', containerVolumeL: 5, startDate: '2026-01-01', today });
  const steps = timelineSteps(sched, blue.phases, {}, today);

  it('marks progress and phase status', () => {
    expect(steps[0]).toMatchObject({ kind: 'colonization', status: 'current', dayInPhase: 5 });
    expect(steps[1].status).toBe('upcoming');
  });

  it('summarizes routines and one-off steps', () => {
    const init = steps[1];
    expect(init.routines).toContainEqual({ title: 'Mist walls', detail: '2× a day' });
    expect(init.routines).toContainEqual({ title: 'Check: first pins yet?', detail: 'every 2 days' });
    expect(init.oneOffs[0]).toMatchObject({ date: init.start, title: 'Introduce fresh air, light and humidity' });
  });

  it('closes phases with their milestone', () => {
    expect(steps[0].milestone).toMatchObject({ type: 'fully_colonized', logged: false, date: steps[0].end });
    const fruit1 = steps.find((s) => s.kind === 'fruiting')!;
    expect(fruit1.milestone?.type).toBe('first_harvest');
    expect(steps.filter((s) => s.kind === 'rest').every((s) => s.milestone === null)).toBe(true);
  });
});
