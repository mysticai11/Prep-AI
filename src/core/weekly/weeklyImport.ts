// Pure TypeScript weekly JSON importer & safe merger (zero RN / Expo imports).
import type {
  WeeklyCard,
  WeeklyImportCardInput,
  WeeklyImportPayload,
} from './types';

const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateIso(s: string): boolean {
  if (!DATE_ISO_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function clampMins(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 45;
  return Math.max(10, Math.min(240, Math.round(raw)));
}

export type ParseWeeklyImportResult =
  | {
      ok: true;
      payload: WeeklyImportPayload;
      dayCount: number;
      cardCount: number;
    }
  | { ok: false; error: string };

export function parseWeeklyImportJson(rawText: string): ParseWeeklyImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste weekly plan JSON first.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Check brackets, quotes, and commas.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON root must be an object with "weekStart" and "days".' };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.weekStart !== 'string' || !isValidDateIso(obj.weekStart)) {
    return { ok: false, error: '"weekStart" must be a valid YYYY-MM-DD date.' };
  }

  if (!obj.days || typeof obj.days !== 'object' || Array.isArray(obj.days)) {
    return { ok: false, error: '"days" must be an object mapping YYYY-MM-DD dates to card arrays.' };
  }

  const daysOut: Record<string, WeeklyImportCardInput[]> = {};
  let cardCount = 0;

  for (const [dateKey, rawList] of Object.entries(obj.days as Record<string, unknown>)) {
    if (!isValidDateIso(dateKey)) {
      return { ok: false, error: `Invalid date key "${dateKey}". Use YYYY-MM-DD.` };
    }
    if (!Array.isArray(rawList)) {
      return { ok: false, error: `Day "${dateKey}" must be an array of cards.` };
    }
    const cleanCards: WeeklyImportCardInput[] = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const item = rawList[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { ok: false, error: `Card #${i + 1} on ${dateKey} must be an object.` };
      }
      const c = item as Record<string, unknown>;
      const subject = typeof c.subject === 'string' ? c.subject.trim() : '';
      const title = typeof c.title === 'string' ? c.title.trim() : '';
      if (!subject) {
        return { ok: false, error: `Card #${i + 1} on ${dateKey} is missing "subject".` };
      }
      if (!title) {
        return { ok: false, error: `Card #${i + 1} on ${dateKey} is missing "title".` };
      }
      const clean: WeeklyImportCardInput = {
        subject,
        title,
        mins: clampMins(c.mins),
      };
      if (typeof c.note === 'string' && c.note.trim()) {
        clean.note = c.note.trim();
      }
      if (typeof c.topicId === 'string' && c.topicId.trim()) {
        clean.topicId = c.topicId.trim();
      }
      cleanCards.push(clean);
      cardCount += 1;
    }
    daysOut[dateKey] = cleanCards;
  }

  const dayCount = Object.keys(daysOut).length;
  if (dayCount === 0) {
    return { ok: false, error: '"days" contains no dates.' };
  }

  return {
    ok: true,
    payload: {
      weekStart: obj.weekStart,
      days: daysOut,
    },
    dayCount,
    cardCount,
  };
}

/**
 * Merges imported week cards into existing cards for each overlapping date.
 * When `keepDone` is true (default), preserves already-completed (`DONE` / `STUDIED`) cards
 * in place and appends new imported cards after them; otherwise replaces the entire day.
 */
export function mergeImportedDayCards(
  existingForDay: readonly WeeklyCard[],
  importedInputs: readonly WeeklyImportCardInput[],
  options: {
    workspaceId: string;
    dateIso: string;
    keepDone: boolean;
    now?: number;
    idFactory?: (index: number) => string;
  },
): WeeklyCard[] {
  const now = options.now ?? Date.now();
  const kept = options.keepDone
    ? existingForDay
        .filter((c) => c.state === 'DONE' || c.state === 'STUDIED')
        .sort((a, b) => a.position - b.position)
        .map((c, idx) => ({ ...c, position: idx }))
    : [];

  const keptKeys = new Set(
    kept.map((c) => `${c.subject.toLowerCase()}::${c.title.toLowerCase()}`),
  );

  const appended: WeeklyCard[] = [];
  let pos = kept.length;
  for (let i = 0; i < importedInputs.length; i += 1) {
    const inp = importedInputs[i];
    const key = `${inp.subject.toLowerCase()}::${inp.title.toLowerCase()}`;
    if (options.keepDone && keptKeys.has(key)) {
      continue;
    }
    const id = options.idFactory
      ? options.idFactory(i)
      : `wk_${options.dateIso}_${now.toString(36)}_${i}`;
    appended.push({
      id,
      workspaceId: options.workspaceId,
      dateIso: options.dateIso,
      position: pos,
      subject: inp.subject,
      title: inp.title,
      mins: clampMins(inp.mins),
      note: inp.note,
      topicId: inp.topicId ?? null,
      state: 'PENDING',
      pinned: false,
      logBlockId: null,
      createdAt: now,
      updatedAt: now,
    });
    pos += 1;
  }

  return [...kept, ...appended];
}

export const SAMPLE_WEEK_1_PAYLOAD: WeeklyImportPayload = {
  weekStart: '2027-01-01',
  days: {
    '2027-01-01': [
      { subject: 'Computers', title: 'CPU Execution & Pipelining', mins: 45, note: 'IR vs PC, RAW/WAR/WAW hazards' },
      { subject: 'GA & J&K UT', title: 'Ancient & Medieval J&K', mins: 45, note: 'Rajatarangini order, Kanishka, Ambaran' },
    ],
    '2027-01-02': [
      { subject: 'English', title: 'Articles, Pronouns & Modals', mins: 45, note: 'an MBA vs a University, must have vs should have' },
      { subject: 'GA & J&K UT', title: 'Ancient & Medieval J&K (Part 2)', mins: 45, note: 'Foundation of Jammu & medieval dynasties' },
    ],
    '2027-01-03': [
      { subject: 'GA & J&K UT', title: 'Weekly CA Digest (6 Buckets)', mins: 45, note: 'J&K UT, Schemes, ISRO, Indexes, Awards, Appointments' },
      { subject: 'Revision', title: 'Week 1 Short Recap', mins: 30, note: 'Review Jan 1–2 notes & traps' },
    ],
    '2027-01-04': [
      { subject: 'Computers', title: 'CPU Pipelining Practice', mins: 45, note: 'Cache hit-ratio & addressing distractors' },
      { subject: 'GA & J&K UT', title: 'Dogra Rule & 1846 Treaties', mins: 45, note: 'Lahore 9 Mar, Amritsar 16 Mar (75L), Bhairowal 16 Dec' },
    ],
    '2027-01-05': [
      { subject: 'English', title: 'Articles & Pronouns Practice', mins: 45, note: 'Pronoun ambiguity & possessive traps' },
      { subject: 'GA & J&K UT', title: 'Dogra Rule & J&K Rifles', mins: 45, note: 'Treaty dates & Dogra administration' },
    ],
    '2027-01-06': [
      { subject: 'Computers', title: 'Memory Hierarchy, Ports & OS', mins: 45, note: 'Registers > Cache > RAM > Secondary, shortcuts' },
      { subject: 'English', title: 'Prepositions & Tenses', mins: 45, note: 'Fixed collocations & tense sequence' },
    ],
    '2027-01-07': [
      { subject: 'GA & J&K UT', title: 'J&K Heritage & Crafts', mins: 45, note: 'Crewel/Kashida, Bhand Pather, Ranbireshwar, Jhiri Mela' },
      { subject: 'GA & J&K UT', title: 'Week 1 J&K History Recap', mins: 45, note: 'Quick oral recall of dates & dynasties' },
    ],
  },
};
