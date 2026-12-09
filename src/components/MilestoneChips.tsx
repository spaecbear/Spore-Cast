import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatShort, todayStr } from '../lib/dates';
import { milestoneHint } from '../lib/guide';
import { END_REASON_LABELS, MILESTONE_LABELS, MILESTONE_ORDER } from '../lib/labels';
import type { Batch, EndReason, MilestoneType } from '../lib/types';
import { endBatch, logMilestone, milestoneDates, milestoneEstimates, removeMilestone, reopenBatch } from '../store/actions';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { ChipRow } from './Chips';
import { DateField, FieldLabel, Input, Sheet } from './Sheet';
import { Body, Button } from './ui';

/** Two taps to log: tap a chip, confirm the date (defaults to today). */
export function MilestoneChips({ batch }: { batch: Batch }) {
  const { state, update } = useStore();
  const { colors, fonts } = useTheme();
  const logged = milestoneDates(state, batch.id);
  const estimates = milestoneEstimates(state, batch.id);
  const [editing, setEditing] = useState<MilestoneType | null>(null);
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [reason, setReason] = useState<EndReason>('harvested_out');

  const open = (m: MilestoneType) => {
    setEditing(m);
    setDate(logged[m] ?? todayStr());
    setNote('');
  };
  const close = () => setEditing(null);
  const isEnd = editing === 'batch_ended';
  const ended = batch.status === 'ended';

  const save = () => {
    if (!editing) return;
    update((s) =>
      isEnd ? endBatch(s, batch.id, reason, date) : logMilestone(s, batch.id, editing, date, note.trim()),
    );
    close();
  };
  const remove = () => {
    if (!editing) return;
    update((s) => (isEnd ? reopenBatch(s, batch.id) : removeMilestone(s, batch.id, editing)));
    close();
  };

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {MILESTONE_ORDER.map((m) => {
        const d = logged[m];
        const est = !d ? estimates[m] : undefined;
        return (
          <Pressable
            key={m}
            onPress={() => open(m)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingVertical: 7,
              paddingHorizontal: 12,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: d ? colors.moss : colors.spore,
              backgroundColor: d ? colors.moss : 'transparent',
            }}
          >
            {d && <Ionicons name="checkmark" size={14} color={colors.onAccent} />}
            <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, color: d ? colors.onAccent : colors.ink }}>
              {MILESTONE_LABELS[m]}
              {d ? ` · ${formatShort(d).slice(4)}` : ''}
              {est ? <Text style={{ color: colors.inkMuted }}>{` · est. ${formatShort(est).slice(4)}`}</Text> : null}
            </Text>
          </Pressable>
        );
      })}

      <Sheet visible={!!editing} onClose={close} title={editing ? MILESTONE_LABELS[editing] : ''}>
        {editing && milestoneHint(batch.speciesId, editing) && (
          <Body muted style={{ fontSize: 14 }}>{milestoneHint(batch.speciesId, editing)}</Body>
        )}
        <FieldLabel>Date</FieldLabel>
        <DateField value={date} onChange={setDate} max={todayStr()} />
        {isEnd ? (
          <>
            <FieldLabel>Why did it end?</FieldLabel>
            <ChipRow
              value={reason}
              onChange={setReason}
              options={(Object.keys(END_REASON_LABELS) as EndReason[]).map((value) => ({ value, label: END_REASON_LABELS[value] }))}
            />
            {!ended && <Body muted style={{ fontSize: 13 }}>Open tasks are removed. Finished tasks, notes and harvests stay.</Body>}
          </>
        ) : (
          <>
            <FieldLabel>Note (optional)</FieldLabel>
            <Input value={note} onChangeText={setNote} placeholder="Anything worth remembering" />
            {!logged[editing ?? 'first_mycelium'] && (
              <Body muted style={{ fontSize: 13 }}>Later phases shift to match this date.</Body>
            )}
          </>
        )}
        {!(isEnd && ended) && (
          <Button
            title={isEnd ? 'End batch' : editing && logged[editing] ? 'Update date' : 'Log milestone'}
            variant={isEnd ? 'danger' : 'primary'}
            onPress={save}
          />
        )}
        {editing && logged[editing] && (
          <Button title={isEnd ? 'Reopen batch' : 'Remove milestone'} variant="ghost" onPress={remove} />
        )}
      </Sheet>
    </View>
  );
}
