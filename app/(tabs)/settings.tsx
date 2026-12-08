import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { ChipRow } from '../../src/components/Chips';
import { ScreenBackground } from '../../src/components/Paper';
import { Body, Card, Heading } from '../../src/components/ui';
import type { Settings } from '../../src/lib/types';
import { updateSettings } from '../../src/store/actions';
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
  const { colors } = useTheme();
  const { settings, species } = state;
  const [picking, setPicking] = useState<TimeKey | null>(null);
  const set = (patch: Partial<Settings>) => update((s) => updateSettings(s, patch));

  const switchProps = { trackColor: { true: colors.accent, false: colors.spore }, thumbColor: colors.background };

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
          {Platform.OS === 'web' && <Body muted style={{ fontSize: 12 }}>Notifications only work in the phone app.</Body>}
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

        <Heading style={{ fontSize: 20, marginTop: 8 }}>Species</Heading>
        {species.map((s) => (
          <Card key={s.id}>
            <Body style={{ fontSize: 16 }}>{s.name}</Body>
            <Body muted>
              {s.category} · {s.phases.length} phases · {s.maxFlushes ?? 'seasonal'} flushes
            </Body>
          </Card>
        ))}
        <Body muted style={{ fontSize: 12 }}>Custom species and editing presets arrive in a later milestone.</Body>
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
