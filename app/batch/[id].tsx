import { confirmDestructive } from '../../src/components/confirm';
// Batch detail: phase timeline, milestone chips, checklist, observations, harvests.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { BatchChecklist } from '../../src/components/BatchChecklist';
import { HarvestLog, HarvestSheet } from '../../src/components/Harvests';
import { MilestoneChips } from '../../src/components/MilestoneChips';
import { ObservationFeed, ObservationSheet } from '../../src/components/Observations';
import { ScreenBackground } from '../../src/components/Paper';
import { PhaseTimeline } from '../../src/components/PhaseTimeline';
import { SchedulePreview } from '../../src/components/SchedulePreview';
import { FieldLabel, Input, Sheet } from '../../src/components/Sheet';
import { Body, Button, Card, EmptyState, Heading } from '../../src/components/ui';
import { formatShort, todayStr } from '../../src/lib/dates';
import { CONTAINER_LABELS, END_REASON_LABELS, SUBSTRATE_LABELS } from '../../src/lib/labels';
import { batchDay } from '../../src/lib/schedule';
import { formatWeight, gToOz, parseWeight } from '../../src/lib/units';
import { batchSchedule, deleteBatch, updateBatch } from '../../src/store/actions';
import { deletePhoto } from '../../src/store/photos';
import { applySpeciesToBatch, batchOutOfDate } from '../../src/store/species';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

export default function BatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, update } = useStore();
  const { colors } = useTheme();
  const [sheet, setSheet] = useState<'obs' | 'harvest' | 'dry' | null>(null);
  const [showPlan, setShowPlan] = useState(false);
  const [dryText, setDryText] = useState('');

  const batch = state.batches.find((b) => b.id === id);
  if (!batch) return <EmptyState title="Batch not found" message="It may have been deleted." />;

  const unit = state.settings.weightUnit;
  const species = state.species.find((s) => s.id === batch.speciesId);
  const today = todayStr();
  const ended = batch.status === 'ended';
  const schedule = batchSchedule(state, batch, today);
  const tasks = state.tasks.filter((t) => t.batchId === batch.id);
  const observations = state.observations.filter((o) => o.batchId === batch.id);
  const harvests = state.harvests.filter((h) => h.batchId === batch.id);
  const liters = Math.round(batch.containerVolumeL * 10) / 10;

  const confirmDelete = () =>
    confirmDestructive('Delete this batch?', 'Its tasks, notes, photos and harvests are removed for good.', 'Delete', () => {
      observations.forEach((o) => deletePhoto(o.photoUri));
      router.back();
      update((s) => deleteBatch(s, batch.id));
    });

  const saveDry = () => {
    update((s) => updateBatch(s, batch.id, { dryWeightG: dryText.trim() ? parseWeight(dryText, unit) : null }));
    setSheet(null);
  };

  return (
    <ScreenBackground>
      <Stack.Screen options={{ title: batch.name }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <Card stain>
          <Heading style={{ fontSize: 20 }}>{species?.name}</Heading>
          <Body muted>
            {CONTAINER_LABELS[batch.containerType]}, {liters} L · {SUBSTRATE_LABELS[batch.substrate]}
          </Body>
          <Body muted>
            Started {formatShort(batch.startDate)}
            {!ended && ` · Day ${batchDay(batch.startDate, today)}`}
          </Body>
          {ended && (
            <Body style={{ color: batch.endReason === 'contaminated' ? colors.warning : colors.moss, marginTop: 4 }}>
              Ended: {END_REASON_LABELS[batch.endReason ?? 'abandoned']}
            </Body>
          )}
          {!ended && (
            <View style={{ marginTop: 12 }}>
              <PhaseTimeline phases={schedule.phases} today={today} />
            </View>
          )}
        </Card>

        {!ended && batchOutOfDate(state, batch.id) && (
          <Card style={{ gap: 8, borderWidth: 1, borderColor: colors.accent }}>
            <Body>{species?.name} has been edited since this batch started.</Body>
            <Button
              title="Apply species changes"
              variant="ghost"
              onPress={() =>
                confirmDestructive(
                  'Apply changes to this batch?',
                  'Future open tasks are regenerated from the updated species. Finished tasks stay.',
                  'Apply',
                  () => update((s) => applySpeciesToBatch(s, batch.id)),
                )
              }
            />
          </Card>
        )}

        <Section title="Milestones">
          <MilestoneChips batch={batch} />
        </Section>

        {!ended && (
          <Card>
            <BatchChecklist tasks={tasks} today={today} />
          </Card>
        )}

        <Section title="Observations" action={<Button title="Add" variant="ghost" onPress={() => setSheet('obs')} />}>
          <ObservationFeed items={observations} />
        </Section>

        <Section title="Harvests" action={<Button title="Record" variant="ghost" onPress={() => setSheet('harvest')} />}>
          <HarvestLog items={harvests} dryWeightG={batch.dryWeightG} />
          <Pressable
            onPress={() => {
              setDryText(batch.dryWeightG ? String(Math.round(unit === 'g' ? batch.dryWeightG : gToOz(batch.dryWeightG))) : '');
              setSheet('dry');
            }}
          >
            <Body style={{ color: colors.accent, fontSize: 13, marginTop: 4 }}>
              {batch.dryWeightG
                ? `Dry substrate: ${formatWeight(batch.dryWeightG, unit)} (edit)`
                : 'Add dry substrate weight for biological efficiency'}
            </Body>
          </Pressable>
        </Section>

        {!ended && (
          <>
            <Pressable onPress={() => setShowPlan(!showPlan)}>
              <Heading style={{ fontSize: 18, marginTop: 4 }}>{showPlan ? '▾' : '▸'} Phase plan</Heading>
            </Pressable>
            {showPlan && (
              <Card>
                <SchedulePreview schedule={schedule} />
              </Card>
            )}
          </>
        )}

        <View style={{ marginTop: 16 }}>
          <Button title="Delete batch" variant="ghost" onPress={confirmDelete} />
        </View>
      </ScrollView>

      <ObservationSheet batchId={batch.id} visible={sheet === 'obs'} onClose={() => setSheet(null)} />
      <HarvestSheet batchId={batch.id} visible={sheet === 'harvest'} onClose={() => setSheet(null)} />
      <Sheet visible={sheet === 'dry'} onClose={() => setSheet(null)} title="Dry substrate weight">
        <FieldLabel>{`Weight before hydrating (${unit})`}</FieldLabel>
        <Input value={dryText} onChangeText={setDryText} keyboardType="decimal-pad" />
        <Body muted style={{ fontSize: 13 }}>Biological efficiency = total fresh harvest ÷ dry substrate weight.</Body>
        <Button title="Save" onPress={saveDry} />
      </Sheet>
    </ScreenBackground>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Heading style={{ fontSize: 18 }}>{title}</Heading>
        {action}
      </View>
      {children}
    </Card>
  );
}
