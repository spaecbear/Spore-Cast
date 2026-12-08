// Side-effecting half of the notifications module: permissions, Android channel,
// and replacing all scheduled notifications with the current plan.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { todayStr } from '../lib/dates';
import type { AppState } from '../store/state';
import { buildNotificationPlan } from './plan';

const CHANNEL_ID = 'grow-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let setupDone = false;
async function setup() {
  if (setupDone) return;
  setupDone = true;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Grow reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Ask once; returns whether notifications may be shown. */
export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let running: Promise<void> = Promise.resolve();

/**
 * Cancel everything and schedule the current plan. Calls are serialized so a burst
 * of state changes can't interleave cancel/schedule.
 */
export function rescheduleAll(state: AppState): Promise<void> {
  running = running.then(() => doReschedule(state)).catch(() => {});
  return running;
}

async function doReschedule(state: AppState) {
  if (Platform.OS === 'web') return;
  const hasActive = state.batches.some((b) => b.status === 'active');
  if (hasActive && !(await ensurePermission())) return;
  await setup();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const plan = buildNotificationPlan(state, new Date(), todayStr());
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: { kind: n.kind, url: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL_ID },
    });
  }
}
