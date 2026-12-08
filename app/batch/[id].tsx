// Batch detail. Milestone 2 shows the phase plan and upcoming tasks;
// checklists, milestones, observations and harvests arrive in milestones 3-4.
import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';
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
  const schedule = batchSchedule(state, batch, todayStr());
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
          <SchedulePreview schedule={schedule} />
        </Card>
      </ScrollView>
    </ScreenBackground>
  );
}
