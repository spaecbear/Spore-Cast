import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { ChipRow } from '../../src/components/Chips';
import { NotificationStatus } from '../../src/components/NotificationStatus';
import { confirmDestructive, notify } from '../../src/components/confirm';
import { useHistoryTransfer } from '../../src/components/useHistoryTransfer';
import { ScreenBackground } from '../../src/components/Paper';
import { Body, Button, Card, Heading } from '../../src/components/ui';
import type { Settings } from '../../src/lib/types';
import { syncAll, updateSettings } from '../../src/store/actions';
import { importCustomSpecies, parseBackup } from '../../src/store/backup';
import { exportBackup, pickBackupText } from '../../src/store/backupFiles';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

type TimeKey = 'digestTime' | 'nudgeTime' | 'reminderTime';

const toDate = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};
const label = (hhmm: string) => format(toDate(hhmm), 'h:mm a');

export default function SettingsScreen() {
  const { state, update } = useStore();
  const { colors, fonts } = useTheme();
  const { settings, species } = state;
  const [picking, setPicking] = useState<TimeKey | null>(null);
  const history = useHistoryTransfer();
  const set = (patch: Partial<Settings>) => update((s) => updateSettings(s, patch));

  const runImport = async (mode: 'all' | 'species') => {
    try {
      const text = await pickBackupText();
      if (!text) return;
      const incoming = parseBackup(text);
      if (mode === 'species') {
        const { added, updated } = importCustomSpecies(state, incoming.species);
        update((s) => importCustomSpecies(s, incoming.species).state);
        notify('Species imported', added + updated ? `${added} added, ${updated} updated.` : 'No custom species in that backup.');
        return;
      }
      const n = incoming.batches.length;
      confirmDestructive(
        'Replace all data?',
        `This replaces everything on this phone with the backup (${n} batch${n === 1 ? '' : 'es'}).`,
        'Replace',
        () => update(() => syncAll(incoming)),
      );
    } catch (e) {
      notify('Import failed', e instanceof Error ? e.message : String(e));
    }
  };

  const switchProps = { trackColor: { true: colors.accent, false: colors.spore }, thumbColor: colors.background, activeThumbColor: colors.background } as object;

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <Heading style={{ fontSize: 20 }}>Reminders</Heading>
        <Card style={{ gap: 4 }}>
          <Row label="Morning digest" hint="Today's tasks across all batches">
            <TimeButton value={settings.digestTime} onPress={() => setPicking('digestTime')} />
          </Row>
          <Divider />
          <Row label="Evening nudge" hint="Only if tasks are still unchecked">
            <Switch value={settings.eveningNudgeEnabled} onValueChange={(v) => set({ eveningNudgeEnabled: v })} {...switchProps} />
          </Row>
          {settings.eveningNudgeEnabled && (
            <Row label="Nudge time">
              <TimeButton value={settings.nudgeTime} onPress={() => setPicking('nudgeTime')} />
            </Row>
          )}
          <Divider />
          <Row label="Task reminders" hint="Fresh air exchange, harvest window">
            <Switch value={settings.taskRemindersEnabled} onValueChange={(v) => set({ taskRemindersEnabled: v })} {...switchProps} />
          </Row>
          {settings.taskRemindersEnabled && (
            <Row label="Reminder time">
              <TimeButton value={settings.reminderTime} onPress={() => setPicking('reminderTime')} />
            </Row>
          )}
          <Divider />
          <NotificationStatus />
        </Card>

        <Heading style={{ fontSize: 20, marginTop: 8 }}>Appearance</Heading>
        <Card style={{ gap: 8 }}>
          <Body>Theme</Body>
          <ChipRow
            value={settings.theme}
            onChange={(v) => set({ theme: v })}
            options={[{ value: 'system', label: 'Match phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Espresso (dark)' }]}
          />
        </Card>

        <Heading style={{ fontSize: 20, marginTop: 8 }}>Units</Heading>
        <Card style={{ gap: 12 }}>
          <Row label="Weight">
            <ChipRow value={settings.weightUnit} onChange={(v) => set({ weightUnit: v })} options={[{ value: 'g', label: 'g' }, { value: 'oz', label: 'oz' }]} />
          </Row>
          <Row label="Temperature">
            <ChipRow value={settings.tempUnit} onChange={(v) => set({ tempUnit: v })} options={[{ value: 'F', label: '°F' }, { value: 'C', label: '°C' }]} />
          </Row>
        </Card>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <Heading style={{ fontSize: 20 }}>Species</Heading>
          <Pressable onPress={() => router.push('/species/new')}>
            <Body style={{ color: colors.accent, fontFamily: fonts.bodySemiBold }}>+ New species</Body>
          </Pressable>
        </View>
        {species.map((s) => (
          <Pressable key={s.id} onPress={() => router.push(`/species/${s.id}`)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Body style={{ fontSize: 16 }}>
                  {s.name}
                  {s.isCustom ? <Body muted style={{ fontSize: 12 }}>  custom</Body> : null}
                </Body>
                <Body muted style={{ fontSize: 13 }}>
                  {s.category} · {s.phases.length} phases · {s.maxFlushes ?? 'seasonal'} flushes
                </Body>
              </View>
              <Pressable onPress={() => router.push({ pathname: '/species/[id]', params: { id: 'new', copy: s.id } })} hitSlop={8}>
                <Body style={{ color: colors.accent, fontSize: 13, fontFamily: fonts.bodySemiBold }}>Duplicate</Body>
              </Pressable>
            </Card>
          </Pressable>
        ))}

        <Heading style={{ fontSize: 20, marginTop: 8 }}>Backup</Heading>
        <Card style={{ gap: 10 }}>
          <Body style={{ fontFamily: fonts.bodySemiBold }}>Move history to another phone</Body>
          <Body muted style={{ fontSize: 13 }}>
            Finished grows with their milestones, notes, harvests, species and photos. Importing adds to what's already here; nothing is replaced.
          </Body>
          <Button title="Export history" onPress={history.exportNow} />
          <Button title="Import history" variant="ghost" onPress={history.importNow} />
          <View style={{ height: 1, backgroundColor: colors.spore, marginVertical: 4 }} />
          <Body style={{ fontFamily: fonts.bodySemiBold }}>Full backup</Body>
          <Body muted style={{ fontSize: 13 }}>
            One JSON file with your batches, tasks, notes, harvests, species and settings. Restoring replaces everything. Photos stay on this phone.
          </Body>
          <Button title="Export backup" onPress={() => exportBackup(state).catch((e) => notify('Export failed', String(e?.message ?? e)))} />
          <Button title="Import custom species" variant="ghost" onPress={() => runImport('species')} />
          <Button title="Restore everything from backup" variant="ghost" onPress={() => runImport('all')} />
        </Card>
      </ScrollView>

      {picking && (
        <DateTimePicker
          value={toDate(settings[picking])}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(e, d) => {
            setPicking(null);
            if (d && e.type !== 'dismissed') set({ [picking]: format(d, 'HH:mm') } as Partial<Settings>);
          }}
        />
      )}
    </ScreenBackground>
  );
}

function Row({ label: text, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Body>{text}</Body>
        {hint && <Body muted style={{ fontSize: 12 }}>{hint}</Body>}
      </View>
      {children}
    </View>
  );
}

function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.spore, marginVertical: 4 }} />;
}

function TimeButton({ value, onPress }: { value: string; onPress: () => void }) {
  const { colors, fonts, radius } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ backgroundColor: colors.background, borderRadius: radius, paddingVertical: 6, paddingHorizontal: 12 }}>
      <Body style={{ fontFamily: fonts.bodySemiBold, color: colors.accent }}>{label(value)}</Body>
    </Pressable>
  );
}
