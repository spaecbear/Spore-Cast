import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ChipRow } from '../../src/components/Chips';
import { ScreenBackground } from '../../src/components/Paper';
import { Body, Button, Card, EmptyState, Heading } from '../../src/components/ui';
import { formatShort } from '../../src/lib/dates';
import { CONTAINER_LABELS, END_REASON_LABELS, SUBSTRATE_LABELS } from '../../src/lib/labels';
import { historyOverview, noteSummary } from '../../src/lib/insights';
import { HistoryOverview } from '../../src/components/HistoryOverview';
import { batchStats } from '../../src/lib/stats';
import type { ContainerType } from '../../src/lib/types';
import { formatWeight } from '../../src/lib/units';
import { useHistoryTransfer } from '../../src/components/useHistoryTransfer';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

const ALL = '__all';
const MAX_COMPARE = 4;

export default function HistoryScreen() {
  const { state } = useStore();
  const { colors, fonts } = useTheme();
  const [speciesFilter, setSpeciesFilter] = useState(ALL);
  const [containerFilter, setContainerFilter] = useState(ALL);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const unit = state.settings.weightUnit;
  const transfer = useHistoryTransfer();

  const ended = useMemo(() => {
    const endDate = (id: string) => state.milestones.find((m) => m.batchId === id && m.type === 'batch_ended')?.date ?? '';
    return state.batches
      .filter((b) => b.status === 'ended')
      .sort((a, b) => endDate(b.id).localeCompare(endDate(a.id)));
  }, [state.batches, state.milestones]);

  const overview = useMemo(
    () => historyOverview(state.batches, state.species, state.milestones, state.harvests),
    [state.batches, state.species, state.milestones, state.harvests],
  );
  const speciesName = (id: string) => state.species.find((s) => s.id === id)?.name ?? 'Unknown';
  const speciesOptions = [...new Set(ended.map((b) => b.speciesId))].map((id) => ({ value: id, label: speciesName(id) }));
  const containerOptions = [...new Set(ended.map((b) => b.containerType))].map((c) => ({ value: c as string, label: CONTAINER_LABELS[c as ContainerType] }));
  const shown = ended.filter(
    (b) => (speciesFilter === ALL || b.speciesId === speciesFilter) && (containerFilter === ALL || b.containerType === containerFilter),
  );

  if (!ended.length) {
    return (
      <ScreenBackground>
        <EmptyState
          title="No finished grows yet"
          message="When you end a batch it lands here, so you can compare timelines and yields. Moving from another phone? Import its history."
          action={<Button title="Import history" variant="ghost" onPress={transfer.importNow} />}
        />
      </ScreenBackground>
    );
  }

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < MAX_COMPARE ? [...cur, id] : cur));

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: selecting ? 120 : 48 }}>
        {!selecting && <HistoryOverview overview={overview} unit={unit} />}
        {speciesOptions.length > 1 && (
          <ChipRow value={speciesFilter} onChange={setSpeciesFilter} options={[{ value: ALL, label: 'All species' }, ...speciesOptions]} />
        )}
        {containerOptions.length > 1 && (
          <ChipRow value={containerFilter} onChange={setContainerFilter} options={[{ value: ALL, label: 'All containers' }, ...containerOptions]} />
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Body muted>{shown.length} finished batch{shown.length === 1 ? '' : 'es'}</Body>
          {ended.length > 1 && (
            <Pressable onPress={() => { setSelecting(!selecting); setSelected([]); }}>
              <Body style={{ color: colors.accent, fontFamily: fonts.bodySemiBold }}>{selecting ? 'Cancel' : 'Compare'}</Body>
            </Pressable>
          )}
        </View>

        {shown.map((b) => {
          const st = batchStats(b, state.milestones, state.harvests);
          const isSel = selected.includes(b.id);
          const contaminated = b.endReason === 'contaminated';
          const notes = noteSummary(b.id, state.observations);
          return (
            <Pressable key={b.id} onPress={() => (selecting ? toggle(b.id) : router.push(`/batch/${b.id}`))}>
              <Card stain style={isSel ? { borderWidth: 2, borderColor: colors.accent } : undefined}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  {selecting && (
                    <Ionicons name={isSel ? 'checkbox' : 'square-outline'} size={22} color={isSel ? colors.accent : colors.inkMuted} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Heading style={{ fontSize: 18 }}>{b.name}</Heading>
                    <Body muted style={{ fontSize: 13 }}>
                      {speciesName(b.speciesId)} · {CONTAINER_LABELS[b.containerType]} · {SUBSTRATE_LABELS[b.substrate]}
                    </Body>
                    <Body muted style={{ fontSize: 13 }}>
                      {formatShort(b.startDate)}
                      {st.durationDays !== null && ` · ${st.durationDays} days`}
                      {st.biologicalEfficiency !== null && ` · ${Math.round(st.biologicalEfficiency)}% BE`}
                    </Body>
                    <Body style={{ fontSize: 13, color: contaminated ? colors.warning : colors.moss, marginTop: 2 }}>
                      {END_REASON_LABELS[b.endReason ?? 'abandoned']}
                    </Body>
                    <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
                      <Stat label="Colonized" value={st.daysToColonize !== null ? `${st.daysToColonize} d` : '—'} />
                      <Stat label="1st harvest" value={st.daysToFirstHarvest !== null ? `${st.daysToFirstHarvest} d` : '—'} />
                      <Stat label="Yield" value={st.totalYieldG ? formatWeight(st.totalYieldG, unit) : '—'} />
                    </View>
                    {notes.notes > 0 && (
                      <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.spore, gap: 2 }}>
                        {notes.latest && (
                          <Body numberOfLines={2} style={{ fontSize: 13, fontStyle: 'italic' }}>
                            “{notes.latest.text}”
                          </Body>
                        )}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Body muted style={{ fontSize: 12 }}>
                            <Ionicons name="create-outline" size={12} /> {notes.notes} note{notes.notes === 1 ? '' : 's'}
                          </Body>
                          {notes.photos > 0 && (
                            <Body muted style={{ fontSize: 12 }}>
                              <Ionicons name="camera-outline" size={12} /> {notes.photos} photo{notes.photos === 1 ? '' : 's'}
                            </Body>
                          )}
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        })}
        {!selecting && (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              <Button title="Export history" variant="ghost" onPress={transfer.exportNow} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Import history" variant="ghost" onPress={transfer.importNow} />
            </View>
          </View>
        )}
      </ScrollView>

      {selecting && (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16, gap: 6 }}>
          <Body muted style={{ textAlign: 'center', fontSize: 13 }}>
            {selected.length < 2 ? `Pick ${2 - selected.length} more (up to ${MAX_COMPARE})` : `${selected.length} selected`}
          </Body>
          <Button
            title="Compare"
            disabled={selected.length < 2}
            onPress={() => {
              router.push({ pathname: '/compare', params: { ids: selected.join(',') } });
              setSelecting(false);
              setSelected([]);
            }}
          />
        </View>
      )}
    </ScreenBackground>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { fonts } = useTheme();
  return (
    <View>
      <Body muted style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Body>
      <Body style={{ fontFamily: fonts.bodySemiBold }}>{value}</Body>
    </View>
  );
}
