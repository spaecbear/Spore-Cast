import { ScreenBackground } from '../../src/components/Paper';
import { EmptyState } from '../../src/components/ui';

export default function TodayScreen() {
  return (
    <ScreenBackground>
      <EmptyState title="Nothing due today" message="Start a batch and its care schedule will show up here." />
    </ScreenBackground>
  );
}
