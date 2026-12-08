import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { getPermissionState, sendTestNotification, type PermissionState } from '../notifications/scheduler';
import { useTheme } from '../theme';
import { notify } from './confirm';
import { Body, Button } from './ui';

const LABEL: Record<PermissionState, string> = {
  granted: 'Allowed',
  undetermined: 'Not asked yet',
  denied: 'Off in phone settings',
  unsupported: 'Not available in the web app',
};

/** Permission status, a test button, and a shortcut to system settings when blocked. */
export function NotificationStatus() {
  const { colors, fonts } = useTheme();
  const [state, setState] = useState<PermissionState | null>(null);

  useFocusEffect(
    useCallback(() => {
      getPermissionState().then(setState);
    }, []),
  );

  if (!state) return null;

  if (state === 'unsupported') {
    return (
      <Body muted style={{ fontSize: 12 }}>
        You're using the web version, which can't schedule notifications. These settings take effect once
        Spore-Cast is installed as a phone app. Until then, open Today to see what's due.
      </Body>
    );
  }

  const test = async () => {
    const result = await sendTestNotification(5);
    setState(result);
    if (result === 'granted') notify('Test on its way', 'Lock your phone or switch apps. It arrives in about 5 seconds.');
    else if (result === 'denied') notify('Notifications are off', 'Turn them on for Spore-Cast in your phone settings.');
  };

  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Body>Permission</Body>
        <Body style={{ fontFamily: fonts.bodySemiBold, color: state === 'granted' ? colors.moss : state === 'denied' ? colors.warning : colors.inkMuted }}>
          {LABEL[state]}
        </Body>
      </View>
      {state === 'denied' ? (
        <Button title="Open phone settings" variant="ghost" onPress={() => Linking.openSettings()} />
      ) : (
        <Button title="Send test notification" variant="ghost" onPress={test} />
      )}
    </View>
  );
}
