import { Pressable, ScrollView, Text } from 'react-native';
import { useTheme } from '../theme';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

export function ChipRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ChipOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const { colors, fonts } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: on ? colors.accent : colors.spore,
              backgroundColor: on ? colors.accent : colors.surface,
            }}
          >
            <Text style={{ fontFamily: fonts.bodyMedium, color: on ? colors.onAccent : colors.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
