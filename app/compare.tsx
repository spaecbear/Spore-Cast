import { Stack, useLocalSearchParams, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { ScreenBackground } from '../src/components/Paper';
import { Sheet } from '../src/components/Sheet';
import { Body, Card, Heading } from '../src/components/ui';
import { CONTAINER_LABELS, MILESTONE_LABELS } from '../src/lib/labels';
import { batchStats, type BatchStats } from '../src/lib/stats';
import type { Batch, MilestoneType } from '../src/lib/types';
import { formatYield, preferredMeasure } from '../src/lib/units';
import { useStore } from '../src/store/StoreProvider';
import { useTheme, type Palette } from '../src/theme';

/** Short marker letters for the timeline, with a legend underneath. */
const MARKERS: [MilestoneType, string][] = [
  ['first_mycelium', 'M'],
  ['half_colonized', '½'],
  ['fully_colonized', 'C'],
  ['first_pins', 'P'],
  ['first_harvest', 'H'],
  ['second_flush', '2'],
  ['batch_ended', '×'],
];

const seriesColors = (c: Palette) => [c.accent, c.moss, c.ink, c.inkMuted];

export default function CompareScreen() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const { state } = useStore();
  const { colors, fonts } = useTheme();
  const [chosen, setChosen] = useState<string[]>(() => (ids ?? '').split(',').filter(Boolean));
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const unit = state.settings.weightUnit;

  const batches = chosen.map((id) => state.batches.find((b) => b.id === id)).filter((b): b is Batch => !!b);
  const stats = batches.map((b) => batchStats(b, state.milestones, state.harvests));
  const palette = seriesColors(colors);
  const name = (b: Batch) => state.species.find((s) => s.id === b.speciesId)?.name ?? '';

  if (batches.length < 2) {
    return (
      <ScreenBackground>
        <Stack.Screen options={{ title: 'Compare' }} />
        <Body style={{ padding: 16 }}>Pick 2 to 4 batches from History to compare.</Body>
      </ScreenBackground>
    );
  }

  const candidates = state.batches.filter((b) => b.status === 'ended' && !chosen.includes(b.id));

  return (
    <ScreenBackground>
      <Stack.Screen options={{ title: 'Compare' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <Card>
          <Heading style={{ fontSize: 18, marginBottom: 8 }}>Timeline (day 0 = start)</Heading>
          <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {width > 0 && <Timeline batches={batches} stats={stats} width={width} palette={palette} />}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
            {MARKERS.map(([m, l]) => (
              <Body key={m} muted style={{ fontSize: 12 }}>
                <Body style={{ fontFamily: fonts.bodySemiBold, fontSize: 12 }}>{l}</Body> {MILESTONE_LABELS[m]}
              </Body>
            ))}
          </View>
        </Card>

        <Card>
          <Heading style={{ fontSize: 18, marginBottom: 8 }}>Yield</Heading>
          <YieldBars batches={batches} stats={stats} palette={palette} unit={unit} />
        </Card>

        <Card>
          <Heading style={{ fontSize: 18, marginBottom: 8 }}>Stats</Heading>
          <StatsTable batches={batches} stats={stats} palette={palette} unit={unit} />
        </Card>

        <Heading style={{ fontSize: 18 }}>Batches</Heading>
        {batches.map((b, i) => (
          <Card key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: palette[i] }} />
            <Pressable style={{ flex: 1 }} onPress={() => router.push(`/batch/${b.id}`)}>
              <Body style={{ fontFamily: fonts.bodySemiBold }}>{b.name}</Body>
              <Body muted style={{ fontSize: 13 }}>{name(b)} · {CONTAINER_LABELS[b.containerType]}</Body>
            </Pressable>
            {candidates.length > 0 && (
              <Pressable onPress={() => setSwapIndex(i)}>
                <Body style={{ color: colors.accent, fontFamily: fonts.bodySemiBold }}>Swap</Body>
              </Pressable>
            )}
          </Card>
        ))}
      </ScrollView>

      <Sheet visible={swapIndex !== null} onClose={() => setSwapIndex(null)} title="Swap in a batch">
        {candidates.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => {
              setChosen((cur) => cur.map((id, i) => (i === swapIndex ? b.id : id)));
              setSwapIndex(null);
            }}
            style={{ paddingVertical: 10 }}
          >
            <Body style={{ fontFamily: fonts.bodySemiBold }}>{b.name}</Body>
            <Body muted style={{ fontSize: 13 }}>{name(b)} · {CONTAINER_LABELS[b.containerType]}</Body>
          </Pressable>
        ))}
      </Sheet>
    </ScreenBackground>
  );
}

function Timeline({ batches, stats, width, palette }: { batches: Batch[]; stats: BatchStats[]; width: number; palette: string[] }) {
  const { colors, fonts } = useTheme();
  const rowH = 44;
  const top = 8;
  const axisH = 24;
  const padX = 12;
  const maxDay = Math.max(14, ...stats.map((s) => Math.max(s.durationDays ?? 0, ...Object.values(s.milestoneDays).map((d) => d ?? 0))));
  const x = (d: number) => padX + (d / maxDay) * (width - padX * 2);
  const height = top + batches.length * rowH + axisH;
  const step = maxDay > 120 ? 30 : maxDay > 60 ? 14 : 7;
  const ticks = Array.from({ length: Math.floor(maxDay / step) + 1 }, (_, i) => i * step);

  return (
    <Svg width={width} height={height}>
      {ticks.map((t) => (
        <Line key={t} x1={x(t)} x2={x(t)} y1={top} y2={height - axisH} stroke={colors.spore} strokeWidth={1} />
      ))}
      {ticks.map((t) => (
        <SvgText key={`l${t}`} x={x(t)} y={height - 6} fontSize={11} fill={colors.inkMuted} textAnchor="middle" fontFamily={fonts.body}>
          {String(t)}
        </SvgText>
      ))}
      {batches.map((b, i) => {
        const y = top + i * rowH + rowH / 2;
        const s = stats[i];
        const end = s.durationDays ?? maxDay;
        return (
          <G key={b.id}>
            <Line x1={x(0)} x2={x(end)} y1={y} y2={y} stroke={palette[i]} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
            {MARKERS.map(([m, label]) => {
              const d = s.milestoneDays[m];
              if (d === undefined) return null;
              return (
                <G key={m}>
                  <Circle cx={x(d)} cy={y} r={9} fill={palette[i]} />
                  <SvgText x={x(d)} y={y + 4} fontSize={10} fill={colors.background} textAnchor="middle" fontFamily={fonts.bodySemiBold}>
                    {label}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

function YieldBars({ batches, stats, palette, unit }: { batches: Batch[]; stats: BatchStats[]; palette: string[]; unit: 'g' | 'oz' }) {
  const { colors, radius } = useTheme();
  const measure = preferredMeasure(stats.reduce((n, s) => n + s.totalYieldG, 0), stats.reduce((n, s) => n + s.totalCount, 0));
  const val = (s: BatchStats) => (measure === 'weight' ? s.totalYieldG : s.totalCount);
  const max = Math.max(1, ...stats.map(val));
  return (
    <View style={{ gap: 10 }}>
      {batches.map((b, i) => (
        <View key={b.id} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Body style={{ fontSize: 13 }}>{b.name}</Body>
            <Body style={{ fontSize: 13 }}>{formatYield(stats[i].totalYieldG, stats[i].totalCount, unit)}</Body>
          </View>
          <View style={{ height: 14, backgroundColor: colors.background, borderRadius: radius / 2, overflow: 'hidden' }}>
            <View style={{ width: `${(val(stats[i]) / max) * 100}%`, height: '100%', backgroundColor: palette[i] }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function StatsTable({ batches, stats, palette, unit }: { batches: Batch[]; stats: BatchStats[]; palette: string[]; unit: 'g' | 'oz' }) {
  const { colors, fonts } = useTheme();
  const days = (n: number | null) => (n === null ? '—' : `${n}`);
  const rows: [string, (s: BatchStats) => string][] = [
    ['Days to colonize', (s) => days(s.daysToColonize)],
    ['Days to pins', (s) => days(s.daysToFirstPins)],
    ['Days to 1st harvest', (s) => days(s.daysToFirstHarvest)],
    ['Total days', (s) => days(s.durationDays)],
    ['Flushes', (s) => String(s.flushes)],
    ['Total weight', (s) => (s.totalYieldG ? formatYield(s.totalYieldG, 0, unit) : '—')],
    ['Mushrooms', (s) => (s.totalCount ? String(s.totalCount) : '—')],
    ['Bio. efficiency', (s) => (s.biologicalEfficiency === null ? '—' : `${Math.round(s.biologicalEfficiency)}%`)],
  ];
  return (
    <View>
      <View style={{ flexDirection: 'row', paddingBottom: 6 }}>
        <View style={{ flex: 1.4 }} />
        {batches.map((b, i) => (
          <View key={b.id} style={{ flex: 1, alignItems: 'flex-end' }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: palette[i] }} />
          </View>
        ))}
      </View>
      {rows.map(([label, fn]) => (
        <View key={label} style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.spore }}>
          <Body muted style={{ flex: 1.4, fontSize: 13 }}>{label}</Body>
          {stats.map((s, i) => (
            <Body key={i} style={{ flex: 1, textAlign: 'right', fontSize: 13, fontFamily: fonts.bodyMedium }}>
              {fn(s)}
            </Body>
          ))}
        </View>
      ))}
    </View>
  );
}
