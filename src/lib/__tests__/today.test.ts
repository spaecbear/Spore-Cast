import { completeTask, createBatch, isOpen, reopenTask, skipTask, syncAll, todayGroups } from '../../store/actions';
import { initialState } from '../../store/state';

const setup = (startDate: string) => {
  const s0 = initialState();
  const species = s0.species.find((s) => s.id === 'blue_oyster')!;
  return createBatch(s0, { name: '', species, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate }, startDate);
};

describe('today view and checklist', () => {
  it('names batches by species and count', () => {
    const { batch, state } = setup('2026-01-01');
    expect(batch.name).toBe('Blue oyster #1');
    const species = state.species.find((s) => s.id === 'blue_oyster')!;
    const second = createBatch(state, { name: ' ', species, containerType: 'jar', containerVolumeL: 1, substrate: 'grain', startDate: '2026-01-02' }, '2026-01-02');
    expect(second.batch.name).toBe('Blue oyster #2');
  });

  it('shows due and overdue open tasks, and today\'s handled ones', () => {
    const { state } = setup('2026-01-01');
    // colonization checks on 01-01, 01-04, 01-07
    let groups = todayGroups(state, '2026-01-04');
    expect(groups[0].tasks.map((t) => [t.dueDate, t.missed])).toEqual([['2026-01-04', 1]]);

    const id = groups[0].tasks[0].id;
    let s = skipTask(state, id);
    groups = todayGroups(s, '2026-01-04');
    // today's skipped task stays visible so it can be undone; the missed one was caught up
    expect(groups[0].tasks.map((t) => [t.dueDate, isOpen(t)])).toEqual([['2026-01-04', false]]);
    s = reopenTask(s, id);
    expect(todayGroups(s, '2026-01-04')[0].tasks.every(isOpen)).toBe(true);
  });

  it('sync is idempotent and adds overdue colonization checks', () => {
    const { state } = setup('2026-01-01'); // expected colonized 01-17
    const s1 = syncAll(state, '2026-01-10');
    expect(s1).toBe(state); // nothing changed
    const s2 = syncAll(state, '2026-01-20');
    const checks = s2.tasks.filter((t) => t.recurrenceGroup === 'col:overdue-check').map((t) => t.dueDate);
    expect(checks).toEqual(['2026-01-17', '2026-01-19']);
    // initiation tasks moved out past today instead of piling up as overdue
    expect(s2.tasks.find((t) => t.title.startsWith('Introduce fresh air'))!.dueDate).toBe('2026-01-21');
    expect(syncAll(s2, '2026-01-20')).toBe(s2);
  });

  it('ignores ended batches', () => {
    const { state, batch } = setup('2026-01-01');
    const ended = { ...state, batches: [{ ...batch, status: 'ended' as const }] };
    expect(todayGroups(ended, '2026-01-07')).toEqual([]);
    expect(syncAll(ended, '2026-02-01')).toBe(ended);
  });
});

describe('missed recurring tasks', () => {
  it('collapses to the latest occurrence and catches up when checked', () => {
    const { state } = setup('2026-01-01');
    const [g] = todayGroups(state, '2026-01-07');
    expect(g.tasks).toHaveLength(1);
    expect(g.tasks[0]).toMatchObject({ dueDate: '2026-01-07', missed: 2 });
    const s = completeTask(state, g.tasks[0].id);
    const col = s.tasks.filter((t) => t.recurrenceGroup === 'col:col-check' && t.dueDate <= '2026-01-07');
    expect(col.map((t) => [!!t.completedAt, t.skipped])).toEqual([[false, true], [false, true], [true, false]]);
    expect(todayGroups(s, '2026-01-07')[0].tasks.filter(isOpen)).toEqual([]);
  });
});
