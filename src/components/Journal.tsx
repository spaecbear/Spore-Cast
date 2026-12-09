// Batch journal: notes, photos, milestones and harvests on one dated timeline.
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, View } from 'react-native';
import { formatShort } from '../lib/dates';
import type { JournalEntry } from '../lib/insights';
import { CONTAMINATION_LABELS } from '../lib/labels';
import type { Observation } from '../lib/types';
import { formatYield } from '../lib/units';
import { deleteObservation } from '../store/actions';
import { deletePhoto } from '../store/photos';
import { useStore } from '../store/StoreProvider';
import { useTheme } from '../theme';
import { confirmDestructive } from './confirm';
import { Body } from './ui';

export function Journal({ entries, unit }: { entries: JournalEntry[]; unit: 'g' | 'oz' }) {
  const { update } = useStore();
  const { colors, radius, fonts } = useTheme();
  if (!entries.length) return <Body muted>Nothing logged yet.</Body>;
  const hasNotes = entries.some((e) => e.kind === 'note');
  const confirmDelete = (o: Observation) =>
    confirmDestructive('Delete note?', undefined, 'Delete', () => {
      deletePhoto(o.photoUri);
      update((s) => deleteObservation(s, o.id));
    });

  return (
    <View>
      {entries.map((e, i) => {
        const last = i === entries.length - 1;
        const icon =
          e.kind === 'harvest' ? 'basket-outline' : e.kind === 'milestone' ? 'flag-outline' : e.observation.isContamination ? 'warning-outline' : e.observation.photoUri && !e.observation.text ? 'camera-outline' : 'create-outline';
        const tint = e.kind === 'note' && e.observation.isContamination ? colors.warning : e.kind === 'note' ? colors.accent : colors.moss;
        return (
          <Pressable key={i} disabled={e.kind !== 'note'} onLongPress={() => e.kind === 'note' && confirmDelete(e.observation)} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ alignItems: 'center', width: 26 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={icon} size={14} color={tint} />
              </View>
              {!last && <View style={{ flex: 1, width: 2, backgroundColor: colors.spore, marginVertical: 2 }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 16, gap: 4 }}>
              <Body muted style={{ fontSize: 12, fontFamily: fonts.bodySemiBold }}>
                {formatShort(e.date)} · Day {e.day}
              </Body>
              {e.kind === 'milestone' && (
                <>
                  <Body style={{ fontFamily: fonts.bodyMedium }}>{e.label}</Body>
                  {!!e.note && <Body muted>{e.note}</Body>}
                </>
              )}
              {e.kind === 'harvest' && (
                <Body style={{ fontFamily: fonts.bodyMedium }}>
                  Harvested {formatYield(e.weightG, e.count, unit)} · flush {e.flush}
                </Body>
              )}
              {e.kind === 'note' && (
                <>
                  {e.observation.isContamination && (
                    <Body style={{ color: colors.warning, fontSize: 13 }}>
                      Contamination: {CONTAMINATION_LABELS[e.observation.contaminationType ?? 'other']}
                    </Body>
                  )}
                  {!!e.observation.text && <Body>{e.observation.text}</Body>}
                  {e.observation.photoUri && (
                    <Image source={{ uri: e.observation.photoUri }} style={{ width: '100%', height: 200, borderRadius: radius }} />
                  )}
                </>
              )}
            </View>
          </Pressable>
        );
      })}
      {hasNotes && <Body muted style={{ fontSize: 12, marginTop: 10 }}>Long-press a note to delete it.</Body>}
    </View>
  );
}
