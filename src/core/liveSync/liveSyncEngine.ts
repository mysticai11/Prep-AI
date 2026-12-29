// Pure TypeScript Zero-Server Live Sync engine for Kuon.
// Validates public GitHub live pack JSON + optional Secret Gist private notes JSON,
// compares semver strings, computes non-destructive additive syllabus merges, and
// resolves date-pinned personal notes. Zero React Native / Expo imports.
import { z } from 'zod';
import type { TriExamId } from '../onboarding/onboardingGuard';
import type { WeeklyImportPreset } from '../weekly/weeklyImport';
import type { DbCanonicalTopicRow } from '../../db/repository';

const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

const TriExamIdSchema = z.enum([
  'jkbank_ba',
  'jkssb_ja',
  'jkpsi',
  'jkp_constable',
]);

const WeeklyCardInputSchema = z.object({
  subject: z.string().trim().min(1),
  title: z.string().trim().min(1),
  mins: z.number().finite().min(10).max(240).optional(),
  note: z.string().trim().optional(),
  topicId: z.string().trim().optional(),
});

const WeeklyPresetSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  payload: z.object({
    weekStart: z.string().regex(DATE_ISO_RE),
    days: z.record(z.string().regex(DATE_ISO_RE), z.array(WeeklyCardInputSchema)),
  }),
});

export const LiveSyllabusUpdateSchema = z.object({
  id: z.string().trim().min(1),
  mode: z.enum(['his', 'her']),
  semester: z.number().int().min(1).max(8).optional(),
  subject: z.string().trim().min(1),
  moduleOrUnit: z.string().trim().min(1),
  title: z.string().trim().min(1),
  note: z.string().trim().optional(),
  mins: z.number().finite().min(15).max(180).optional(),
  exams: z.array(TriExamIdSchema).optional(),
});

export type LiveSyllabusUpdate = z.infer<typeof LiveSyllabusUpdateSchema>;

export const KuonPublicLivePackSchema = z.object({
  packVersion: z.number().int().min(1),
  updatedAtIso: z.string().min(1),
  latestRelease: z
    .object({
      version: z.string().trim().min(1),
      versionCode: z.number().int().min(1).optional(),
      apkUrl: z.string().trim().url().refine((u) => u.startsWith('https://'), {
        message: 'APK URL must use https://',
      }),
      notes: z.string().trim().optional(),
    })
    .optional(),
  hisWeeklyPresets: z.array(WeeklyPresetSchema).optional(),
  herWeeklyPresets: z.array(WeeklyPresetSchema).optional(),
  syllabusUpdates: z.array(LiveSyllabusUpdateSchema).optional(),
});

export type KuonPublicLivePack = z.infer<typeof KuonPublicLivePackSchema>;

export const LivePersonalNoteSchema = z.object({
  id: z.string().trim().min(1),
  text: z.string().trim().min(1),
  forDateIso: z.string().regex(DATE_ISO_RE).optional(),
});

export type LivePersonalNote = z.infer<typeof LivePersonalNoteSchema>;

export const KuonPrivateNotesPackSchema = z.object({
  notes: z.array(LivePersonalNoteSchema),
});

export type KuonPrivateNotesPack = z.infer<typeof KuonPrivateNotesPackSchema>;

export function parsePublicLivePackJson(
  raw: string,
): { ok: true; data: KuonPublicLivePack } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
  const parsed = KuonPublicLivePackSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: 'Live pack schema mismatch.' };
  }
  return { ok: true, data: parsed.data };
}

export function parsePrivateNotesPackJson(
  raw: string,
): { ok: true; data: KuonPrivateNotesPack } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
  const parsed = KuonPrivateNotesPackSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: 'Notes JSON must have { "notes": [{ "id", "text", "forDateIso?" }] }.' };
  }
  return { ok: true, data: parsed.data };
}

function parseSemver(raw: string): [number, number, number] {
  const clean = raw.trim().replace(/^v/i, '').split('-')[0] ?? '';
  const parts = clean.split('.').map((p) => {
    const n = parseInt(p, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function isNewerSemver(remoteVersion: string, currentVersion: string): boolean {
  const [rMaj, rMin, rPat] = parseSemver(remoteVersion);
  const [cMaj, cMin, cPat] = parseSemver(currentVersion);
  if (rMaj !== cMaj) return rMaj > cMaj;
  if (rMin !== cMin) return rMin > cMin;
  return rPat > cPat;
}

/**
 * Computes strictly non-destructive additive syllabus updates for the active workspace.
 * - Never modifies mastery_status (`SOLID`), subtopics_done_json, or `is_customized === 1` rows.
 */
export function computeLiveSyllabusMerge(
  existingTopics: readonly DbCanonicalTopicRow[],
  updates: readonly LiveSyllabusUpdate[],
  isHer: boolean,
  nursingSemester: number,
): {
  toInsert: DbCanonicalTopicRow[];
  toRefreshNotes: DbCanonicalTopicRow[];
} {
  const byId = new Map(existingTopics.map((ct) => [ct.id, ct]));
  const toInsert: DbCanonicalTopicRow[] = [];
  const toRefreshNotes: DbCanonicalTopicRow[] = [];

  for (const upd of updates) {
    if (isHer && upd.mode !== 'her') continue;
    if (!isHer && upd.mode !== 'his') continue;
    if (isHer && upd.semester !== undefined && upd.semester !== nursingSemester) continue;

    const existing = byId.get(upd.id);
    if (!existing) {
      const estHours = Math.round(((upd.mins ?? 45) / 60) * 100) / 100;
      const guidance = isHer
        ? `SEM ${upd.semester ?? nursingSemester}`
        : (upd.exams ?? []).join(',') || null;
      toInsert.push({
        id: upd.id,
        title: upd.title,
        subject: upd.subject,
        yield_marks: 1,
        est_hours: Math.max(0.25, estHours),
        mastery_status: 'TODO',
        skipped: 0,
        pdf_uri: null,
        pdf_page: null,
        diagnostic_band: null,
        subtopics_json: JSON.stringify([upd.title]),
        subtopics_done_json: '[]',
        pyq_frequency_label: upd.moduleOrUnit,
        trap_2026_note: upd.note ?? null,
        course_guidance: guidance,
        is_custom: 0,
        is_customized: 0,
        is_high_yield: 0,
        priority_order: 200,
      });
    } else if ((existing.is_customized ?? 0) !== 1 && upd.note && upd.note !== existing.trap_2026_note) {
      toRefreshNotes.push({
        ...existing,
        trap_2026_note: upd.note,
      });
    }
  }

  return { toInsert, toRefreshNotes };
}

export interface ResolvedHerNoteItem {
  id: string;
  text: string;
  isPinnedToday: boolean;
  isLive: boolean;
  forDateIso?: string;
}

export function resolveHerNotesWithLivePack(
  baseNotes: readonly string[],
  liveNotes: readonly LivePersonalNote[],
  todayIso: string,
  seenIds: ReadonlySet<string>,
  dailySeedIndex: number,
): {
  items: ResolvedHerNoteItem[];
  featuredIndex: number;
  hasUnseenNote: boolean;
  unseenIds: string[];
} {
  const pinnedToday = liveNotes.filter((n) => n.forDateIso === todayIso);
  const otherLive = liveNotes.filter((n) => n.forDateIso !== todayIso);
  const unseenIds = liveNotes.filter((n) => !seenIds.has(n.id)).map((n) => n.id);

  const items: ResolvedHerNoteItem[] = [
    ...pinnedToday.map((n) => ({
      id: n.id,
      text: n.text,
      isPinnedToday: true,
      isLive: true,
      forDateIso: n.forDateIso,
    })),
    ...otherLive.map((n) => ({
      id: n.id,
      text: n.text,
      isPinnedToday: false,
      isLive: true,
      forDateIso: n.forDateIso,
    })),
    ...baseNotes.map((text, idx) => ({
      id: `seed_${idx}`,
      text,
      isPinnedToday: false,
      isLive: false,
    })),
  ];

  const featuredIndex =
    pinnedToday.length > 0
      ? 0
      : otherLive.length > 0
        ? Math.max(0, Math.min(items.length - 1, unseenIds.length > 0 ? 0 : dailySeedIndex % items.length))
        : items.length > 0
          ? dailySeedIndex % items.length
          : 0;

  return {
    items,
    featuredIndex,
    hasUnseenNote: unseenIds.length > 0,
    unseenIds,
  };
}

export const LIVE_SYNC_PREF_KEYS = {
  packJson: 'live_sync_pack_json',
  notesJson: 'live_sync_notes_json',
  publicUrl: 'live_sync_public_url',
  privateNotesUrl: 'live_sync_private_notes_url',
  lastAt: 'live_sync_last_at',
  seenNoteIdsJson: 'live_sync_seen_note_ids_json',
} as const;

export type LivePresetList = WeeklyImportPreset[];
