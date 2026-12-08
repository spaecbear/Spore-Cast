// Batch detail: summary, checklist, phase plan.
// Milestones, observations and harvests arrive in milestone 4.
import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';
import { BatchChecklist } from '../../src/components/BatchChecklist';
import { ScreenBackground } from '../../src/components/Paper';
import { SchedulePreview } from '../../src/components/SchedulePreview';
import { Body, Card, EmptyState, Heading } from '../../src/components/ui';
import { formatShort, todayStr } from '../../src/lib/dates';
import { CONTAINER_LABELS, SUBSTRATE_LABELS } from '../../src/lib/labels';
import { batchSchedule } from '../../src/store/actions';
import { useStore } from '../../src/store/StoreProvider';

export default function BatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useStore();
  const batch = state.batches.find((b) => b.id === id);
  if (!batch) return <EmptyState title="Batch not found" message="It may have been deleted." />;

  const species = state.species.find((s) => s.id === batch.speciesId);
  const today = todayStr();
  const schedule = batchSchedule(state, batch, today);
  const tasks = state.tasks.filter((t) => t.batchId === batch.id);
  const liters = Math.round(batch.containerVolumeL * 10) / 10;

  return (
    <ScreenBackground>
      <Stack.Screen options={{ title: batch.name }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <Card stain>
          <Heading style={{ fontSize: 20 }}>{species?.name}</Heading>
          <Body muted>
            {CONTAINER_LABELS[batch.containerType]}, {liters} L · {SUBSTRATE_LABELS[batch.substrate]}
          </Body>
          <Body muted>Started {formatShort(batch.startDate)}</Body>
        </Card>
        <Card>
          <BatchChecklist tasks={tasks} today={today} />
        </Card>
        <Heading style={{ fontSize: 18, marginTop: 8 }}>Phase plan</Heading>
        <Card>
          <SchedulePreview schedule={schedule} />
        </Card>
      </ScrollView>
    </ScreenBackground>
  );
}
