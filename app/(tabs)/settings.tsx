import { ScrollView, View } from 'react-native';
import { ScreenBackground } from '../../src/components/Paper';
import { Body, Card, Heading } from '../../src/components/ui';
import { useStore } from '../../src/store/StoreProvider';

export default function SettingsScreen() {
  const { species } = useStore().state;
  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Heading style={{ fontSize: 20 }}>Species</Heading>
        {species.map((s) => (
          <Card key={s.id}>
            <Body style={{ fontSize: 16 }}>{s.name}</Body>
            <Body muted>
              {s.category} · {s.phases.length} phases · {s.maxFlushes ?? 'seasonal'} flushes
            </Body>
          </Card>
        ))}
        <View style={{ height: 24 }} />
      </ScrollView>
    </ScreenBackground>
  );
}
