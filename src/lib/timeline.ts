// Step-by-step view of a batch's schedule: phases with their routines, one-off steps and milestones.
import { addDays, daysBetween, type DateStr } from './dates';
import type { Schedule } from './schedule';
import type { MilestoneType, PhaseDef, PhaseKind } from './types';

export interface TimelineStep {
  key: string;
  name: string;
  kind: PhaseKind;
  start: DateStr;
  end: DateStr;
  days: number;
  status: 'done' | 'current' | 'upcoming';
  overdue: boolean;
  /** 1-based day within the phase, while current. */
  dayInPhase: number | null;
  /** Repeating work, e.g. "Mist walls" · "2× a day". */
  routines: { title: string; detail: string }[];
  /** Dated one-off steps. */
  oneOffs: { date: DateStr; title: string }[];
  /** The milestone that closes this phase, logged or estimated. */
  milestone: { type: MilestoneType; date: DateStr; logged: boolean } | null;
}

const BASE = / \(\d+ of (\d+)\)$/;

export function timelineSteps(
  schedule: Schedule,
  defs: PhaseDef[],
  logged: Partial<Record<MilestoneType, DateStr>>,
  today: DateStr,
): TimelineStep[] {
  return schedule.phases.map((p) => {
    const def = defs.find((d) => d.id === p.key.split('#')[0]);
    const tasks = schedule.tasks.filter((t) => t.phase === p.name && !t.recurrenceGroup?.endsWith(':overdue-check'));
    const recurring = new Set(
      (def?.tasks ?? []).filter((t) => t.type === 'recurring').map((t) => `${p.key}:${t.id}`),
    );

    const routines: TimelineStep['routines'] = [];
    const oneOffs: TimelineStep['oneOffs'] = [];
    const groups = new Map<string, typeof tasks>();
    for (const t of tasks) {
      const g = t.recurrenceGroup ?? t.title;
      groups.set(g, [...(groups.get(g) ?? []), t]);
    }
    for (const [g, ts] of groups) {
      const isRoutine = recurring.has(g) || g.endsWith(':check');
      if (!isRoutine) {
        ts.forEach((t) => oneOffs.push({ date: t.dueDate, title: t.title }));
        continue;
      }
      const title = ts[0].title.replace(BASE, '');
      const times = Number(ts[0].title.match(BASE)?.[1] ?? 1);
      const dates = [...new Set(ts.map((t) => t.dueDate))].sort();
      const gap = dates.length > 1 ? daysBetween(dates[0], dates[1]) : 1;
      const detail = times > 1 ? `${times}× a day` : gap > 1 ? `every ${gap} days` : 'daily';
      routines.push({ title, detail });
    }
    oneOffs.sort((a, b) => a.date.localeCompare(b.date));

    let milestone: TimelineStep['milestone'] = null;
    const m: MilestoneType | null =
      def?.endsOn.type === 'milestone'
        ? def.endsOn.milestone
        : p.kind === 'fruiting' && p.flush === 1
          ? 'first_harvest'
          : p.kind === 'fruiting' && p.flush === 2
            ? 'second_flush'
            : null;
    if (m) {
      const at = logged[m];
      milestone = { type: m, date: at ?? (p.kind === 'fruiting' ? addDays(p.end, -1) : p.overdue ? today : p.end), logged: !!at };
    }

    const status = p.end <= today ? 'done' : p.start <= today ? 'current' : 'upcoming';
    return {
      key: p.key,
      name: p.name,
      kind: p.kind,
      start: p.start,
      end: p.end,
      days: daysBetween(p.start, p.end),
      status,
      overdue: p.overdue,
      dayInPhase: status === 'current' ? daysBetween(p.start, today) + 1 : null,
      routines,
      oneOffs,
      milestone,
    };
  });
}
