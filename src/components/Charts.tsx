// Small SVG charts for batch history: cumulative growth and per-flush yield.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { FlushTotal, YieldPoint } from '../lib/insights';
import type { BatchStats } from '../lib/stats';
import type { MilestoneType } from '../lib/types';
import { formatMeasure, gToOz, type YieldMeasure } from '../lib/units';
import { useTheme } from '../theme';
import { Body } from './ui';

const MARKS: [MilestoneType, string][] = [
  ['fully_colonized', 'C'],
  ['first_pins', 'P'],
  ['batch_ended', '×'],
];

const shortValue = (v: number, measure: YieldMeasure, unit: 'g' | 'oz') =>
  measure === 'count' || unit === 'g' ? `${Math.round(v)}` : `${Math.round(gToOz(v) * 10) / 10}`;

function useWidth() {
  const [width, setWidth] = useState(0);
  return { width, onLayout: (e: { nativeEvent: { layout: { width: number } } }) => setWidth(e.nativeEvent.layout.width) };
}

/** Cumulative yield by day since start, with flush dots and milestone markers. */
export function GrowthChart({ points, stats, unit, measure }: { points: YieldPoint[]; stats: BatchStats; unit: 'g' | 'oz'; measure: YieldMeasure }) {
  const cum = (p: YieldPoint) => (measure === 'weight' ? p.cumulativeG : p.cumulativeCount);
  const { colors, fonts } = useTheme();
  const { width, onLayout } = useWidth();
  const height = 190;
  const left = 36;
  const right = 12;
  const top = 14;
  const bottom = 40;
  const lastDay = Math.max(14, stats.durationDays ?? 0, ...points.map((p) => p.day));
  const maxG = Math.max(1, ...points.map(cum));
  const x = (d: number) => left + (d / lastDay) * (width - left - right);
  const y = (g: number) => top + (1 - g / maxG) * (height - top - bottom);
  const base = height - bottom;

  // Step line: flat until each harvest, then up.
  let d = `M ${x(0)} ${y(0)}`;
  let prev = 0;
  for (const p of points) {
    d += ` L ${x(p.day)} ${y(prev)} L ${x(p.day)} ${y(cum(p))}`;
    prev = cum(p);
  }
  const endDay = stats.durationDays ?? (points.length ? points[points.length - 1].day : 0);
  d += ` L ${x(endDay)} ${y(prev)}`;
  const area = `${d} L ${x(endDay)} ${base} L ${x(0)} ${base} Z`;

  const step = lastDay > 120 ? 30 : lastDay > 60 ? 14 : 7;
  const ticks = Array.from({ length: Math.floor(lastDay / step) + 1 }, (_, i) => i * step);
  const gTicks = [0, maxG / 2, maxG];
  const label = (s: string, px: number, py: number, anchor: 'start' | 'middle' | 'end' = 'middle', color = colors.inkMuted) => (
    <SvgText x={px} y={py} fontSize={10} fill={color} textAnchor={anchor} fontFamily={fonts.body}>
      {s}
    </SvgText>
  );

  return (
    <View onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {gTicks.map((g) => (
            <G key={g}>
              <Line x1={left} x2={width - right} y1={y(g)} y2={y(g)} stroke={colors.spore} strokeWidth={1} strokeDasharray={g ? '3 4' : undefined} />
              {label(shortValue(g, measure, unit), left - 6, y(g) + 3, 'end')}
            </G>
          ))}
          {ticks.map((t) => (
            <G key={t}>{label(String(t), x(t), base + 14)}</G>
          ))}
          <Path d={area} fill={colors.accent} opacity={0.15} />
          <Path d={d} stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
          {points.map((p, i) => (
            <Circle key={i} cx={x(p.day)} cy={y(cum(p))} r={4} fill={colors.accent} />
          ))}
          {MARKS.map(([m, l]) => {
            const day = stats.milestoneDays[m];
            if (day === undefined) return null;
            return (
              <G key={m}>
                <Circle cx={x(day)} cy={base + 28} r={7} fill={colors.moss} />
                <SvgText x={x(day)} y={base + 31.5} fontSize={9} fill={colors.background} textAnchor="middle" fontFamily={fonts.bodySemiBold}>
                  {l}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      )}
      <Body muted style={{ fontSize: 12 }}>
        Total {measure === 'weight' ? `yield (${unit})` : 'mushrooms'} by day since start · C colonized · P pins · × ended
      </Body>
      {!points.length && <Body muted style={{ fontSize: 13, marginTop: 4 }}>No harvests recorded.</Body>}
      {points.length > 0 && <Body style={{ fontSize: 13, marginTop: 4 }}>{formatMeasure(maxG, measure, unit)} total</Body>}
    </View>
  );
}

/** One vertical bar per flush, labelled with weight and share of the first flush. */
export function FlushBars({ flushes, unit, measure }: { flushes: FlushTotal[]; unit: 'g' | 'oz'; measure: YieldMeasure }) {
  const val = (f: FlushTotal) => (measure === 'weight' ? f.weightG : f.count);
  const { colors, fonts } = useTheme();
  const { width, onLayout } = useWidth();
  const height = 150;
  const top = 18;
  const bottom = 22;
  const max = Math.max(1, ...flushes.map(val));
  const first = flushes[0] ? val(flushes[0]) : 0;
  const slot = flushes.length ? width / flushes.length : 0;
  const barW = Math.min(56, slot * 0.6);
  return (
    <View onLayout={onLayout}>
      {width > 0 && flushes.length > 0 && (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={height - bottom} y2={height - bottom} stroke={colors.spore} />
          {flushes.map((f, i) => {
            const h = (val(f) / max) * (height - top - bottom);
            const cx = slot * i + slot / 2;
            const pct = i > 0 && first ? ` · ${Math.round((val(f) / first) * 100)}%` : '';
            return (
              <G key={f.flush}>
                <Rect x={cx - barW / 2} y={height - bottom - h} width={barW} height={h} rx={4} fill={i === 0 ? colors.accent : colors.moss} />
                <SvgText x={cx} y={height - bottom - h - 5} fontSize={11} fill={colors.ink} textAnchor="middle" fontFamily={fonts.bodySemiBold}>
                  {val(f) ? (measure === 'weight' ? formatMeasure(val(f), measure, unit) : String(val(f))) + pct : 'not recorded'}
                </SvgText>
                <SvgText x={cx} y={height - 6} fontSize={11} fill={colors.inkMuted} textAnchor="middle" fontFamily={fonts.body}>
                  {`Flush ${f.flush}`}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      )}
      {flushes.length > 1 && <Body muted style={{ fontSize: 12 }}>% = compared with flush 1</Body>}
    </View>
  );
}
