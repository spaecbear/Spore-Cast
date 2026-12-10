// Expanded, vertical version of the phase bar: every phase with its routines, steps and milestone.
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { formatShort } from '../lib/dates';
import { MILESTONE_LABELS } from '../lib/labels';
import type { TimelineStep } from '../lib/timeline';
import type { PhaseKind } from '../lib/types';
import { useTheme, type Palette } from '../theme';
import { Body } from './ui';

export const phaseColor = (c: Palette, kind: PhaseKind) =>
  kind === 'colonization' ? c.moss : kind === 'rest' ? c.spore : kind === 'initiation' ? c.inkMuted : c.accent;

export function StepTimeline({ steps, today }: { steps: TimelineStep[]; today: string }) {
  const { colors, fonts, radius } = useTheme();
  return (
    <View>
      {steps.map((s, i) => {
        const color = phaseColor(colors, s.kind);
        const last = i === steps.length - 1;
        const done = s.status === 'done';
        const current = s.status === 'current';
        return (
          <View key={s.key} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 22 }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 3,
                  borderColor: color,
                  backgroundColor: done ? color : current ? colors.surface : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {done && <Ionicons name="checkmark" size={13} color={colors.onAccent} />}
                {current && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />}
              </View>
              {!last && <View style={{ flex: 1, width: 3, backgroundColor: color, opacity: done ? 0.6 : 0.3, marginVertical: 2 }} />}
            </View>

            <View style={{ flex: 1, paddingBottom: last ? 0 : 18, gap: 4, opacity: done ? 0.7 : 1 }}>
              <Body style={{ fontFamily: fonts.bodySemiBold, fontSize: 16 }}>{s.name}</Body>
              <Body muted style={{ fontSize: 13 }}>
                {formatShort(s.start)} → {formatShort(s.end)} · {s.days} day{s.days === 1 ? '' : 's'}
              </Body>

              {current && s.dayInPhase !== null && (
                <View style={{ gap: 3, marginVertical: 2 }}>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.background, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.min(100, (s.dayInPhase / Math.max(1, s.days)) * 100)}%`, height: '100%', backgroundColor: color }} />
                  </View>
                  <Body style={{ fontSize: 12, color: s.overdue ? colors.warning : colors.inkMuted }}>
                    {s.overdue ? 'Running long, waiting on the milestone' : `Day ${s.dayInPhase} of ${s.days}`}
                  </Body>
                </View>
              )}

              {s.routines.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                  {s.routines.map((r) => (
                    <View key={r.title} style={{ maxWidth: '100%', paddingVertical: 3, paddingHorizontal: 8, borderRadius: radius, backgroundColor: colors.background }}>
                      <Body style={{ fontSize: 12 }}>
                        {r.title} <Body muted style={{ fontSize: 12 }}>· {r.detail}</Body>
                      </Body>
                    </View>
                  ))}
                </View>
              )}

              {s.oneOffs.map((o) => (
                <View key={o.date + o.title} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
                  <Ionicons name={o.date < today ? 'checkmark-done-outline' : 'arrow-forward-circle-outline'} size={14} color={colors.inkMuted} style={{ marginTop: 3 }} />
                  <Body style={{ fontSize: 13, flex: 1 }}>
                    <Body muted style={{ fontSize: 13 }}>{formatShort(o.date).slice(4)} · </Body>
                    {o.title}
                  </Body>
                </View>
              ))}

              {s.milestone && (
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 2 }}>
                  <Ionicons name={s.milestone.logged ? 'flag' : 'flag-outline'} size={14} color={s.milestone.logged ? colors.moss : colors.inkMuted} />
                  <Body style={{ fontSize: 13, color: s.milestone.logged ? colors.moss : colors.ink, fontFamily: fonts.bodyMedium }}>
                    {MILESTONE_LABELS[s.milestone.type]}
                    <Body muted style={{ fontSize: 13 }}>
                      {s.milestone.logged ? ` · ${formatShort(s.milestone.date)}` : ` · est. ${formatShort(s.milestone.date)}`}
                    </Body>
                  </Body>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
