import { View } from 'react-native';
import { daysBetween } from '../lib/dates';
import type { PhaseInstance } from '../lib/schedule';
import { useTheme } from '../theme';
import { Body } from './ui';

/** Horizontal bar of phases sized by length, with a marker for today. */
export function PhaseTimeline({ phases, today }: { phases: PhaseInstance[]; today: string }) {
  const { colors, fonts } = useTheme();
  if (!phases.length) return null;
  const start = phases[0].start;
  const total = Math.max(1, daysBetween(start, phases[phases.length - 1].end));
  const pos = Math.min(1, Math.max(0, daysBetween(start, today) / total));
  const color = (p: PhaseInstance) =>
    p.kind === 'colonization' ? colors.moss : p.kind === 'rest' ? colors.spore : p.kind === 'initiation' ? colors.inkMuted : colors.accent;
  const current = phases.find((p) => p.start <= today && today < p.end);

  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 }}>
        {phases.map((p) => (
          <View
            key={p.key}
            style={{
              flex: Math.max(1, daysBetween(p.start, p.end)),
              backgroundColor: color(p),
              opacity: p.end <= today ? 0.45 : 1,
            }}
          />
        ))}
      </View>
      <View style={{ height: 10 }}>
        <View style={{ position: 'absolute', left: `${pos * 100}%`, marginLeft: -5, width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderBottomWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.ink }} />
      </View>
      <Body muted style={{ fontSize: 13, fontFamily: fonts.bodyMedium }}>
        {current ? `${current.name}${current.overdue ? ' (waiting on milestone)' : ''}` : today < start ? 'Not started' : 'Schedule complete'}
      </Body>
    </View>
  );
}
