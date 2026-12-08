// Summary across finished grows: totals plus a per-species yield chart.
import { View } from 'react-native';
import type { HistoryOverview as Overview } from '../lib/insights';
import { formatWeight } from '../lib/units';
import { useTheme } from '../theme';
import { Body, Card, Heading } from './ui';

export function HistoryOverview({ overview, unit }: { overview: Overview; unit: 'g' | 'oz' }) {
  const { colors, fonts, radius } = useTheme();
  const max = Math.max(1, ...overview.bySpecies.map((s) => s.totalYieldG));
  const contamPct = overview.grows ? Math.round((overview.contaminated / overview.grows) * 100) : 0;
  const big = (label: string, value: string, color = colors.ink) => (
    <View style={{ flex: 1 }}>
      <Body style={{ fontFamily: fonts.heading, fontSize: 22, color }}>{value}</Body>
      <Body muted style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Body>
    </View>
  );
  return (
    <Card stain style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row' }}>
        {big('Grows', String(overview.grows))}
        {big('Total yield', overview.totalYieldG ? formatWeight(overview.totalYieldG, unit) : '—', colors.moss)}
        {big('Contaminated', `${contamPct}%`, overview.contaminated ? colors.warning : colors.ink)}
      </View>
      <View style={{ gap: 12 }}>
        <Heading style={{ fontSize: 15 }}>By species</Heading>
        {overview.bySpecies.map((s) => (
          <View key={s.speciesId} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Body style={{ fontSize: 14, fontFamily: fonts.bodyMedium }}>{s.name}</Body>
              <Body style={{ fontSize: 14 }}>{s.totalYieldG ? formatWeight(s.totalYieldG, unit) : '—'}</Body>
            </View>
            <View style={{ height: 10, backgroundColor: colors.background, borderRadius: radius / 2, overflow: 'hidden' }}>
              <View style={{ width: `${(s.totalYieldG / max) * 100}%`, height: '100%', backgroundColor: colors.accent }} />
            </View>
            <Body muted style={{ fontSize: 12 }}>
              {[
                `${s.grows} grow${s.grows === 1 ? '' : 's'}`,
                s.avgYieldG !== null && `avg ${formatWeight(s.avgYieldG, unit)}`,
                s.avgDaysToFirstHarvest !== null && `1st harvest ~${Math.round(s.avgDaysToFirstHarvest)} d`,
                s.contaminated > 0 && `${s.contaminated} contaminated`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Body>
          </View>
        ))}
      </View>
    </Card>
  );
}
