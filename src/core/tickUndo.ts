// Pure TypeScript lossless untick snapshot helpers (zero RN / Expo imports).
import type { DbStudyBlockRow } from '../db/repository';

/**
 * Stored in `app_prefs` outside `USER_PREF_KEYS` so undo survives restarts
 * without changing the backup JSON format.
 */
export const TICK_UNDO_PREF_KEY = 'tick_undo_snapshots_json';
export const MAX_TICK_SNAPSHOTS = 20;

export interface TickSnapshot {
  key: string; // blockId or topicId
  prevSubtopicsDone: string[];
  prevMasteryStatus: 'TODO' | 'OKAY' | 'SOLID';
  createdRevisionIds: string[];
  createdAtMs: number;
  /** Exact points newly added by this tick (P0 safe untick). */
  addedPoints?: string[];
}

export type TickSnapshotMap = Record<string, TickSnapshot>;

export function parseTickSnapshots(raw: string | null | undefined): TickSnapshotMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as TickSnapshotMap;
  } catch {
    return {};
  }
}

export function serializeTickSnapshots(map: TickSnapshotMap): string {
  return JSON.stringify(map);
}

export function pushTickSnapshot(
  map: TickSnapshotMap,
  snapshot: TickSnapshot,
  maxEntries: number = MAX_TICK_SNAPSHOTS,
): TickSnapshotMap {
  const next: TickSnapshotMap = { ...map, [snapshot.key]: snapshot };
  const entries = Object.values(next).sort((a, b) => a.createdAtMs - b.createdAtMs);
  if (entries.length <= maxEntries) return next;
  const trimmed: TickSnapshotMap = {};
  for (const item of entries.slice(entries.length - maxEntries)) {
    trimmed[item.key] = item;
  }
  return trimmed;
}

export function popTickSnapshot(
  map: TickSnapshotMap,
  key: string,
): { snapshot: TickSnapshot | null; nextMap: TickSnapshotMap } {
  const snapshot = map[key] ?? null;
  if (!snapshot) return { snapshot: null, nextMap: map };
  const nextMap: TickSnapshotMap = { ...map };
  delete nextMap[key];
  return { snapshot, nextMap };
}

/**
 * Returns only PENDING revision block IDs created by this specific tick.
 * Never deletes pre-existing revisions or revisions already completed.
 */
export function computePendingRevisionIdsToDelete(
  snapshot: TickSnapshot | null,
  allBlocks: DbStudyBlockRow[],
): string[] {
  if (!snapshot || snapshot.createdRevisionIds.length === 0) return [];
  const createdSet = new Set(snapshot.createdRevisionIds);
  return allBlocks
    .filter(
      (b) =>
        createdSet.has(b.id) &&
        b.block_kind === 'REVISION' &&
        b.status === 'PENDING',
    )
    .map((b) => b.id);
}
