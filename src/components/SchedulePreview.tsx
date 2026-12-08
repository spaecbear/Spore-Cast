import { View } from 'react-native';
import { daysBetween, formatShort } from '../lib/dates';
import type { Schedule } from '../lib/schedule';
import { useTheme } from '../theme';
import { Body } from './ui';

/** Phase-by-phase summary of a generated schedule (used before creating a batch). */
export function SchedulePreview({ schedule }: { schedule: Schedule }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      {schedule.phases.map((p) => {
        const tasks = schedule.tasks.filter((t) => t.phase === p.name);
        const titles = [...new Set(tasks.map((t) => t.title))];
        return (
          <View key={p.key} style={{ borderLeftWidth: 3, borderLeftColor: p.kind === 'colonization' ? colors.moss : colors.accent, paddingLeft: 10 }}>
            <Body style={{ fontFamily: fonts.bodySemiBold }}>{p.name}</Body>
            <Body muted style={{ fontSize: 13 }}>
              {formatShort(p.start)} → {formatShort(p.end)} · {daysBetween(p.start, p.end)} days · {tasks.length} tasks
            </Body>
            {titles.map((t) => (
              <Body key={t} style={{ fontSize: 13 }}>
                • {t}
              </Body>
            ))}
          </View>
        );
      })}
    </View>
  );
}
