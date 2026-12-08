import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { todayStr } from '../lib/dates';
import { CONTAINER_LABELS } from '../lib/labels';
import { batchDay, currentPhase, scheduleProgress } from '../lib/schedule';
import type { Batch } from '../lib/types';
import { batchSchedule } from '../store/actions';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { Body, Card, Heading } from './ui';

export function BatchCard({ batch }: { batch: Batch }) {
  const { state } = useStore();
  const { colors } = useTheme();
  const today = todayStr();
  const species = state.species.find((s) => s.id === batch.speciesId);
  const sched = batchSchedule(state, batch, today);
  const phase = currentPhase(sched.phases, today);
  const progress = scheduleProgress(sched.phases, today);
  const day = batchDay(batch.startDate, today);

  return (
    <Link href={`/batch/${batch.id}`} asChild>
      <Pressable>
        <Card stain>
          <Heading style={{ fontSize: 19 }}>{batch.name}</Heading>
          <Body muted style={{ fontSize: 13 }}>
            {species?.name ?? 'Unknown species'} · {CONTAINER_LABELS[batch.containerType]}
          </Body>
          <Body style={{ marginTop: 8, color: phase?.overdue ? colors.warning : colors.ink }}>
            {day < 0 ? `Starts in ${-day} days` : `Day ${day}`}
            {phase ? `, ${phase.name}` : ''}
            {phase?.overdue ? ' (waiting)' : ''}
          </Body>
          <View style={{ height: 6, backgroundColor: colors.spore, borderRadius: 3, marginTop: 10, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: '100%', backgroundColor: colors.accent }} />
          </View>
        </Card>
      </Pressable>
    </Link>
  );
}
