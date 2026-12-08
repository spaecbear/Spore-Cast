import DateTimePicker from '@react-native-community/datetimepicker';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { ChipRow } from '../../src/components/Chips';
import { ScreenBackground } from '../../src/components/Paper';
import { SchedulePreview } from '../../src/components/SchedulePreview';
import { Body, Button, Card } from '../../src/components/ui';
import { formatShort, lToQuarts, quartsToL, toDateStr, todayStr } from '../../src/lib/dates';
import { CONTAINER_LABELS, SUBSTRATE_LABELS } from '../../src/lib/labels';
import { generateSchedule } from '../../src/lib/schedule';
import type { ContainerType, Substrate } from '../../src/lib/types';
import { createBatch, defaultBatchName } from '../../src/store/actions';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

const NEW_SPECIES = '__new';

/** Sensible starting sizes in litres. */
const DEFAULT_VOLUME_L: Record<ContainerType, number> = {
  monotub: 50,
  shoebox: 6,
  grow_bag: 3,
  jar: 1,
  bucket: 19,
  outdoor_bed: 200,
};

const containerOptions = (Object.keys(CONTAINER_LABELS) as ContainerType[]).map((value) => ({
  value,
  label: CONTAINER_LABELS[value],
}));
const substrateOptions = (Object.keys(SUBSTRATE_LABELS) as Substrate[]).map((value) => ({
  value,
  label: SUBSTRATE_LABELS[value],
}));

export default function NewBatchScreen() {
  const { state, update } = useStore();
  const { colors, fonts, radius } = useTheme();

  const [speciesId, setSpeciesId] = useState(state.species[0]?.id ?? '');
  const species = state.species.find((s) => s.id === speciesId)!;
  const [container, setContainer] = useState<ContainerType>(species.category === 'outdoor' ? 'outdoor_bed' : 'monotub');
  const [unit, setUnit] = useState<'qt' | 'L'>('qt');
  const [volumeText, setVolumeText] = useState(String(Math.round(lToQuarts(DEFAULT_VOLUME_L.monotub))));
  const [substrate, setSubstrate] = useState<Substrate>(species.defaultSubstrate);
  const [startDate, setStartDate] = useState(todayStr());
  const [showDate, setShowDate] = useState(false);
  const [name, setName] = useState('');
  const [preview, setPreview] = useState(false);

  const volumeL = useMemo(() => {
    const v = parseFloat(volumeText);
    if (!isFinite(v) || v <= 0) return null;
    return unit === 'qt' ? quartsToL(v) : v;
  }, [volumeText, unit]);

  const setVolumeL = (l: number, u = unit) =>
    setVolumeText(String(Math.round((u === 'qt' ? lToQuarts(l) : l) * 10) / 10));

  const pickSpecies = (id: string) => {
    const s = state.species.find((x) => x.id === id)!;
    setSpeciesId(id);
    setSubstrate(s.defaultSubstrate);
    if (s.category === 'outdoor' && container !== 'outdoor_bed') pickContainer('outdoor_bed');
    if (s.category === 'indoor' && container === 'outdoor_bed') pickContainer('monotub');
  };
  const pickContainer = (c: ContainerType) => {
    setContainer(c);
    setVolumeL(DEFAULT_VOLUME_L[c]);
  };
  const toggleUnit = (u: 'qt' | 'L') => {
    if (u === unit) return;
    if (volumeL) setVolumeL(volumeL, u);
    setUnit(u);
  };

  const schedule = useMemo(
    () =>
      volumeL
        ? generateSchedule({
            phases: species.phases,
            maxFlushes: species.maxFlushes,
            containerType: container,
            containerVolumeL: volumeL,
            startDate,
          })
        : null,
    [species, container, volumeL, startDate],
  );

  const create = () => {
    if (!volumeL) return;
    let id = '';
    update((s) => {
      const r = createBatch(s, { name, species, containerType: container, containerVolumeL: volumeL, substrate, startDate });
      id = r.batch.id;
      return r.state;
    });
    router.replace(`/batch/${id}`);
  };

  const inputStyle = {
    backgroundColor: colors.surface,
    color: colors.ink,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.spore,
  };

  return (
    <ScreenBackground>
      <Stack.Screen options={{ title: 'New batch' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Field label="Species">
          <ChipRow
            options={[...state.species.map((s) => ({ value: s.id, label: s.name })), { value: NEW_SPECIES, label: '+ New species' }]}
            value={speciesId}
            onChange={(id) => (id === NEW_SPECIES ? router.push('/species/new') : pickSpecies(id))}
          />
        </Field>

        <Field label="Container">
          <ChipRow options={containerOptions} value={container} onChange={pickContainer} />
        </Field>

        <Field label="Size">
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              value={volumeText}
              onChangeText={setVolumeText}
              keyboardType="decimal-pad"
              style={[inputStyle, { flex: 1 }]}
            />
            <ChipRow options={[{ value: 'qt', label: 'qt' }, { value: 'L', label: 'L' }]} value={unit} onChange={toggleUnit} />
          </View>
        </Field>

        <Field label="Substrate">
          <ChipRow options={substrateOptions} value={substrate} onChange={setSubstrate} />
        </Field>

        <Field label="Start date">
          <Pressable onPress={() => setShowDate(true)} style={inputStyle}>
            <Body>{startDate === todayStr() ? `Today (${formatShort(startDate)})` : formatShort(startDate)}</Body>
          </Pressable>
          {showDate && (
            <DateTimePicker
              value={new Date(`${startDate}T12:00:00`)}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onChange={(e, d) => {
                setShowDate(Platform.OS === 'ios');
                if (d && e.type !== 'dismissed') setStartDate(toDateStr(d));
              }}
            />
          )}
        </Field>

        <Field label="Name (optional)">
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={defaultBatchName(state, species)}
            placeholderTextColor={colors.inkMuted}
            style={inputStyle}
          />
        </Field>

        {preview && schedule && (
          <Card>
            <SchedulePreview schedule={schedule} />
          </Card>
        )}

        <View style={{ gap: 10 }}>
          <Button title={preview ? 'Hide schedule' : 'Preview schedule'} variant="ghost" onPress={() => setPreview(!preview)} disabled={!schedule} />
          <Button title="Create batch" onPress={create} disabled={!volumeL} />
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const { fonts } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Body muted style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {label}
      </Body>
      {children}
    </View>
  );
}
