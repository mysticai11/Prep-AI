import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getPref, setPref } from '../../db/repository';

const TIMER_CHANNEL_ID = 'kuon-timer';
const TIMER_NOTIF_PREF_KEY = 'active_timer_notif_id';

let channelReady = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureTimerChannel(): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && !channelReady) {
      await Notifications.setNotificationChannelAsync(TIMER_CHANNEL_ID, {
        name: 'Kuon Study Timer',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 120, 250],
        sound: 'default',
      });
      channelReady = true;
    }
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted);
  } catch {
    return false;
  }
}

export async function cancelTimerDoneNotification(): Promise<void> {
  try {
    const prevId = getPref(TIMER_NOTIF_PREF_KEY, '');
    if (prevId) {
      await Notifications.cancelScheduledNotificationAsync(prevId);
      setPref(TIMER_NOTIF_PREF_KEY, '');
    }
  } catch {
    // Non-fatal: timer still works offline without notifications
  }
}

export async function scheduleTimerDoneNotification(
  title: string,
  remainingSec: number,
): Promise<void> {
  try {
    await cancelTimerDoneNotification();
    if (remainingSec <= 1) return;
    const allowed = await ensureTimerChannel();
    if (!allowed) return;
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Kuon timer complete',
        body: title || 'Your study session finished.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.ceil(remainingSec)),
        channelId: Platform.OS === 'android' ? TIMER_CHANNEL_ID : undefined,
      },
    });
    setPref(TIMER_NOTIF_PREF_KEY, id);
  } catch {
    // Non-fatal: graceful fallback if permissions denied or headless environment
  }
}
