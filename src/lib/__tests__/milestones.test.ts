import {
  addHarvest,
  batchSchedule,
  completeTask,
  createBatch,
  endBatch,
  logMilestone,
  nextFlushNumber,
  removeMilestone,
  reopenBatch,
} from '../../store/actions';
import { initialState } from '../../store/state';
import { generateSchedule } from '../schedule';

const START = '2026-01-01';
const setup = () => {
  const s0 = initialState();
  const species = s0.species.find((s) => s.id === 'blue_oyster')!;
  return createBatch(s0, { name: '', species, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: START }, START);
};
const tasksOf = (s: ReturnType<typeof setup>['state']) => s.tasks;
const fae = (s: ReturnType<typeof setup>['state']) => tasksOf(s).filter((t) => t.title.startsWith('Introduce fresh air'));

describe('logging milestones regenerates the schedule', () => {
  it('early full colonization pulls fruiting forward, keeping finished tasks', () => {
    const { state, batch } = setup();
    expect(fae(state).map((t) => t.dueDate)).toEqual(['2026-01-17']);
    const firstCheck = state.tasks.find((t) => t.dueDate === START)!;
    let s = completeTask(state, firstCheck.id);
    s = logMilestone(s, batch.id, 'fully_colonized', '2026-01-11', '', '2026-01-11');
    expect(fae(s).map((t) => t.dueDate)).toEqual(['2026-01-11']);
    expect(s.tasks.find((t) => t.id === firstCheck.id)!.completedAt).toBeTruthy();
    // no colonization tasks left after the milestone
    expect(s.tasks.some((t) => t.phase === 'Colonization' && t.dueDate >= '2026-01-11' && !t.completedAt)).toBe(false);
  });

  it('re-dating replaces the milestone; removing it restores the plan', () => {
    const { state, batch } = setup();
    let s = logMilestone(state, batch.id, 'fully_colonized', '2026-01-11', '', '2026-01-11');
    s = logMilestone(s, batch.id, 'fully_colonized', '2026-01-13', '', '2026-01-11');
    expect(s.milestones.filter((m) => m.type === 'fully_colonized')).toHaveLength(1);
    expect(fae(s).map((t) => t.dueDate)).toEqual(['2026-01-13']);
    s = removeMilestone(s, batch.id, 'fully_colonized', '2026-01-11');
    expect(fae(s).map((t) => t.dueDate)).toEqual(['2026-01-17']);
  });

  it('first pins ends initiation and starts fruiting that day', () => {
    const { state, batch } = setup();
    let s = logMilestone(state, batch.id, 'fully_colonized', '2026-01-11', '', '2026-01-11');
    s = logMilestone(s, batch.id, 'first_pins', '2026-01-13', '', '2026-01-13');
    const fruit = batchSchedule(s, s.batches[0], '2026-01-13').phases.find((p) => p.key === 'fruit#1')!;
    expect(fruit.start).toBe('2026-01-13');
  });
});

describe('harvests', () => {
  it('number flushes, log first harvest / second flush, and end the fruiting phase', () => {
    const { state, batch } = setup();
    expect(nextFlushNumber(state, batch.id)).toBe(1);
    let s = addHarvest(state, { batchId: batch.id, flushNumber: 1, date: '2026-01-30', weightG: 410 }, '2026-01-30');
    expect(nextFlushNumber(s, batch.id)).toBe(2);
    expect(s.milestones.map((m) => [m.type, m.date])).toEqual([['first_harvest', '2026-01-30']]);
    const phases = batchSchedule(s, s.batches[0], '2026-01-30').phases;
    expect(phases.find((p) => p.key === 'fruit#1')!.end).toBe('2026-01-31');
    expect(phases.find((p) => p.key === 'rest#1')!.start).toBe('2026-01-31');
    s = addHarvest(s, { batchId: batch.id, flushNumber: 2, date: '2026-02-20', weightG: 200 }, '2026-02-20');
    expect(s.milestones.find((m) => m.type === 'second_flush')!.date).toBe('2026-02-20');
  });

  it('generator: harvest before the phase start is clamped', () => {
    const { batch } = setup();
    const sched = generateSchedule({ ...batch, startDate: START, harvests: { 1: '2025-12-01' } });
    const f1 = sched.phases.find((p) => p.key === 'fruit#1')!;
    expect(f1.end > f1.start).toBe(true);
  });
});

describe('ending a batch', () => {
  it('records the reason, drops open tasks, keeps done ones, and can be undone', () => {
    const { state, batch } = setup();
    const done = state.tasks[0];
    let s = completeTask(state, done.id);
    s = endBatch(s, batch.id, 'contaminated', '2026-01-09');
    expect(s.batches[0]).toMatchObject({ status: 'ended', endReason: 'contaminated' });
    expect(s.tasks.map((t) => t.id)).toEqual([done.id]);
    expect(s.milestones.find((m) => m.type === 'batch_ended')!.date).toBe('2026-01-09');
    s = reopenBatch(s, batch.id, '2026-01-09');
    expect(s.batches[0].status).toBe('active');
    expect(s.tasks.length).toBeGreaterThan(1);
    expect(s.milestones.some((m) => m.type === 'batch_ended')).toBe(false);
  });
});
