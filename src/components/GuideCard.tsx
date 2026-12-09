// "What to expect" for the next milestone, plus a daily fun fact (built-in species only).
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { daysBetween, formatShort, todayStr } from '../lib/dates';
import { factOfTheDay, milestoneHint, nextMilestone } from '../lib/guide';
import { MILESTONE_LABELS } from '../lib/labels';
import type { Batch } from '../lib/types';
import { milestoneDates, milestoneEstimates } from '../store/actions';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { Body, Card, Heading } from './ui';

export function GuideCard({ batch }: { batch: Batch }) {
  const { state } = useStore();
  const { colors, fonts } = useTheme();
  const today = todayStr();
  const fact = factOfTheDay(batch.speciesId, today);
  const estimates = milestoneEstimates(state, batch.id);
  const day = daysBetween(batch.startDate, today);
  const colonizedAt = estimates.fully_colonized ? daysBetween(batch.startDate, estimates.fully_colonized) : undefined;
  const next = batch.status === 'active' ? nextMilestone(milestoneDates(state, batch.id), day, colonizedAt) : null;
  const hint = next ? milestoneHint(batch.speciesId, next) : null;
  if (!fact && !hint) return null;
  const est = next ? estimates[next] : undefined;

  return (
    <Card style={{ gap: 12 }}>
      {next && hint && (
        <View style={{ gap: 4 }}>
          <Heading style={{ fontSize: 18 }}>What to expect</Heading>
          <Body style={{ fontFamily: fonts.bodySemiBold }}>
            Up next: {MILESTONE_LABELS[next]}
            {est ? <Body muted>{` · est. ${formatShort(est)}`}</Body> : null}
          </Body>
          <Body>{hint}</Body>
        </View>
      )}
      {fact && (
        <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderRadius: 8, backgroundColor: colors.background }}>
          <Ionicons name="bulb-outline" size={18} color={colors.accent} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Body muted style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>Did you know?</Body>
            <Body style={{ fontSize: 14 }}>{fact}</Body>
          </View>
        </View>
      )}
    </Card>
  );
}
