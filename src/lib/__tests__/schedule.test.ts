import presets from '../../data/species-presets.json';
import {
  batchDay,
  currentPhase,
  generateSchedule,
  phaseDuration,
  regenerateTasks,
  resolveTask,
  volumeClass,
  type ScheduleInput,
} from '../schedule';
import type { Species } from '../types';

const species = Object.fromEntries((presets as unknown as Species[]).map((s) => [s.id, s]));
const blue = species.blue_oyster;

const input = (over: Partial<ScheduleInput> = {}): ScheduleInput => ({
  phases: blue.phases,
  maxFlushes: blue.maxFlushes,
  containerType: 'monotub',
  containerVolumeL: 20,
  startDate: '2026-01-01',
  ...over,
});

describe('container scaling', () => {
  it('classifies volume', () => {
    expect([volumeClass(2), volumeClass(6), volumeClass(30), volumeClass(31)]).toEqual([
      'small', 'medium', 'medium', 'large',
    ]);
  });

  it('picks low/mid/high of the colonization range', () => {
    const col = blue.phases[0]; // 10..21
    expect(phaseDuration(col, 1)).toBe(10);
    expect(phaseDuration(col, 20)).toBe(16);
    expect(phaseDuration(col, 60)).toBe(21);
  });

  it('scales misting by container and swaps to watering outdoors', () => {
    const mist = blue.phases[2].tasks.find((t) => t.scaling === 'misting')!;
    expect(resolveTask(mist, 'monotub')).toMatchObject({ title: 'Mist walls', timesPerDay: 1 });
    expect(resolveTask(mist, 'grow_bag').timesPerDay).toBe(2);
    expect(resolveTask(mist, 'shoebox').timesPerDay).toBe(2);
    expect(resolveTask(mist, 'jar').timesPerDay).toBe(3);
    expect(resolveTask(mist, 'outdoor_bed')).toEqual({ title: 'Water bed (skip if it rained)', everyNDays: 2, timesPerDay: 1 });
  });

  it('splits N-times-a-day tasks into separate checkable tasks', () => {
    const sched = generateSchedule(input({ containerType: 'jar', containerVolumeL: 1 }));
    const fruiting = sched.phases.find((p) => p.kind === 'fruiting')!;
    const mists = sched.tasks.filter((t) => t.dueDate === fruiting.start && t.title.startsWith('Mist walls'));
    expect(mists.map((t) => t.title)).toEqual(['Mist walls (1 of 3)', 'Mist walls (2 of 3)', 'Mist walls (3 of 3)']);
  });
});

describe('generateSchedule', () => {
  it('walks phases with a fruiting/rest cycle per flush and no final rest', () => {
    const { phases } = generateSchedule(input());
    expect(phases.map((p) => p.name)).toEqual([
      'Colonization',
      'Fruiting initiation',
      'Fruiting (flush 1)',
      'Rest and rehydrate (flush 1)',
      'Fruiting (flush 2)',
      'Rest and rehydrate (flush 2)',
      'Fruiting (flush 3)',
    ]);
    // contiguous
    for (let i = 1; i < phases.length; i++) expect(phases[i].start).toBe(phases[i - 1].end);
    expect(phases[0]).toMatchObject({ start: '2026-01-01', end: '2026-01-17' }); // 16 days
  });

  it('writes no misting during colonization and dated tasks afterwards', () => {
    const { tasks } = generateSchedule(input());
    const col = tasks.filter((t) => t.phase === 'Colonization');
    expect(col.every((t) => !/^mist/i.test(t.title))).toBe(true);
    expect(col.map((t) => t.dueDate)).toEqual([
      '2026-01-01', '2026-01-04', '2026-01-07', '2026-01-10', '2026-01-13', '2026-01-16',
    ]);
    const fae = tasks.find((t) => t.title.startsWith('Introduce fresh air'))!;
    expect(fae).toMatchObject({ dueDate: '2026-01-17', remind: true });
    const sorted = [...tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    expect(tasks).toEqual(sorted);
  });

  it('puts negative-offset tasks (harvest) on the last day of the phase', () => {
    const { phases, tasks } = generateSchedule(input());
    const f1 = phases.find((p) => p.key === 'fruit#1')!;
    const harvest = tasks.find((t) => t.phase === f1.name && t.title.startsWith('Harvest'))!;
    expect(harvest.dueDate < f1.end).toBe(true);
    expect(harvest.dueDate).toBe(new Date(Date.parse(f1.end) - 864e5).toISOString().slice(0, 10));
  });

  it('gives a single fruiting window for seasonal species', () => {
    const wc = species.wine_cap;
    const { phases, tasks } = generateSchedule(
      input({ phases: wc.phases, maxFlushes: wc.maxFlushes, containerType: 'outdoor_bed', containerVolumeL: 200 }),
    );
    expect(phases.map((p) => p.name)).toEqual(['Colonization', 'Fruiting (seasonal)']);
    expect(phases[0]).toMatchObject({ start: '2026-01-01', end: '2026-05-01' }); // 120 days, large
    const water = tasks.filter((t) => t.title.startsWith('Water bed') && t.phase === 'Colonization');
    expect(water[1].dueDate).toBe('2026-01-03');
  });

  it('ends a phase on the day its milestone is logged and shifts later phases', () => {
    const early = generateSchedule(input({ milestones: { fully_colonized: '2026-01-11' } }));
    expect(early.phases[0].end).toBe('2026-01-11');
    expect(early.phases[1].start).toBe('2026-01-11');
    const late = generateSchedule(input({ milestones: { fully_colonized: '2026-01-25' } }));
    expect(late.phases[1].start).toBe('2026-01-25');
  });

  it('holds an overdue milestone phase open with checks every 2 days', () => {
    const { phases, tasks } = generateSchedule(input({ today: '2026-01-22' })); // expected end 01-17
    expect(phases[0]).toMatchObject({ overdue: true, end: '2026-01-23' });
    expect(phases[1].start).toBe('2026-01-23');
    const checks = tasks.filter((t) => t.recurrenceGroup === 'col:overdue-check').map((t) => t.dueDate);
    expect(checks).toEqual(['2026-01-17', '2026-01-19', '2026-01-21']);
    // regular colonization checks stop at the expected end
    const regular = tasks.filter((t) => t.recurrenceGroup === 'col:col-check');
    expect(regular.every((t) => t.dueDate < '2026-01-17')).toBe(true);
  });

  it('is not overdue before the expected date', () => {
    const { phases } = generateSchedule(input({ today: '2026-01-10' }));
    expect(phases[0]).toMatchObject({ overdue: false, end: '2026-01-17' });
  });
});

describe('reading and regenerating', () => {
  it('reports day count and current phase', () => {
    const { phases } = generateSchedule(input());
    expect(batchDay('2026-01-01', '2026-01-13')).toBe(12);
    expect(currentPhase(phases, '2026-01-13')!.name).toBe('Colonization');
    expect(currentPhase(phases, '2026-01-17')!.name).toBe('Fruiting initiation');
  });

  it('keeps completed, skipped and past tasks; replaces only future open ones', () => {
    const before = generateSchedule(input()).tasks.map((t, i) => ({ ...t, id: `t${i}` }));
    const done = before.find((t) => t.dueDate === '2026-01-13')!;
    done.completedAt = '2026-01-13T09:00:00';
    const skipped = before.find((t) => t.dueDate === '2026-01-16')!;
    skipped.skipped = true;

    const fresh = generateSchedule(input({ milestones: { fully_colonized: '2026-01-12' } })).tasks;
    const { keep, add } = regenerateTasks(before, fresh, '2026-01-12');

    expect(keep).toContain(done);
    expect(keep).toContain(skipped);
    // the old fresh-air task (planned 01-17) is dropped, a new one lands on 01-12
    expect(keep.some((t) => t.title.startsWith('Introduce fresh air'))).toBe(false);
    expect(add.every((t) => t.dueDate >= '2026-01-12')).toBe(true);
    expect(add.find((t) => t.title.startsWith('Introduce fresh air'))!.dueDate).toBe('2026-01-12');
    // missed colonization checks before the shift stay (they are still in the plan)
    expect(keep.some((t) => t.dueDate === '2026-01-10' && !t.completedAt)).toBe(true);
  });

  it('is idempotent and adds overdue checks dated in the past', () => {
    const base = generateSchedule(input()).tasks.map((t, i) => ({ ...t, id: `t${i}` }));
    const fresh = generateSchedule(input({ today: '2026-01-22' })).tasks;
    const r1 = regenerateTasks(base, fresh, '2026-01-22');
    expect(r1.add.filter((t) => t.recurrenceGroup === 'col:overdue-check').map((t) => t.dueDate)).toEqual([
      '2026-01-17', '2026-01-19', '2026-01-21',
    ]);
    const merged = [...r1.keep, ...r1.add.map((t, i) => ({ ...t, id: `n${i}` }))];
    const r2 = regenerateTasks(merged, fresh, '2026-01-22');
    expect(r2.add).toEqual([]);
    expect(r2.keep).toHaveLength(merged.length);
  });
});

describe('later evidence', () => {
  it('does not hold colonization open once pins are logged', () => {
    const { phases } = generateSchedule(input({ today: '2026-02-01', milestones: { first_pins: '2026-01-25' } }));
    expect(phases[0]).toMatchObject({ overdue: false, end: '2026-01-17' });
    expect(phases[1]).toMatchObject({ start: '2026-01-17', end: '2026-01-25' });
  });
});
