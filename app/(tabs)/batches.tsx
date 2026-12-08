import { ScreenBackground } from '../../src/components/Paper';
import { EmptyState } from '../../src/components/ui';

export default function BatchesScreen() {
  return (
    <ScreenBackground>
      <EmptyState title="No active batches" message="New batch flow arrives in milestone 2." />
    </ScreenBackground>
  );
}
