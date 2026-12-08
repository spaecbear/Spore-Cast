// Pure notification planning: which local notifications should exist right now.
// The scheduler (./scheduler.ts) cancels everything and re-creates this plan
// whenever tasks, batches or settings change, so the plan only needs to be
// correct for the current state.
import { addDays, type DateStr } from '../lib/dates';
import type { Batch, Task } from '../lib/types';
import type { AppState } from '../store/state';

export type NotificationKind = 'digest' | 'nudge' | 'task';

export interface PlannedNotification {
  id: string;
  kind: NotificationKind;
  /** Local wall-clock time to fire. */
  at: Date;
  title: string;
  body: string;
}

/** Days ahead to schedule. iOS caps pending notifications at 64. */
export const HORIZON_DAYS = 7;
export const MAX_PENDING = 60;

const at = (date: DateStr, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m, 0, 0);
};

const open = (t: Task) => !t.completedAt && !t.skipped;

/** "spritz Blue Oyster #3": lower-case the first letter of the task for running text. */
const phrase = (t: Task, b: Batch | undefined) =>
  `${t.title.charAt(0).toLowerCase()}${t.title.slice(1)}${b ? ` ${b.name}` : ''}`;

export function digestBody(tasks: Task[], batches: Map<string, Batch>, maxItems = 3): string {
  const n = tasks.length;
  const items = tasks.slice(0, maxItems).map((t) => phrase(t, batches.get(t.batchId)));
  return `${n} task${n === 1 ? '' : 's'} today: ${items.join(', ')}${n > maxItems ? '…' : ''}`;
}

export function buildNotificationPlan(state: AppState, now: Date, today: DateStr): PlannedNotification[] {
  const { settings } = state;
  const active = new Map(state.batches.filter((b) => b.status === 'active').map((b) => [b.id, b]));
  const openTasks = state.tasks.filter((t) => active.has(t.batchId) && open(t));
  const out: PlannedNotification[] = [];

  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(today, i);
    // Today includes anything overdue; future days only their own tasks.
    const due = openTasks
      .filter((t) => (i === 0 ? t.dueDate <= day : t.dueDate === day))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
    if (!due.length) continue;

    out.push({
      id: `digest-${day}`,
      kind: 'digest',
      at: at(day, settings.digestTime),
      title: 'Good morning, grower',
      body: digestBody(due, active),
    });

    if (settings.eveningNudgeEnabled) {
      // Re-planned on every change: once everything is checked, today's nudge disappears.
      out.push({
        id: `nudge-${day}`,
        kind: 'nudge',
        at: at(day, settings.nudgeTime),
        title: 'Still on the list',
        body: `${due.length} task${due.length === 1 ? '' : 's'} left today. A quick check before bed?`,
      });
    }

    if (settings.taskRemindersEnabled) {
      for (const t of due.filter((x) => x.remind && x.dueDate === day)) {
        out.push({
          id: `task-${t.id}`,
          kind: 'task',
          at: at(day, settings.reminderTime),
          title: active.get(t.batchId)?.name ?? 'Reminder',
          body: `Time-sensitive: ${t.title}`,
        });
      }
    }
  }

  return out
    .filter((n) => n.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_PENDING);
}
