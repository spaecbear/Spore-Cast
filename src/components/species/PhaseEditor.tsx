import { View } from 'react-native';
import { MILESTONE_LABELS } from '../../lib/labels';
import type { MilestoneType, PhaseDef, PhaseKind, TaskDef } from '../../lib/types';
import { blankTask } from '../../store/species';
import { useTheme } from '../../theme';
import { ChipRow } from '../Chips';
import { FieldLabel, Input } from '../Sheet';
import { Body, Button, Card } from '../ui';
import { IntInput, move, RowActions, Toggle } from './fields';

const KIND_OPTIONS: { value: PhaseKind; label: string }[] = [
  { value: 'colonization', label: 'Colonization' },
  { value: 'initiation', label: 'Initiation' },
  { value: 'fruiting', label: 'Fruiting' },
  { value: 'rest', label: 'Rest' },
  { value: 'custom', label: 'Other' },
];

const END_OPTIONS = [
  { value: 'fixed', label: 'Fixed days' },
  ...(['fully_colonized', 'first_pins', 'first_harvest'] as MilestoneType[]).map((m) => ({ value: m, label: MILESTONE_LABELS[m] })),
];

export function PhaseEditor({
  phase,
  index,
  count,
  onChange,
  onMove,
  onDelete,
}: {
  phase: PhaseDef;
  index: number;
  count: number;
  onChange: (p: PhaseDef) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
}) {
  const { colors } = useTheme();
  const set = (patch: Partial<PhaseDef>) => onChange({ ...phase, ...patch });
  const setTasks = (tasks: TaskDef[]) => set({ tasks });
  const endValue = phase.endsOn.type === 'fixed' ? 'fixed' : phase.endsOn.milestone;

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Body muted style={{ fontSize: 12 }}>PHASE {index + 1}</Body>
        <RowActions onUp={index > 0 ? () => onMove(-1) : undefined} onDown={index < count - 1 ? () => onMove(1) : undefined} onDelete={onDelete} />
      </View>
      <Input value={phase.name} onChangeText={(name) => set({ name })} placeholder="Phase name" />
      <FieldLabel>Type</FieldLabel>
      <ChipRow value={phase.kind} onChange={(kind) => set({ kind })} options={KIND_OPTIONS} />
      {phase.kind === 'fruiting' && <Body muted style={{ fontSize: 12 }}>Fruiting and rest phases repeat once per flush.</Body>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Body style={{ fontSize: 14 }}>Lasts</Body>
        <IntInput value={phase.minDays} min={1} onChange={(minDays) => set({ minDays })} />
        <Body style={{ fontSize: 14 }}>to</Body>
        <IntInput value={phase.maxDays} min={1} onChange={(maxDays) => set({ maxDays })} />
        <Body style={{ fontSize: 14 }}>days</Body>
      </View>
      <Toggle
        label="Scale length with container size"
        value={!!phase.scalesWithVolume}
        onChange={(scalesWithVolume) => set({ scalesWithVolume })}
      />
      <FieldLabel>Ends when</FieldLabel>
      <ChipRow
        value={endValue}
        onChange={(v) => set({ endsOn: v === 'fixed' ? { type: 'fixed' } : { type: 'milestone', milestone: v as MilestoneType } })}
        options={END_OPTIONS}
      />

      <View style={{ height: 1, backgroundColor: colors.spore, marginVertical: 4 }} />
      <FieldLabel>{`Tasks (${phase.tasks.length})`}</FieldLabel>
      {phase.tasks.map((t, i) => (
        <TaskEditor
          key={t.id}
          task={t}
          onChange={(nt) => setTasks(phase.tasks.map((x, j) => (j === i ? nt : x)))}
          onMove={(by) => setTasks(move(phase.tasks, i, by))}
          onDelete={() => setTasks(phase.tasks.filter((_, j) => j !== i))}
          first={i === 0}
          last={i === phase.tasks.length - 1}
        />
      ))}
      <Button title="+ Add task" variant="ghost" onPress={() => setTasks([...phase.tasks, blankTask()])} />
    </Card>
  );
}

function TaskEditor({
  task,
  onChange,
  onMove,
  onDelete,
  first,
  last,
}: {
  task: TaskDef;
  onChange: (t: TaskDef) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
  first: boolean;
  last: boolean;
}) {
  const { colors, radius } = useTheme();
  const set = (patch: Partial<TaskDef>) => onChange({ ...task, ...patch });
  const offset = task.dayOffset ?? 0;

  return (
    <View style={{ gap: 8, padding: 10, borderRadius: radius, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <RowActions onUp={first ? undefined : () => onMove(-1)} onDown={last ? undefined : () => onMove(1)} onDelete={onDelete} />
      </View>
      <Input value={task.title} onChangeText={(title) => set({ title })} placeholder="Task title" />
      <ChipRow
        value={task.type}
        onChange={(type) => set(type === 'once' ? { type, dayOffset: task.dayOffset ?? 0 } : { type, everyNDays: task.everyNDays ?? 1, timesPerDay: task.timesPerDay ?? 1 })}
        options={[{ value: 'recurring', label: 'Recurring' }, { value: 'once', label: 'One-time' }]}
      />
      {task.type === 'recurring' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Body style={{ fontSize: 14 }}>Every</Body>
          <IntInput value={task.everyNDays ?? 1} min={1} width={52} onChange={(everyNDays) => set({ everyNDays })} />
          <Body style={{ fontSize: 14 }}>day(s),</Body>
          <IntInput value={task.timesPerDay ?? 1} min={1} width={52} onChange={(timesPerDay) => set({ timesPerDay })} />
          <Body style={{ fontSize: 14 }}>x/day</Body>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ChipRow
              value={offset < 0 ? 'end' : 'start'}
              onChange={(v) => set({ dayOffset: v === 'end' ? -1 : 0 })}
              options={[{ value: 'start', label: 'From start' }, { value: 'end', label: 'From end' }]}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Body style={{ fontSize: 14 }}>{offset < 0 ? 'Day from end (1 = last day)' : 'Day of phase (1 = first day)'}</Body>
            <IntInput
              value={offset < 0 ? -offset : offset + 1}
              min={1}
              width={52}
              onChange={(n) => set({ dayOffset: offset < 0 ? -n : n - 1 })}
            />
          </View>
        </View>
      )}
      <Toggle
        label={task.type === 'recurring' ? 'Mist/water: scale with container' : 'Mist/water task'}
        value={task.scaling === 'misting'}
        onChange={(v) => set({ scaling: v ? 'misting' : 'none' })}
      />
      <Toggle label="Time-sensitive reminder" value={!!task.remind} onChange={(remind) => set({ remind })} />
    </View>
  );
}
