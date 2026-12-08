import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView } from 'react-native';
import { BatchCard } from '../../src/components/BatchCard';
import { ScreenBackground } from '../../src/components/Paper';
import { Button, EmptyState } from '../../src/components/ui';
import { useStore } from '../../src/store/StoreProvider';
import { useTheme } from '../../src/theme';

export default function BatchesScreen() {
  const { state } = useStore();
  const { colors, shadow } = useTheme();
  const active = state.batches.filter((b) => b.status === 'active');
  const goNew = () => router.push('/batch/new');

  return (
    <ScreenBackground>
      {active.length === 0 ? (
        <EmptyState
          title="No active batches"
          message="Start one with a species, a container and a date. It takes about 30 seconds."
          action={<Button title="Start a batch" onPress={goNew} />}
        />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}>
          {active.map((b) => (
            <BatchCard key={b.id} batch={b} />
          ))}
        </ScrollView>
      )}
      {active.length > 0 && (
        <Pressable
          accessibilityLabel="New batch"
          onPress={goNew}
          style={[
            { position: 'absolute', right: 20, bottom: 20, width: 58, height: 58, borderRadius: 29, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
            shadow,
          ]}
        >
          <Ionicons name="add" size={30} color={colors.onAccent} />
        </Pressable>
      )}
    </ScreenBackground>
  );
}
