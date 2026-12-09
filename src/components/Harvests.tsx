import { confirmDestructive } from './confirm';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatShort, todayStr } from '../lib/dates';
import type { Harvest } from '../lib/types';
import { formatWeight, parseWeight } from '../lib/units';
import { addHarvest, deleteHarvest, nextFlushNumber } from '../store/actions';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { ChipRow } from './Chips';
import { DateField, FieldLabel, Input, Sheet } from './Sheet';
import { Body, Button } from './ui';

export function HarvestSheet({
  batchId,
  visible,
  onClose,
  initialFlush,
  onSaved,
}: {
  batchId: string;
  visible: boolean;
  onClose: () => void;
  /** Preselect a flush (e.g. from that flush's harvest task). */
  initialFlush?: number;
  onSaved?: () => void;
}) {
  const { state, update } = useStore();
  const unit = state.settings.weightUnit;
  const next = initialFlush ?? nextFlushNumber(state, batchId);
  const [flush, setFlush] = useState<string | null>(null);
  const [date, setDate] = useState(todayStr());
  const [weight, setWeight] = useState('');
  const grams = parseWeight(weight, unit);
  const flushNo = Number(flush ?? next);
  const options = Array.from({ length: Math.max(next, 3) }, (_, i) => ({ value: String(i + 1), label: `Flush ${i + 1}` }));

  const save = () => {
    if (!grams) return;
    update((s) => addHarvest(s, { batchId, flushNumber: flushNo, date, weightG: grams }));
    onSaved?.();
    setWeight('');
    setFlush(null);
    setDate(todayStr());
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Record harvest">
      <FieldLabel>Flush</FieldLabel>
      <ChipRow value={flush ?? String(next)} onChange={setFlush} options={options} />
      <FieldLabel>Harvested on</FieldLabel>
      <DateField value={date} onChange={setDate} max={todayStr()} />
      <FieldLabel>{`Fresh weight (${unit})`}</FieldLabel>
      <Input value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={unit === 'g' ? 'e.g. 350' : 'e.g. 12.5'} />
      <Body muted style={{ fontSize: 13 }}>
        Recording a harvest ends that flush's fruiting phase and starts the rest period the next day.
      </Body>
      <Button title="Save harvest" onPress={save} disabled={!grams} />
    </Sheet>
  );
}

export function HarvestLog({ items, dryWeightG }: { items: Harvest[]; dryWeightG: number | null }) {
  const { state, update } = useStore();
  const { colors, fonts } = useTheme();
  const unit = state.settings.weightUnit;
  if (!items.length) return <Body muted>No harvests yet.</Body>;
  const sorted = [...items].sort((a, b) => a.flushNumber - b.flushNumber || a.date.localeCompare(b.date));
  const total = items.reduce((n, h) => n + h.weightG, 0);
  const confirmDelete = (h: Harvest) =>
    confirmDestructive(`Delete flush ${h.flushNumber} harvest?`, undefined, 'Delete', () =>
      update((s) => deleteHarvest(s, h.id)),
    );
  return (
    <View style={{ gap: 6 }}>
      {sorted.map((h) => (
        <Pressable key={h.id} onLongPress={() => confirmDelete(h)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
          <Body>
            Flush {h.flushNumber} <Body muted>· {formatShort(h.date)}</Body>
          </Body>
          <Body style={{ fontFamily: fonts.bodySemiBold }}>{formatWeight(h.weightG, unit)}</Body>
        </Pressable>
      ))}
      <View style={{ height: 1, backgroundColor: colors.spore }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Body style={{ fontFamily: fonts.bodySemiBold }}>Total</Body>
        <Body style={{ fontFamily: fonts.bodySemiBold, color: colors.moss }}>{formatWeight(total, unit)}</Body>
      </View>
      {dryWeightG ? (
        <Body muted style={{ fontSize: 13 }}>
          Biological efficiency {Math.round((total / dryWeightG) * 100)}%
        </Body>
      ) : null}
      <Body muted style={{ fontSize: 12 }}>Long-press a row to delete it.</Body>
    </View>
  );
}
