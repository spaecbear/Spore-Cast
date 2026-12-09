import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CheckInSheet } from './CheckInSheet';
import { HarvestSheet } from './Harvests';
import { daysBetween, formatShort } from '../lib/dates';
import type { Task } from '../lib/types';
import { completeTask, isOpen, reopenTask, skipTask } from '../store/actions';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';

/** Tap the row to check off (or undo); "Skip" on open tasks. Overdue = muted warning colour. */
export function TaskRow({ task, today, showDate, missed = 0 }: { task: Task; today: string; showDate?: boolean; missed?: number }) {
  const { update } = useStore();
  const { colors, fonts } = useTheme();
  const open = isOpen(task);
  const overdue = open && task.dueDate < today;
  const future = task.dueDate > today;
  const tint = task.completedAt ? colors.moss : overdue ? colors.warning : colors.inkMuted;

  const [sheet, setSheet] = useState<'checkin' | 'harvest' | null>(null);
  const toggle = () => {
    if (open && task.milestone) return setSheet('checkin');
    if (open && task.harvestFlush) return setSheet('harvest');
    update((s) => (open ? completeTask(s, task.id) : reopenTask(s, task.id)));
  };
  const late = daysBetween(task.dueDate, today);
  const lateText = late === 1 ? 'Yesterday' : `${late} days late`;
  const missedText = missed ? `${missed} earlier missed` : null;
  const sub = overdue
    ? [lateText, missedText].filter(Boolean).join(' · ')
    : open && missedText
      ? missedText
    : task.skipped
      ? 'Skipped'
      : showDate
        ? formatShort(task.dueDate)
        : null;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 }}>
      <Pressable
        onPress={toggle}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!task.completedAt }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
      >
        <Ionicons
          name={task.completedAt ? 'checkmark-circle' : task.skipped ? 'remove-circle-outline' : 'ellipse-outline'}
          size={24}
          color={tint}
        />
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: fonts.body,
              fontSize: 15,
              color: open ? (overdue ? colors.warning : colors.ink) : colors.inkMuted,
              textDecorationLine: open ? 'none' : 'line-through',
              opacity: future ? 0.85 : 1,
            }}
          >
            {task.title}
          </Text>
          {sub && <Text style={{ fontFamily: fonts.body, fontSize: 12, color: overdue ? colors.warning : colors.inkMuted }}>{sub}</Text>}
        </View>
      </Pressable>
      {open && !future && (
        <Pressable onPress={() => update((s) => skipTask(s, task.id))} hitSlop={8}>
          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.inkMuted }}>Skip</Text>
        </Pressable>
      )}
      {sheet === 'checkin' && <CheckInSheet task={task} onClose={() => setSheet(null)} />}
      {sheet === 'harvest' && (
        <HarvestSheet
          batchId={task.batchId}
          visible
          initialFlush={task.harvestFlush}
          onClose={() => setSheet(null)}
          onSaved={() => update((s) => completeTask(s, task.id))}
        />
      )}
    </View>
  );
}
