import { useState } from 'react';
import { Image, Switch, View } from 'react-native';
import { todayStr } from '../lib/dates';
import { CONTAMINATION_LABELS } from '../lib/labels';
import type { ContaminationType } from '../lib/types';
import { addObservation } from '../store/actions';
import { deletePhoto, pickPhoto } from '../store/photos';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { ChipRow } from './Chips';
import { DateField, FieldLabel, Input, Sheet } from './Sheet';
import { Body, Button } from './ui';

export function ObservationSheet({ batchId, visible, onClose }: { batchId: string; visible: boolean; onClose: () => void }) {
  const { update } = useStore();
  const { colors, radius } = useTheme();
  const [date, setDate] = useState(todayStr());
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [contam, setContam] = useState(false);
  const [contamType, setContamType] = useState<ContaminationType>('green_mold');

  const reset = () => {
    setDate(todayStr());
    setText('');
    setPhoto(null);
    setContam(false);
  };
  const save = () => {
    update((s) =>
      addObservation(s, {
        batchId,
        date,
        text: text.trim(),
        photoUri: photo,
        isContamination: contam,
        contaminationType: contam ? contamType : null,
      }),
    );
    reset();
    onClose();
  };
  const choose = async (src: 'camera' | 'library') => {
    const uri = await pickPhoto(src);
    if (uri) setPhoto(uri);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Add observation">
      <FieldLabel>Date</FieldLabel>
      <DateField value={date} onChange={setDate} max={todayStr()} />
      <FieldLabel>Note</FieldLabel>
      <Input value={text} onChangeText={setText} multiline placeholder="What do you see?" style={{ minHeight: 80, textAlignVertical: 'top' }} />
      {photo ? (
        <View>
          <Image source={{ uri: photo }} style={{ width: '100%', height: 200, borderRadius: radius }} />
          <Button title="Remove photo" variant="ghost" onPress={() => { deletePhoto(photo); setPhoto(null); }} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button title="Take photo" variant="ghost" onPress={() => choose('camera')} /></View>
          <View style={{ flex: 1 }}><Button title="From library" variant="ghost" onPress={() => choose('library')} /></View>
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Body style={{ color: contam ? colors.warning : colors.ink }}>Flag contamination</Body>
        <Switch value={contam} onValueChange={setContam} trackColor={{ true: colors.warning, false: colors.spore }} thumbColor={colors.background} {...({ activeThumbColor: colors.background } as object)} />
      </View>
      {contam && (
        <ChipRow
          value={contamType}
          onChange={setContamType}
          options={(Object.keys(CONTAMINATION_LABELS) as ContaminationType[]).map((value) => ({ value, label: CONTAMINATION_LABELS[value] }))}
        />
      )}
      <Button title="Save" onPress={save} disabled={!text.trim() && !photo && !contam} />
    </Sheet>
  );
}
