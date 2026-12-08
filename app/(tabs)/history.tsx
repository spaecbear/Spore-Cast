import { ScreenBackground } from '../../src/components/Paper';
import { EmptyState } from '../../src/components/ui';

export default function HistoryScreen() {
  return (
    <ScreenBackground>
      <EmptyState title="No finished grows yet" message="Ended batches land here so you can compare them." />
    </ScreenBackground>
  );
}
