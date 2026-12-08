import { buildNotificationPlan, digestBody, MAX_PENDING } from '../../notifications/plan';
import { completeTask, createBatch, endBatch } from '../../store/actions';
import { initialState, type AppState } from '../../store/state';

const START = '2026-01-01';
function setup(): AppState {
  let s = initialState();
  const blue = s.species.find((x) => x.id === 'blue_oyster')!;
  const lm = s.species.find((x) => x.id === 'lions_mane')!;
  s = createBatch(s, { name: 'Blue Oyster #3', species: blue, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: START }, START).state;
  s = createBatch(s, { name: "Lion's Mane #1", species: lm, containerType: 'grow_bag', containerVolumeL: 3, substrate: 'hardwood_sawdust', startDate: START }, START).state;
  return s;
}
const early = new Date(2026, 0, 1, 6, 0); // 06:00 on start day

describe('notification plan', () => {
  it('schedules a morning digest and evening nudge for days with tasks', () => {
    const plan = buildNotificationPlan(setup(), early, START);
    const day1 = plan.filter((n) => n.id.endsWith('2026-01-01'));
    expect(day1.map((n) => [n.kind, n.at.getHours()])).toEqual([['digest', 8], ['nudge', 20]]);
    expect(day1[0].body).toBe("2 tasks today: check colonization (keep dark, no misting) Blue Oyster #3, check colonization (keep dark, no misting) Lion's Mane #1");
    // 01-02 has no tasks (checks every 3 days) -> nothing
    expect(plan.some((n) => n.id.endsWith('2026-01-02'))).toBe(false);
  });

  it('drops times already passed and the nudge once everything is done', () => {
    let s = setup();
    const lunch = new Date(2026, 0, 1, 12, 0);
    expect(buildNotificationPlan(s, lunch, START).filter((n) => n.id.endsWith('01-01')).map((n) => n.kind)).toEqual(['nudge']);
    for (const t of s.tasks.filter((t) => t.dueDate === START)) s = completeTask(s, t.id);
    expect(buildNotificationPlan(s, lunch, START).some((n) => n.id.endsWith('01-01'))).toBe(false);
  });

  it('honours settings: nudge off, custom times, task reminders', () => {
    let s = setup();
    s = { ...s, settings: { ...s.settings, eveningNudgeEnabled: false, digestTime: '07:15' } };
    const plan = buildNotificationPlan(s, early, START);
    expect(plan.some((n) => n.kind === 'nudge')).toBe(false);
    expect(plan[0].at.getHours() * 60 + plan[0].at.getMinutes()).toBe(7 * 60 + 15);
    // Lion's mane 3 L bag: colonization 14 days, so the fresh-air reminder is on day 14, outside the 7-day horizon
    const later = buildNotificationPlan(s, new Date(2026, 0, 14, 6), '2026-01-14');
    const reminder = later.find((n) => n.kind === 'task');
    expect(reminder).toMatchObject({ title: "Lion's Mane #1" });
    expect(reminder!.at.getHours()).toBe(12);
    const off = buildNotificationPlan({ ...s, settings: { ...s.settings, taskRemindersEnabled: false } }, new Date(2026, 0, 14, 6), '2026-01-14');
    expect(off.some((n) => n.kind === 'task')).toBe(false);
  });

  it('ignores ended batches and stays under the iOS cap', () => {
    let s = setup();
    for (const b of s.batches) s = endBatch(s, b.id, 'abandoned', START);
    expect(buildNotificationPlan(s, early, START)).toEqual([]);
    expect(buildNotificationPlan(setup(), early, START).length).toBeLessThanOrEqual(MAX_PENDING);
  });

  it('truncates long digests', () => {
    const s = setup();
    const many = Array.from({ length: 5 }, (_, i) => ({ ...s.tasks[0], id: `x${i}`, title: `Task ${i}` }));
    const body = digestBody(many, new Map(s.batches.map((b) => [b.id, b])));
    expect(body.startsWith('5 tasks today: task 0 Blue Oyster #3, task 1')).toBe(true);
    expect(body.endsWith('…')).toBe(true);
  });
});
