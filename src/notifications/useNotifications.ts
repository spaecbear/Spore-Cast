import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useStore } from '../store/StoreProvider';
import { rescheduleAll } from './scheduler';

const DEBOUNCE_MS = 1000;

/**
 * Mount once inside the store. Reschedules whenever tasks, batches or settings change
 * (and on launch/resume via the store's daily sync), and opens Today on tap.
 */
export function useNotifications() {
  const { state } = useStore();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => rescheduleAll(state), DEBOUNCE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [state.tasks, state.batches, state.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping any reminder opens Today, including when it cold-starts the app.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (r) {
        router.navigate('/');
        Notifications.clearLastNotificationResponseAsync?.();
      }
    });
    const sub = Notifications.addNotificationResponseReceivedListener(() => router.navigate('/'));
    return () => sub.remove();
  }, []);
}
