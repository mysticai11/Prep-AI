import { createAudioPlayer } from 'expo-audio';
import { showKuonAlert } from '../../stores/useDialogStore';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

export type SfxKind = 'ink_snap' | 'ignition_click' | 'paper_flick' | 'focus_chime' | 'day_cleared';

const SFX_ASSETS: Record<SfxKind, number> = {
  ink_snap: require('../../../assets/sfx/ink_snap.wav'),
  ignition_click: require('../../../assets/sfx/ignition_click.wav'),
  paper_flick: require('../../../assets/sfx/paper_flick.wav'),
  focus_chime: require('../../../assets/sfx/focus_chime.wav'),
  day_cleared: require('../../../assets/sfx/day_cleared.wav'),
};

type CachedPlayer = ReturnType<typeof createAudioPlayer>;
const playerCache: Partial<Record<SfxKind, CachedPlayer>> = {};

function getOrCreatePlayer(kind: SfxKind): CachedPlayer | null {
  try {
    if (!playerCache[kind]) {
      playerCache[kind] = createAudioPlayer(SFX_ASSETS[kind]);
    }
    return playerCache[kind] ?? null;
  } catch {
    return null;
  }
}

export function prewarmOfflineSfx(): void {
  const kinds: SfxKind[] = ['ink_snap', 'ignition_click', 'paper_flick', 'focus_chime', 'day_cleared'];
  for (const k of kinds) getOrCreatePlayer(k);
}

export function playOfflineSfx(kind: SfxKind, enabled: boolean): void {
  if (!enabled) return;
  try {
    const player = getOrCreatePlayer(kind);
    if (!player) return;
    Promise.resolve(player.seekTo?.(0))
      .catch(() => undefined)
      .finally(() => {
        try {
          player.play();
        } catch {
          // non-fatal
        }
      });
  } catch {
    // non-fatal audio fallback
  }
}

export function previewSfxBurst(): void {
  playOfflineSfx('day_cleared', true);
}

/**
 * Picks a local PDF and copies it into persistent `${documentDirectory}pdfs/`
 * so the link survives Android device reboots and SAF permission expiry.
 */
export async function pickAndPersistPdf(): Promise<{ uri: string; name: string } | null> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) return null;
    const asset = res.assets[0];
    const pdfDir = `${FileSystem.documentDirectory}pdfs/`;
    await FileSystem.makeDirectoryAsync(pdfDir, { intermediates: true });
    const safeName = (asset.name || `study_${Date.now()}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const dest = `${pdfDir}${Date.now()}_${safeName}`;
    await FileSystem.copyAsync({ from: asset.uri, to: dest });
    return { uri: dest, name: asset.name || safeName };
  } catch {
    return null;
  }
}

/**
 * Picks a typing test result screenshot (e.g. Monkeytype / TypingClub) and copies it
 * into persistent `${documentDirectory}typing-screenshots/` so cache cleanup never deletes it.
 */
export async function pickAndPersistTypingScreenshot(): Promise<{ uri: string; name: string } | null> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets[0]) return null;
    const asset = res.assets[0];
    const dir = `${FileSystem.documentDirectory}typing-screenshots/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const rawExt = (asset.fileName || asset.uri).split('.').pop()?.split('?')[0]?.toLowerCase() ?? 'jpg';
    const ext = /^(jpg|jpeg|png|webp)$/.test(rawExt) ? rawExt : 'jpg';
    const name = `typing_${Date.now()}.${ext}`;
    const dest = `${dir}${name}`;
    await FileSystem.copyAsync({ from: asset.uri, to: dest });
    return { uri: dest, name };
  } catch {
    return null;
  }
}

/**
 * Picks a mistake photo inside Focus Mode and copies it into persistent
 * `${documentDirectory}mistake-photos/` so Android cache cleanup cannot delete it.
 */
export async function pickAndPersistMistakePhoto(): Promise<{ uri: string; name: string } | null> {
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (res.canceled || !res.assets[0]) return null;
    const asset = res.assets[0];
    const dir = `${FileSystem.documentDirectory}mistake-photos/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const rawExt = (asset.fileName || asset.uri).split('.').pop()?.split('?')[0]?.toLowerCase() ?? 'jpg';
    const ext = /^(jpg|jpeg|png|webp)$/.test(rawExt) ? rawExt : 'jpg';
    const name = `mistake_${Date.now()}.${ext}`;
    const dest = `${dir}${name}`;
    await FileSystem.copyAsync({ from: asset.uri, to: dest });
    return { uri: dest, name };
  } catch {
    return null;
  }
}

/**
 * Opens a persisted local PDF on Android via content URI + shows a "Jump to p.XX"
 * prompt because external Android PDF viewers often ignore `#page=` URI fragments.
 */
export async function openPersistedPdf(uri: string, page?: number | null): Promise<void> {
  const openViewer = async () => {
    try {
      if (Platform.OS === 'android') {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: page ? `Open PDF (Jump to p.${page})` : 'Open study PDF',
          });
          return;
        }
      }
      await Linking.openURL(uri);
    } catch {
      showKuonAlert('Could not open PDF', 'Make sure a PDF viewer app is installed on this device.');
    }
  };

  if (page && page > 0) {
    showKuonAlert(
      `Jump to p.${page}`,
      `Android PDF viewers may open at page 1. Jump directly to page ${page} once it opens.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `Open PDF (p.${page})`, onPress: () => void openViewer() },
      ],
    );
  } else {
    await openViewer();
  }
}

export async function shareBackupJsonFile(
  json: string,
  dateIso: string,
): Promise<{ ok: boolean; message: string }> {
  try {
    const dir = `${FileSystem.documentDirectory}backups/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const fileUri = `${dir}kuon-backup-${dateIso}.json`;
    await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      return { ok: false, message: 'Sharing is not available on this device.' };
    }
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Share Kuon Backup (.json)',
    });
    return { ok: true, message: `Shared kuon-backup-${dateIso}.json.` };
  } catch {
    return { ok: false, message: 'Could not export backup file.' };
  }
}
