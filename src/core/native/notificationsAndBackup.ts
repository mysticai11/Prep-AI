import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  createBackupJson,
  parseAndValidateBackupJson,
} from '../backup/portableBackup';
import { useCoreStore } from '../../stores/useCoreStore';
import { useLogsStore } from '../../stores/useLogsStore';
import { getLogicalStudyDate } from '../time/studyDate';

function ensureNotificationHandler() {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // Ignore on devices/builds where notifications aren't ready yet
  }
}

export async function scheduleDailyStudyReminders(): Promise<{ ok: boolean; message: string }> {
  try {
    ensureNotificationHandler();
    const perms = await Notifications.requestPermissionsAsync();
    if (perms.status !== 'granted') {
      return { ok: false, message: 'Notification permission was denied. Enable it in phone Settings.' };
    }
    await Notifications.cancelAllScheduledNotificationsAsync();

    // 08:00 AM daily quick memory check
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Quick memory check',
        body: 'Start with a 2-minute recall check before new topics.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 0,
      },
    });

    // 08:00 PM daily unfinished checklist check
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Evening wrap-up',
        body: 'Check off finished tasks and save any mistakes from today.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 20,
        minute: 0,
      },
    });

    // Saturday 10:00 AM Mistake Practice
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Saturday Mistake Practice',
        body: 'Solve your saved mistakes without looking. Twice clears an item.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 7, // Expo: 1=Sun, 7=Sat
        hour: 10,
        minute: 0,
      },
    });

    // Sunday 09:00 AM Full Mock
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Sunday Full Mock',
        body: 'Keep printed 80-bubble OMR ready. Aim for 12 or fewer wrong answers.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 1, // Sunday
        hour: 9,
        minute: 0,
      },
    });

    return { ok: true, message: 'Scheduled 4 daily & weekend reminders.' };
  } catch {
    return { ok: false, message: 'Could not schedule reminders on this device.' };
  }
}

export async function exportPortableBackupFile(): Promise<{ ok: boolean; message: string }> {
  try {
    const core = useCoreStore.getState();
    const logs = useLogsStore.getState();
    const json = createBackupJson({
      core: {
        activeProfileId: core.activeProfileId,
        theme: core.theme,
        profiles: core.profiles,
        sections: core.sections,
        canonicalTopics: core.canonicalTopics,
        bindings: core.bindings,
        daySlots: core.daySlots,
        tasks: core.tasks,
        revisions: core.revisions,
      },
      logs: {
        sessions: logs.sessions,
        mocks: logs.mocks,
        typingRuns: logs.typingRuns,
        mistakes: logs.mistakes,
        vocabCards: logs.vocabCards,
        dailyVocab: logs.dailyVocab,
      },
    });

    const today = getLogicalStudyDate();
    const file = new FileSystem.File(FileSystem.Paths.cache, `examos-backup-${today}.json`);
    file.write(json);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Save ExamOS backup file',
      });
    }
    return { ok: true, message: `Backup ready: examos-backup-${today}.json` };
  } catch {
    return { ok: false, message: 'Could not create backup file. Try again.' };
  }
}

export async function importPortableBackupFile(): Promise<{ ok: boolean; message: string }> {
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]?.uri) {
      return { ok: false, message: 'Restore cancelled.' };
    }
    const file = new FileSystem.File(picked.assets[0].uri);
    const raw = await file.text();
    const result = parseAndValidateBackupJson(raw);
    if (!result.ok) {
      return { ok: false, message: result.errorMessage };
    }
    useCoreStore.getState().replaceFromBackup(result.data.core);
    useLogsStore.getState().replaceFromBackup(result.data.logs);
    return { ok: true, message: 'Backup restored cleanly.' };
  } catch {
    return { ok: false, message: 'Could not read that file. Your existing data was not changed.' };
  }
}

export async function pickCompressedMistakePhoto(): Promise<{
  imageUri?: string;
  inlineWebpBase64?: string;
} | null> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
    });
    if (res.canceled || !res.assets?.[0]?.uri) return null;

    const manipulated = await ImageManipulator.manipulateAsync(
      res.assets[0].uri,
      [{ resize: { width: 900 } }],
      { compress: 0.65, format: ImageManipulator.SaveFormat.WEBP, base64: true },
    );
    return {
      imageUri: manipulated.uri,
      inlineWebpBase64: manipulated.base64 ?? undefined,
    };
  } catch {
    return null;
  }
}
