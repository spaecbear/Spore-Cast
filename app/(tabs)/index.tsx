import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { ScreenBackground } from '../../src/components/Paper';
import { TaskRow } from '../../src/components/TaskRow';
import { Body, Button, Card, EmptyState, Heading } from '../../src/components/ui';
import { formatShort, todayStr } from '../../src/lib/dates';
import { batchDay, currentPhase } from '../../src/lib/schedule';
import { batchSchedule, isOpen, todayGroups } from '../../src/store/actions';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

export default function TodayScreen() {
  const { state } = useStore();
  const { colors } = useTheme();
  const today = todayStr();
  const groups = todayGroups(state, today);
  const openCount = groups.reduce((n, g) => n + g.tasks.filter(isOpen).length, 0);
  const hasActive = state.batches.some((b) => b.status === 'active');

  if (groups.length === 0) {
    return (
      <ScreenBackground>
        {hasActive ? (
          <EmptyState title="Nothing due today" message="Your batches are resting. Check back tomorrow." />
        ) : (
          <EmptyState
            title="No batches yet"
            message="Start a batch and its care schedule will show up here."
            action={<Button title="Start a batch" onPress={() => router.push('/batch/new')} />}
          />
        )}
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        <Body muted>
          {formatShort(today)} · {openCount === 0 ? 'All done' : `${openCount} task${openCount === 1 ? '' : 's'} left`}
        </Body>
        {groups.map(({ batch, tasks }) => {
          const phase = currentPhase(batchSchedule(state, batch, today).phases, today);
          return (
            <Card key={batch.id}>
              <Pressable
                onPress={() => router.push(`/batch/${batch.id}`)}
                style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}
              >
                <View style={{ flex: 1 }}>
                  <Heading style={{ fontSize: 18 }}>{batch.name}</Heading>
                  <Body muted style={{ fontSize: 13 }}>
                    Day {batchDay(batch.startDate, today)}
                    {phase ? `, ${phase.name}` : ''}
                  </Body>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
              </Pressable>
              <View style={{ height: 1, backgroundColor: colors.spore, marginVertical: 4 }} />
              {tasks.map((t) => (
                <TaskRow key={t.id} task={t} today={today} missed={t.missed} />
              ))}
            </Card>
          );
        })}
      </ScrollView>
    </ScreenBackground>
  );
}
