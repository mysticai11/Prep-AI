// Silent offline-first HTTP client for Kuon Live Sync (0 new npm deps).
import { getPref, setPref } from '../../db/repository';
import {
  isNewerSemver,
  parsePrivateNotesPackJson,
  parsePublicLivePackJson,
  type KuonPrivateNotesPack,
  type KuonPublicLivePack,
  type LivePersonalNote,
} from './liveSyncEngine';

export const APP_VERSION = '1.1.0';
export const DEFAULT_PUBLIC_LIVE_PACK_URL =
  'https://raw.githubusercontent.com/mysticai11/Prep-AI/main/live/kuon-live-pack.json';

export const LIVE_SYNC_PREF_KEYS = {
  packJson: 'live_sync_pack_json',
  notesJson: 'live_sync_notes_json',
  publicUrl: 'live_sync_public_url',
  privateNotesUrl: 'live_sync_private_notes_url',
  lastAt: 'live_sync_last_at',
  seenNoteIdsJson: 'live_sync_seen_note_ids_json',
} as const;

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

async function fetchTextWithTimeout(url: string, timeoutMs = 4500): Promise<string | null> {
  const clean = url.trim();
  if (!clean.startsWith('https://')) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(clean, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getCachedLivePack(): KuonPublicLivePack | null {
  const raw = getPref(LIVE_SYNC_PREF_KEYS.packJson, '');
  if (!raw) return null;
  const parsed = parsePublicLivePackJson(raw);
  return parsed.ok ? parsed.data : null;
}

export function getCachedPrivateNotes(): LivePersonalNote[] {
  const raw = getPref(LIVE_SYNC_PREF_KEYS.notesJson, '');
  if (!raw) return [];
  const parsed = parsePrivateNotesPackJson(raw);
  return parsed.ok ? parsed.data.notes : [];
}

export function getSeenLiveNoteIds(): Set<string> {
  try {
    const raw = getPref(LIVE_SYNC_PREF_KEYS.seenNoteIdsJson, '[]');
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return new Set(arr.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    // ignore corrupt pref
  }
  return new Set();
}

export function markLiveNoteIdsSeen(ids: readonly string[]): void {
  if (ids.length === 0) return;
  const seen = getSeenLiveNoteIds();
  let changed = false;
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      changed = true;
    }
  }
  if (changed) {
    setPref(LIVE_SYNC_PREF_KEYS.seenNoteIdsJson, JSON.stringify([...seen]));
  }
}

export function getPrivateNotesFeedUrl(): string {
  return getPref(LIVE_SYNC_PREF_KEYS.privateNotesUrl, '');
}

export function setPrivateNotesFeedUrl(url: string): void {
  setPref(LIVE_SYNC_PREF_KEYS.privateNotesUrl, url.trim());
}

export function getLastLiveSyncAt(): number {
  const n = Number(getPref(LIVE_SYNC_PREF_KEYS.lastAt, '0'));
  return Number.isFinite(n) ? n : 0;
}

export function hasPendingApkUpdate(pack: KuonPublicLivePack | null = getCachedLivePack()): boolean {
  if (!pack?.latestRelease?.version) return false;
  return isNewerSemver(pack.latestRelease.version, APP_VERSION);
}

export function importPrivateNotesJsonOffline(
  raw: string,
): { ok: true; count: number } | { ok: false; error: string } {
  const parsed = parsePrivateNotesPackJson(raw);
  if (!parsed.ok) return parsed;
  setPref(LIVE_SYNC_PREF_KEYS.notesJson, JSON.stringify(parsed.data));
  return { ok: true, count: parsed.data.notes.length };
}

export interface LiveSyncResult {
  checked: boolean;
  packUpdated: boolean;
  notesUpdated: boolean;
  pack: KuonPublicLivePack | null;
  privateNotes: KuonPrivateNotesPack | null;
}

export async function runLiveSync(options?: {
  force?: boolean;
  onPack?: (pack: KuonPublicLivePack) => void;
}): Promise<LiveSyncResult> {
  const now = Date.now();
  const lastAt = getLastLiveSyncAt();
  if (!options?.force && now - lastAt < SIX_HOURS_MS) {
    return {
      checked: false,
      packUpdated: false,
      notesUpdated: false,
      pack: getCachedLivePack(),
      privateNotes: null,
    };
  }

  let packUpdated = false;
  let notesUpdated = false;
  let pack = getCachedLivePack();
  let privateNotes: KuonPrivateNotesPack | null = null;

  const publicUrl =
    getPref(LIVE_SYNC_PREF_KEYS.publicUrl, '') || DEFAULT_PUBLIC_LIVE_PACK_URL;
  const publicRaw = await fetchTextWithTimeout(publicUrl, 4500);
  if (publicRaw) {
    const parsed = parsePublicLivePackJson(publicRaw);
    if (parsed.ok) {
      setPref(LIVE_SYNC_PREF_KEYS.packJson, JSON.stringify(parsed.data));
      pack = parsed.data;
      packUpdated = true;
      options?.onPack?.(parsed.data);
    }
  }

  const privateUrl = getPrivateNotesFeedUrl();
  if (privateUrl) {
    const notesRaw = await fetchTextWithTimeout(privateUrl, 4500);
    if (notesRaw) {
      const parsed = parsePrivateNotesPackJson(notesRaw);
      if (parsed.ok) {
        setPref(LIVE_SYNC_PREF_KEYS.notesJson, JSON.stringify(parsed.data));
        privateNotes = parsed.data;
        notesUpdated = true;
      }
    }
  }

  setPref(LIVE_SYNC_PREF_KEYS.lastAt, String(now));
  return {
    checked: true,
    packUpdated,
    notesUpdated,
    pack,
    privateNotes,
  };
}
