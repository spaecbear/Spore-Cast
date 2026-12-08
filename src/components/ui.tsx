import type { ReactNode } from 'react';
import { Pressable, Text, View, type TextProps, type ViewProps } from 'react-native';
import { CoffeeRing } from './Paper';
import { useTheme } from '../theme';

export function Heading({ style, ...rest }: TextProps) {
  const { colors, fonts } = useTheme();
  return <Text style={[{ fontFamily: fonts.heading, fontSize: 24, color: colors.ink }, style]} {...rest} />;
}

export function Body({ muted, style, ...rest }: TextProps & { muted?: boolean }) {
  const { colors, fonts } = useTheme();
  return (
    <Text
      style={[{ fontFamily: fonts.body, fontSize: 15, color: muted ? colors.inkMuted : colors.ink }, style]}
      {...rest}
    />
  );
}

export function Card({ style, children, stain, ...rest }: ViewProps & { stain?: boolean }) {
  const { colors, radius, shadow } = useTheme();
  return (
    <View
      style={[{ backgroundColor: colors.surface, borderRadius: radius, padding: 16, overflow: 'hidden' }, shadow, style]}
      {...rest}
    >
      {stain && (
        <View style={{ position: 'absolute', right: -40, bottom: -40 }} pointerEvents="none">
          <CoffeeRing size={110} opacity={0.1} />
        </View>
      )}
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
}) {
  const { colors, fonts, radius } = useTheme();
  const bg = variant === 'primary' ? colors.accent : variant === 'danger' ? colors.warning : 'transparent';
  const fg = variant === 'ghost' ? colors.accent : colors.onAccent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        backgroundColor: bg,
        borderRadius: radius,
        paddingVertical: 12,
        paddingHorizontal: 18,
        alignItems: 'center',
        borderWidth: variant === 'ghost' ? 1 : 0,
        borderColor: colors.accent,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: fg, fontFamily: fonts.bodySemiBold, fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

/** Centered empty state with a coffee ring sitting behind blank space above the text. */
export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingTop: 48, paddingHorizontal: 32, gap: 8 }}>
      <View style={{ height: 140, justifyContent: 'center' }}>
        <CoffeeRing size={140} opacity={0.18} />
      </View>
      <Heading style={{ fontSize: 20, textAlign: 'center' }}>{title}</Heading>
      <Body muted style={{ textAlign: 'center' }}>
        {message}
      </Body>
      <View style={{ height: 1, width: 60, backgroundColor: colors.spore, marginVertical: 8 }} />
      {action}
    </View>
  );
}
