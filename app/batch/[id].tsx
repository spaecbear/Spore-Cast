import { confirmDestructive } from '../../src/components/confirm';
// Batch detail: phase timeline, milestone chips, checklist, observations, harvests.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { BatchChecklist } from '../../src/components/BatchChecklist';
import { HarvestLog, HarvestSheet } from '../../src/components/Harvests';
import { MilestoneChips } from '../../src/components/MilestoneChips';
import { ObservationSheet } from '../../src/components/Observations';
import { FlushBars, GrowthChart } from '../../src/components/Charts';
import { Journal } from '../../src/components/Journal';
import { GuideCard } from '../../src/components/GuideCard';
import { ScreenBackground } from '../../src/components/Paper';
import { PhaseTimeline } from '../../src/components/PhaseTimeline';
import { StepTimeline } from '../../src/components/StepTimeline';
import { timelineSteps } from '../../src/lib/timeline';
import { FieldLabel, Input, Sheet } from '../../src/components/Sheet';
import { Body, Button, Card, EmptyState, Heading } from '../../src/components/ui';
import { formatShort, todayStr } from '../../src/lib/dates';
import { CONTAINER_LABELS, END_REASON_LABELS, SUBSTRATE_LABELS } from '../../src/lib/labels';
import { batchDay } from '../../src/lib/schedule';
import { batchJournal, flushTotals, yieldCurve } from '../../src/lib/insights';
import { batchStats } from '../../src/lib/stats';
import { formatWeight, formatYield, gToOz, parseWeight, preferredMeasure, type YieldMeasure } from '../../src/lib/units';
import { ChipRow } from '../../src/components/Chips';
import { batchSchedule, deleteBatch, milestoneDates, updateBatch } from '../../src/store/actions';
import { deletePhoto } from '../../src/store/photos';
import { applySpeciesToBatch, batchOutOfDate } from '../../src/store/species';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

export default function BatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, update } = useStore();
  const { colors } = useTheme();
  const [sheet, setSheet] = useState<'obs' | 'harvest' | 'dry' | 'notes' | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  const [dryText, setDryText] = useState('');
  const [notesText, setNotesText] = useState('');
  const [measureChoice, setMeasureChoice] = useState<YieldMeasure | null>(null);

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
  const stats = batchStats(batch, state.milestones, state.harvests);
  const curve = yieldCurve(batch, state.harvests);
  const flushes = flushTotals(batch.id, state.harvests);
  const journal = batchJournal(batch, state.milestones, observations, harvests);
  const measure = measureChoice ?? preferredMeasure(stats.totalYieldG, stats.totalCount);
  const days = (n: number | null) => (n === null ? '—' : `${n} d`);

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

  const saveNotes = () => {
    update((s) => updateBatch(s, batch.id, { notes: notesText.trim() }));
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
            <View style={{ marginTop: 12, gap: 10 }}>
              <Pressable onPress={() => setShowSteps(!showSteps)} accessibilityRole="button">
                <PhaseTimeline phases={schedule.phases} today={today} />
                <Body style={{ color: colors.accent, fontSize: 13, marginTop: 6 }}>{showSteps ? 'Hide steps ▴' : 'Show all steps ▾'}</Body>
              </Pressable>
              {showSteps && (
                <View style={{ marginTop: 6 }}>
                  <StepTimeline steps={timelineSteps(schedule, batch.phases, milestoneDates(state, batch.id), today)} today={today} />
                </View>
              )}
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

        <GuideCard batch={batch} />

        {!ended && (
          <Card>
            <BatchChecklist tasks={tasks} today={today} />
          </Card>
        )}

        <Section
          title="Grow details"
          action={<Button title={batch.notes ? 'Edit notes' : 'Add notes'} variant="ghost" onPress={() => { setNotesText(batch.notes); setSheet('notes'); }} />}
        >
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
            <Detail label="Container" value={`${CONTAINER_LABELS[batch.containerType]}, ${liters} L`} />
            <Detail label="Substrate" value={SUBSTRATE_LABELS[batch.substrate]} />
            <Detail label="Dry substrate" value={batch.dryWeightG ? formatWeight(batch.dryWeightG, unit) : '—'} />
            <Detail label="Bio. efficiency" value={stats.biologicalEfficiency === null ? '—' : `${Math.round(stats.biologicalEfficiency)}%`} />
            <Detail label="To colonize" value={days(stats.daysToColonize)} />
            <Detail label="To pins" value={days(stats.daysToFirstPins)} />
            <Detail label="To 1st harvest" value={days(stats.daysToFirstHarvest)} />
            <Detail label={ended ? 'Total length' : 'Running'} value={ended ? days(stats.durationDays) : `${batchDay(batch.startDate, today)} d`} />
            <Detail label="Flushes" value={String(stats.flushes)} />
            <Detail label="Total yield" value={formatYield(stats.totalYieldG, stats.totalCount, unit)} />
          </View>
          {!!batch.notes && <Body style={{ marginTop: 12 }}>{batch.notes}</Body>}
        </Section>

        {curve.length > 0 && (
          <Section title="Growth">
            {stats.totalYieldG > 0 && stats.totalCount > 0 && (
              <View style={{ marginBottom: 8 }}>
                <ChipRow
                  value={measure}
                  onChange={setMeasureChoice}
                  options={[{ value: 'weight', label: 'Weight' }, { value: 'count', label: 'Count' }]}
                />
              </View>
            )}
            <GrowthChart points={curve} stats={stats} unit={unit} measure={measure} />
            {flushes.length > 0 && (
              <View style={{ marginTop: 16 }}>
                <Heading style={{ fontSize: 15, marginBottom: 6 }}>Yield per flush</Heading>
                <FlushBars flushes={flushes} unit={unit} measure={measure} />
              </View>
            )}
          </Section>
        )}

        <Section title="Journal" action={<Button title="Add note" variant="ghost" onPress={() => setSheet('obs')} />}>
          <Journal entries={journal} unit={unit} />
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
      <Sheet visible={sheet === 'notes'} onClose={() => setSheet(null)} title="Grow notes">
        <FieldLabel>Setup details</FieldLabel>
        <Input
          value={notesText}
          onChangeText={setNotesText}
          multiline
          placeholder="Spawn source, spawn ratio, hydration, where it's fruiting…"
          style={{ minHeight: 100, textAlignVertical: 'top' }}
        />
        <Button title="Save" onPress={saveNotes} />
      </Sheet>
    </ScreenBackground>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  const { fonts } = useTheme();
  return (
    <View style={{ width: '50%', paddingRight: 8 }}>
      <Body muted style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Body>
      <Body style={{ fontFamily: fonts.bodySemiBold }}>{value}</Body>
    </View>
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
