import DateTimePicker from '@react-native-community/datetimepicker';
import { createElement, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View, type TextInputProps } from 'react-native';
import { formatShort, toDateStr, todayStr } from '../lib/dates';
import { useTheme } from '../theme';
import { Body, Heading } from './ui';

/** Bottom sheet used for quick entry (milestone date, observation, harvest, end batch). */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(30,23,18,0.45)' }} onPress={onClose} />
        <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius * 2, borderTopRightRadius: radius * 2, maxHeight: '85%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 36 }} keyboardShouldPersistTaps="handled">
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.spore }} />
            <Heading style={{ fontSize: 20 }}>{title}</Heading>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function useInputStyle() {
  const { colors, fonts, radius } = useTheme();
  return {
    backgroundColor: colors.surface,
    color: colors.ink,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.spore,
  } as const;
}

export function Input(props: TextInputProps) {
  const { colors } = useTheme();
  const style = useInputStyle();
  return <TextInput placeholderTextColor={colors.inkMuted} {...props} style={[style, props.style]} />;
}

/** Tap to open the native date picker. Defaults are the caller's job (usually today). */
export function DateField({ value, onChange, max, min }: { value: string; onChange: (d: string) => void; max?: string; min?: string }) {
  const [open, setOpen] = useState(false);
  const style = useInputStyle();
  if (Platform.OS === 'web') return <WebDateInput value={value} onChange={onChange} max={max} min={min} style={style} />;
  return (
    <View>
      <Pressable onPress={() => setOpen(true)} style={style}>
        <Body>{value === todayStr() ? `Today (${formatShort(value)})` : formatShort(value)}</Body>
      </Pressable>
      {open && (
        <DateTimePicker
          value={new Date(`${value}T12:00:00`)}
          mode="date"
          maximumDate={max ? new Date(`${max}T12:00:00`) : undefined}
          minimumDate={min ? new Date(`${min}T12:00:00`) : undefined}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(e, d) => {
            setOpen(Platform.OS === 'ios');
            if (d && e.type !== 'dismissed') onChange(toDateStr(d));
          }}
        />
      )}
    </View>
  );
}

/** The native picker has no web build; use the browser's own date input there. */
function WebDateInput({ value, onChange, max, min, style }: { value: string; onChange: (d: string) => void; max?: string; min?: string; style: object }) {
  const { colors, fonts } = useTheme();
  return createElement('input', {
    type: 'date',
    value,
    max,
    min,
    onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
    style: { ...style, borderStyle: 'solid', fontFamily: fonts.body, fontSize: 16, color: colors.ink, width: '100%', boxSizing: 'border-box', colorScheme: 'light dark' },
  });
}

export function FieldLabel({ children }: { children: string }) {
  const { fonts } = useTheme();
  return (
    <Body muted style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6 }}>
      {children}
    </Body>
  );
}
