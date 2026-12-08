import { useState } from 'react';
import { View } from 'react-native';
import { formatShort } from '../lib/dates';
import type { Task } from '../lib/types';
import { collapseDue } from '../store/actions';
import { useTheme } from '../theme';
import { ChipRow } from './Chips';
import { TaskRow } from './TaskRow';
import { Body, Button } from './ui';

type Section = 'past' | 'today' | 'upcoming';
const UPCOMING_DAYS_SHOWN = 7;

/** A batch's full checklist split into past / today (incl. overdue) / upcoming. */
export function BatchChecklist({ tasks, today }: { tasks: Task[]; today: string }) {
  const { colors, fonts } = useTheme();
  const [section, setSection] = useState<Section>('today');
  const [showAll, setShowAll] = useState(false);

  const sorted = [...tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
  const open = (t: Task) => !t.completedAt && !t.skipped;
  const past = sorted.filter((t) => t.dueDate < today && !open(t)).reverse();
  const todays = collapseDue(sorted.filter((t) => t.dueDate === today || (t.dueDate < today && open(t))));
  const upcomingAll = sorted.filter((t) => t.dueDate > today);
  const upcomingDates = [...new Set(upcomingAll.map((t) => t.dueDate))];
  const upcoming = showAll
    ? upcomingAll
    : upcomingAll.filter((t) => upcomingDates.indexOf(t.dueDate) < UPCOMING_DAYS_SHOWN);

  const list: Task[] = section === 'past' ? past : section === 'today' ? todays : upcoming;
  const overdue = todays.filter((t) => t.dueDate < today).length;

  return (
    <View style={{ gap: 8 }}>
      <ChipRow<Section>
        value={section}
        onChange={setSection}
        options={[
          { value: 'past', label: `Past (${past.length})` },
          { value: 'today', label: overdue ? `Today (${todays.length}, ${overdue} late)` : `Today (${todays.length})` },
          { value: 'upcoming', label: `Upcoming (${upcomingAll.length})` },
        ]}
      />
      {list.length === 0 && (
        <Body muted style={{ paddingVertical: 12 }}>
          {section === 'today' ? 'Nothing due today.' : section === 'past' ? 'No finished tasks yet.' : 'Nothing scheduled.'}
        </Body>
      )}
      {section === 'today' ? (
        todays.map((t) => <TaskRow key={t.id} task={t} today={today} missed={t.missed} />)
      ) : (
        <DateGrouped tasks={list} today={today} headerColor={colors.inkMuted} font={fonts.bodySemiBold} />
      )}
      {section === 'upcoming' && upcomingAll.length > upcoming.length && (
        <Button variant="ghost" title={`Show all ${upcomingAll.length}`} onPress={() => setShowAll(true)} />
      )}
    </View>
  );
}

function DateGrouped({ tasks, today, headerColor, font }: { tasks: Task[]; today: string; headerColor: string; font: string }) {
  const dates = [...new Set(tasks.map((t) => t.dueDate))];
  return (
    <>
      {dates.map((d) => (
        <View key={d}>
          <Body style={{ fontFamily: font, fontSize: 12, color: headerColor, marginTop: 6 }}>{formatShort(d)}</Body>
          {tasks
            .filter((t) => t.dueDate === d)
            .map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
        </View>
      ))}
    </>
  );
}
