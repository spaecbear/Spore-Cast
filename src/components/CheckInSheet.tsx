// Asked when a check-in task is ticked: has the milestone happened, and when?
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { daysBetween, formatShort, todayStr } from '../lib/dates';
import { milestoneHint } from '../lib/guide';
import { MILESTONE_LABELS } from '../lib/labels';
import type { Task } from '../lib/types';
import { completeTask, logMilestone, previewMilestone } from '../store/actions';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { DateField, FieldLabel, Sheet } from './Sheet';
import { Body, Button } from './ui';

export function CheckInSheet({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const { state, update } = useStore();
  const { colors, fonts } = useTheme();
  const today = todayStr();
  const [date, setDate] = useState(today);
  useEffect(() => setDate(todayStr()), [task?.id]);

  const m = task?.milestone;
  const batch = task ? state.batches.find((b) => b.id === task.batchId) : undefined;
  const shift = task && m ? previewMilestone(state, task.batchId, m, date, today) : null;
  const diff = shift ? daysBetween(shift.from, shift.to) : 0;
  const when = diff === 0 ? 'as planned' : `${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} ${diff < 0 ? 'earlier' : 'later'} than planned`;

  const yes = () => {
    if (!task || !m) return;
    update((s) => completeTask(logMilestone(s, task.batchId, m, date, '', today), task.id));
    onClose();
  };
  const notYet = () => {
    if (!task) return;
    update((s) => completeTask(s, task.id));
    onClose();
  };

  return (
    <Sheet visible={!!task && !!m} onClose={onClose} title={m ? `${MILESTONE_LABELS[m]} yet?` : ''}>
      {batch && <Body muted style={{ fontSize: 13 }}>{batch.name}</Body>}
      {batch && m && milestoneHint(batch.speciesId, m) && (
        <Body style={{ fontSize: 14 }}>
          <Body style={{ fontSize: 14, fontFamily: fonts.bodySemiBold }}>What to look for: </Body>
          {milestoneHint(batch.speciesId, m)}
        </Body>
      )}
      <FieldLabel>If so, when did it happen?</FieldLabel>
      <DateField value={date} onChange={setDate} max={today} min={batch?.startDate} />
      {shift && (
        <View style={{ padding: 10, borderRadius: 8, backgroundColor: colors.background }}>
          <Body style={{ fontSize: 14 }}>
            <Body style={{ fontSize: 14, fontFamily: fonts.bodySemiBold }}>{shift.phase}</Body> starts {formatShort(shift.to)}, {when}. Later
            dates move with it.
          </Body>
        </View>
      )}
      <Button title={`Yes, ${date === today ? 'today' : formatShort(date)}`} onPress={yes} />
      <Button title="Not yet, keep checking" variant="ghost" onPress={notYet} />
    </Sheet>
  );
}
