// Pure TypeScript instant Syllabus Search -> Micro-Target Builder (zero RN / Expo imports).

export interface SearchableTopicInput {
  id: string;
  subject: string;
  title: string;
  est_hours: number;
  skipped: number;
  mastery_status: 'TODO' | 'OKAY' | 'SOLID';
  subtopics_json?: string;
  subtopics_done_json?: string;
}

export interface SyllabusSearchHit {
  key: string;
  kind: 'TOPIC' | 'SUBTOPIC';
  topicId: string;
  subject: string;
  topicTitle: string;
  subtopic?: string;
  /** Optional list of remaining subtopics on a TOPIC hit so multi-day splits can divide them evenly. */
  remainingSubtopics?: string[];
  isDone: boolean;
  estHours: number;
}

export interface MicroTargetBlockDraft {
  dayIndex: number;
  topicId: string;
  subject: string;
  title: string;
  mins: number;
  blockKind: 'STUDY' | 'REVISION';
  /** Exact subtopics covered by this block, or null if unscoped whole unit. */
  targetSubtopics: string[] | null;
}

function parseList(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Case-insensitive multi-token search across subject, topic title, and every subtopic.
 * When query is blank, returns active topics so the user can browse & select directly.
 */
export function searchWorkspaceSyllabus(
  query: string,
  topics: readonly SearchableTopicInput[],
  activeTopicIds: ReadonlySet<string>,
): SyllabusSearchHit[] {
  const q = query.trim().toLowerCase();
  const tokens = q.length > 0 ? q.split(/\s+/).filter(Boolean) : [];
  const hits: Array<{ score: number; hit: SyllabusSearchHit }> = [];

  for (const tp of topics) {
    if (!activeTopicIds.has(tp.id) || tp.skipped === 1) continue;
    const subs = parseList(tp.subtopics_json);
    const doneSubs = new Set(parseList(tp.subtopics_done_json));
    const topicDone = subs.length > 0 ? doneSubs.size >= subs.length : tp.mastery_status === 'SOLID';

    const topicHay = `${tp.subject} ${tp.title}`.toLowerCase();
    if (tokens.length === 0) {
      hits.push({
        score: 1,
        hit: {
          key: `t_${tp.id}`,
          kind: 'TOPIC',
          topicId: tp.id,
          subject: tp.subject,
          topicTitle: tp.title,
          isDone: topicDone,
          estHours: tp.est_hours,
        },
      });
      continue;
    }

    if (tokens.every((tk) => topicHay.includes(tk))) {
      const exactTitle = tp.title.toLowerCase().includes(q) ? 10 : 5;
      hits.push({
        score: exactTitle,
        hit: {
          key: `t_${tp.id}`,
          kind: 'TOPIC',
          topicId: tp.id,
          subject: tp.subject,
          topicTitle: tp.title,
          isDone: topicDone,
          estHours: tp.est_hours,
        },
      });
    }

    for (let i = 0; i < subs.length; i++) {
      const sub = subs[i];
      const subHay = `${tp.subject} ${tp.title} ${sub}`.toLowerCase();
      if (tokens.every((tk) => subHay.includes(tk))) {
        const directSubMatch = sub.toLowerCase().includes(q) ? 12 : 4;
        hits.push({
          score: directSubMatch,
          hit: {
            key: `s_${tp.id}_${i}`,
            kind: 'SUBTOPIC',
            topicId: tp.id,
            subject: tp.subject,
            topicTitle: tp.title,
            subtopic: sub,
            isDone: doneSubs.has(sub),
            estHours: Math.max(0.5, Math.round((tp.est_hours / Math.max(1, subs.length)) * 10) / 10),
          },
        });
      }
    }
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .map((x) => x.hit)
    .slice(0, 80);
}

/**
 * Evenly partitions an ordered list into at most `buckets` contiguous chunks.
 */
export function splitListIntoDays<T>(items: readonly T[], buckets: number): T[][] {
  if (items.length === 0) return [];
  const count = Math.max(1, Math.min(items.length, Math.round(buckets)));
  const base = Math.floor(items.length / count);
  const rem = items.length % count;
  const out: T[][] = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const size = base + (i < rem ? 1 : 0);
    if (size > 0) {
      out.push(items.slice(cursor, cursor + size));
      cursor += size;
    }
  }
  return out;
}

/**
 * Pure helper computing the updated subtopic completion list & mastery status
 * when a study block (optionally scoped to `scopedSubtopics`) is marked DONE.
 */
export function applyScopedSubtopicsCompletion(input: {
  allSubtopics: readonly string[];
  prevDoneSubtopics: readonly string[];
  prevMasteryStatus: 'TODO' | 'OKAY' | 'SOLID';
  scopedSubtopics: readonly string[];
}): {
  nextDoneSubtopics: string[];
  nextMasteryStatus: 'TODO' | 'OKAY' | 'SOLID';
  isNowFullyDone: boolean;
} {
  const { allSubtopics, prevDoneSubtopics, prevMasteryStatus, scopedSubtopics } = input;
  if (scopedSubtopics.length === 0 || allSubtopics.length === 0) {
    return {
      nextDoneSubtopics: [...allSubtopics],
      nextMasteryStatus: 'SOLID',
      isNowFullyDone: true,
    };
  }
  const allSet = new Set(allSubtopics);
  const trimmedMap = new Map(allSubtopics.map((s) => [s.trim().toLowerCase(), s]));
  const matchedScoped: string[] = [];
  for (const s of scopedSubtopics) {
    if (allSet.has(s)) matchedScoped.push(s);
    else {
      const m = trimmedMap.get(s.trim().toLowerCase());
      if (m) matchedScoped.push(m);
    }
  }
  const merged = Array.from(
    new Set([...prevDoneSubtopics, ...(matchedScoped.length > 0 ? matchedScoped : scopedSubtopics)]),
  );
  const isNowFullyDone = allSubtopics.every((sub) => merged.includes(sub));
  const nextMasteryStatus: 'TODO' | 'OKAY' | 'SOLID' = isNowFullyDone
    ? 'SOLID'
    : merged.length > 0
      ? 'OKAY'
      : prevMasteryStatus;
  return {
    nextDoneSubtopics: merged,
    nextMasteryStatus,
    isNowFullyDone,
  };
}

/**
 * Converts 1+ selected units/subtopics into clean focused StudyBlocks on Today or across N days.
 * - Single or multi-day subtopic picks are split evenly across N days with exact `targetSubtopics`.
 * - Whole units with `remainingSubtopics.length > 1` across `spreadDays >= 2` are split into Part 1..K.
 * - `includeRevision` defaults to false so a 3-day split of 1 unit shows cleanly as Days 1, 2, 3.
 */
export function buildMicroTargetBlocks(input: {
  selections: readonly SyllabusSearchHit[];
  startDayIndex: number;
  spreadDays: number;
  minsPerItem: number;
  includeRevision?: boolean;
}): MicroTargetBlockDraft[] {
  const { selections, startDayIndex } = input;
  if (selections.length === 0) return [];
  const safeDays = Math.max(1, Math.min(365, Math.round(input.spreadDays)));
  const safeMins = Math.max(15, Math.min(180, Math.round(input.minsPerItem)));
  const out: MicroTargetBlockDraft[] = [];

  // Group by topicId preserving insertion order
  const groups = new Map<
    string,
    {
      topicId: string;
      subject: string;
      topicTitle: string;
      wholeTopic: SyllabusSearchHit | null;
      subtopics: string[];
    }
  >();

  for (const sel of selections) {
    let g = groups.get(sel.topicId);
    if (!g) {
      g = {
        topicId: sel.topicId,
        subject: sel.subject,
        topicTitle: sel.topicTitle,
        wholeTopic: null,
        subtopics: [],
      };
      groups.set(sel.topicId, g);
    }
    if (sel.kind === 'TOPIC') {
      g.wholeTopic = sel;
    } else if (sel.subtopic && !g.subtopics.includes(sel.subtopic)) {
      g.subtopics.push(sel.subtopic);
    }
  }

  let dayCursor = 0;
  for (const g of groups.values()) {
    if (g.wholeTopic && g.subtopics.length === 0) {
      const rem = (g.wholeTopic.remainingSubtopics ?? []).filter(Boolean);
      if (rem.length > 1 && safeDays > 1 && groups.size === 1) {
        const chunks = splitListIntoDays(rem, safeDays);
        const totalParts = chunks.length;
        chunks.forEach((chunk, idx) => {
          out.push({
            dayIndex: startDayIndex + idx,
            topicId: g.topicId,
            subject: g.subject,
            title: `${g.topicTitle} · Part ${idx + 1}/${totalParts} (${chunk.length} subtopic${chunk.length === 1 ? '' : 's'})`,
            mins: safeMins,
            blockKind: 'STUDY',
            targetSubtopics: chunk,
          });
        });
      } else {
        const offset = safeDays === 1 ? 0 : dayCursor % safeDays;
        dayCursor += 1;
        out.push({
          dayIndex: startDayIndex + offset,
          topicId: g.topicId,
          subject: g.subject,
          title: g.topicTitle,
          mins: safeMins,
          blockKind: 'STUDY',
          targetSubtopics: rem.length > 0 ? rem : null,
        });
      }
      continue;
    }

    if (g.subtopics.length > 0) {
      const targetBuckets = groups.size === 1 ? safeDays : 1;
      const chunks = splitListIntoDays(g.subtopics, targetBuckets);
      chunks.forEach((chunk, idx) => {
        const offset =
          groups.size === 1
            ? idx
            : safeDays === 1
              ? 0
              : (dayCursor++) % safeDays;
        const label =
          chunk.length === 1
            ? `${chunk[0]} — ${g.topicTitle}`
            : `${g.topicTitle} (${chunk.length} topics: ${chunk[0]}, +${chunk.length - 1})`;
        out.push({
          dayIndex: startDayIndex + offset,
          topicId: g.topicId,
          subject: g.subject,
          title: label,
          mins: safeMins,
          blockKind: 'STUDY',
          targetSubtopics: chunk,
        });
      });
    }
  }

  const shouldAddRevision = input.includeRevision ?? groups.size > 1;
  if (shouldAddRevision && safeDays >= 2 && selections.length >= 2) {
    const first = selections[0];
    out.push({
      dayIndex: startDayIndex + safeDays - 1,
      topicId: first.topicId,
      subject: first.subject,
      title: `Target Revision — ${selections.length} selected item${selections.length === 1 ? '' : 's'}`,
      mins: Math.min(60, safeMins),
      blockKind: 'REVISION',
      targetSubtopics: null,
    });
  }

  return out;
}
