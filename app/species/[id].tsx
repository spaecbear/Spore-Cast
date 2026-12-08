// Species editor: basics, phases and tasks, schedule preview. id = existing id or "new".
// ?copy=<id> starts from a duplicate of that species.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ChipRow } from '../../src/components/Chips';
import { confirmDestructive } from '../../src/components/confirm';
import { ScreenBackground } from '../../src/components/Paper';
import { SchedulePreview } from '../../src/components/SchedulePreview';
import { FieldLabel, Input } from '../../src/components/Sheet';
import { IntInput, move, Toggle } from '../../src/components/species/fields';
import { PhaseEditor } from '../../src/components/species/PhaseEditor';
import { Body, Button, Card, Heading } from '../../src/components/ui';
import { todayStr } from '../../src/lib/dates';
import { CONTAINER_LABELS, SUBSTRATE_LABELS } from '../../src/lib/labels';
import { generateSchedule } from '../../src/lib/schedule';
import type { ContainerType, Species, Substrate } from '../../src/lib/types';
import { blankPhase, blankSpecies, deleteSpecies, duplicateSpecies, saveSpecies, speciesInUse, validateSpecies } from '../../src/store/species';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

const PREVIEW_VOLUMES: Record<ContainerType, number> = { monotub: 50, shoebox: 6, grow_bag: 3, jar: 1, bucket: 19, outdoor_bed: 200 };

export default function SpeciesEditorScreen() {
  const { id, copy } = useLocalSearchParams<{ id: string; copy?: string }>();
  const { state, update } = useStore();
  const { colors } = useTheme();

  const [draft, setDraft] = useState<Species>(() => {
    const source = state.species.find((s) => s.id === (copy ?? id));
    if (copy && source) return duplicateSpecies(source);
    if (source) return JSON.parse(JSON.stringify(source));
    return blankSpecies();
  });
  const [previewContainer, setPreviewContainer] = useState<ContainerType>(draft.category === 'outdoor' ? 'outdoor_bed' : 'monotub');
  const [showPreview, setShowPreview] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const isNew = !state.species.some((s) => s.id === draft.id);
  const errors = validateSpecies(draft, state.species);
  const set = (patch: Partial<Species>) => setDraft((d) => ({ ...d, ...patch }));
  const setPhases = (phases: Species['phases']) => set({ phases });

  const preview = useMemo(() => {
    if (errors.some((e) => !e.startsWith('Give') && !e.startsWith('Another'))) return null;
    return generateSchedule({
      phases: draft.phases,
      maxFlushes: draft.maxFlushes,
      containerType: previewContainer,
      containerVolumeL: PREVIEW_VOLUMES[previewContainer],
      startDate: todayStr(),
    });
  }, [draft, previewContainer, errors]);

  const save = () => {
    if (errors.length) {
      setShowErrors(true);
      return;
    }
    update((s) => saveSpecies(s, { ...draft, name: draft.name.trim() }));
    router.back();
  };

  const remove = () =>
    confirmDestructive(`Delete ${draft.name}?`, 'Batches already started keep their schedules.', 'Delete', () => {
      update((s) => deleteSpecies(s, draft.id));
      router.back();
    });

  const inUse = speciesInUse(state, draft.id);
  const activeUsing = state.batches.filter((b) => b.speciesId === draft.id && b.status === 'active').length;

  return (
    <ScreenBackground>
      <Stack.Screen options={{ title: isNew ? 'New species' : `Edit ${draft.name || 'species'}` }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 10 }}>
          <FieldLabel>Name</FieldLabel>
          <Input value={draft.name} onChangeText={(name) => set({ name })} placeholder="e.g. Pearl oyster" />
          <FieldLabel>Grown</FieldLabel>
          <ChipRow value={draft.category} onChange={(category) => set({ category })} options={[{ value: 'indoor', label: 'Indoor' }, { value: 'outdoor', label: 'Outdoor' }]} />
          <FieldLabel>Default substrate</FieldLabel>
          <ChipRow
            value={draft.defaultSubstrate}
            onChange={(defaultSubstrate) => set({ defaultSubstrate })}
            options={(Object.keys(SUBSTRATE_LABELS) as Substrate[]).map((value) => ({ value, label: SUBSTRATE_LABELS[value] }))}
          />
          <Toggle label="Seasonal (no flush limit)" value={draft.maxFlushes === null} onChange={(v) => set({ maxFlushes: v ? null : 2 })} />
          {draft.maxFlushes !== null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Body style={{ fontSize: 14 }}>Max flushes</Body>
              <IntInput value={draft.maxFlushes} min={1} onChange={(maxFlushes) => set({ maxFlushes })} />
            </View>
          )}
          <FieldLabel>Notes</FieldLabel>
          <Input value={draft.notes} onChangeText={(notes) => set({ notes })} multiline placeholder="Fruiting conditions, temps…" style={{ minHeight: 64, textAlignVertical: 'top' }} />
        </Card>

        <Heading style={{ fontSize: 20, marginTop: 4 }}>Phases</Heading>
        {draft.phases.map((p, i) => (
          <PhaseEditor
            key={p.id}
            phase={p}
            index={i}
            count={draft.phases.length}
            onChange={(np) => setPhases(draft.phases.map((x, j) => (j === i ? np : x)))}
            onMove={(by) => setPhases(move(draft.phases, i, by))}
            onDelete={() => setPhases(draft.phases.filter((_, j) => j !== i))}
          />
        ))}
        <Button title="+ Add phase" variant="ghost" onPress={() => setPhases([...draft.phases, blankPhase()])} />

        <Heading style={{ fontSize: 20, marginTop: 4 }}>Preview</Heading>
        <Card style={{ gap: 10 }}>
          <ChipRow
            value={previewContainer}
            onChange={setPreviewContainer}
            options={(Object.keys(CONTAINER_LABELS) as ContainerType[]).map((value) => ({ value, label: `${CONTAINER_LABELS[value]} ${PREVIEW_VOLUMES[value]} L` }))}
          />
          <Button title={showPreview ? 'Hide schedule' : 'Preview schedule'} variant="ghost" onPress={() => setShowPreview(!showPreview)} disabled={!preview} />
          {showPreview && preview && <SchedulePreview schedule={preview} />}
        </Card>

        {showErrors && errors.length > 0 && (
          <Card style={{ gap: 4, borderWidth: 1, borderColor: colors.warning }}>
            {errors.map((e) => (
              <Body key={e} style={{ color: colors.warning, fontSize: 14 }}>• {e}</Body>
            ))}
          </Card>
        )}

        {activeUsing > 0 && !isNew && (
          <Body muted style={{ fontSize: 13 }}>
            Changes apply to new batches. {activeUsing} active batch{activeUsing === 1 ? '' : 'es'} keep their current schedule; open one and tap "Apply species changes" to update it.
          </Body>
        )}
        <Button title="Save species" onPress={save} />
        {!isNew && !inUse && <Button title="Delete species" variant="ghost" onPress={remove} />}
      </ScrollView>
    </ScreenBackground>
  );
}
