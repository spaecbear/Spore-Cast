import { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useTheme } from '../../theme';
import { Input } from '../Sheet';
import { Body } from '../ui';

/** Integer input that keeps its own text so partial edits ("", "-") don't fight the parent. */
export function IntInput({ value, onChange, min, width = 64 }: { value: number; onChange: (n: number) => void; min?: number; width?: number }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (parseInt(text, 10) !== value) setText(String(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Input
      value={text}
      keyboardType="numbers-and-punctuation"
      style={{ width, textAlign: 'center', paddingVertical: 6 }}
      onChangeText={(t) => {
        setText(t);
        const n = parseInt(t, 10);
        if (Number.isFinite(n) && (min === undefined || n >= min)) onChange(n);
      }}
    />
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Body style={{ fontSize: 14, flex: 1 }}>{label}</Body>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.spore }} thumbColor={colors.background} {...({ activeThumbColor: colors.background } as object)} />
    </View>
  );
}

/** Small text-button row for reorder / delete. */
export function RowActions({ onUp, onDown, onDelete }: { onUp?: () => void; onDown?: () => void; onDelete: () => void }) {
  const { colors, fonts } = useTheme();
  const btn = (label: string, fn: (() => void) | undefined, color = colors.accent) => (
    <Pressable onPress={fn} disabled={!fn} hitSlop={6}>
      <Body style={{ fontSize: 13, fontFamily: fonts.bodySemiBold, color, opacity: fn ? 1 : 0.35 }}>{label}</Body>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      {btn('↑', onUp)}
      {btn('↓', onDown)}
      {btn('Delete', onDelete, colors.warning)}
    </View>
  );
}

export function move<T>(xs: T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= xs.length) return xs;
  const out = [...xs];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
