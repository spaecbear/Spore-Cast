import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ScreenBackground } from '../../src/components/Paper';
import { Body, Card, Heading } from '../../src/components/ui';
import { listSpecies } from '../../src/db/species';
import type { Species } from '../../src/lib/types';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [species, setSpecies] = useState<Species[]>([]);
  useFocusEffect(
    useCallback(() => {
      listSpecies(db).then(setSpecies);
    }, [db]),
  );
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
