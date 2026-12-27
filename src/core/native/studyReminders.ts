import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const REMINDER_CHANNEL_ID = 'kuon_study_reminders';
const MORNING_ID = 'kuon_morning_plan_reminder';
const EVENING_ID = 'kuon_evening_notes_reminder';

async function ensureReminderPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Study reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export async function cancelStudyReminders(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(MORNING_ID);
  } catch {
    // Already cancelled
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(EVENING_ID);
  } catch {
    // Already cancelled
  }
}

export async function enableStudyReminders(): Promise<{ ok: boolean; message: string }> {
  try {
    const granted = await ensureReminderPermissions();
    if (!granted) {
      return {
        ok: false,
        message: 'Notification permission is off. Enable notifications for Kuon in Android Settings.',
      };
    }
    await cancelStudyReminders();

    await Notifications.scheduleNotificationAsync({
      identifier: MORNING_ID,
      content: {
        title: 'Kuon',
        body: 'Check today’s study plan.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 30,
        channelId: Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
      },
    });

    await Notifications.scheduleNotificationAsync({
      identifier: EVENING_ID,
      content: {
        title: 'Kuon',
        body: 'Write your quick daily study note.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 21,
        minute: 0,
        channelId: Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
      },
    });

    return { ok: true, message: 'Daily reminders set (8:30 AM and 9:00 PM).' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `Could not schedule reminders: ${msg}` };
  }
}
