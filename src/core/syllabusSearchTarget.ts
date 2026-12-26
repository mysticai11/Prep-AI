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
 * Converts 1+ selected units/subtopics into clean focused StudyBlocks on Today or across N days.
 * When spreadDays >= 2, adds a crisp final-day Revision block for the target.
 */
export function buildMicroTargetBlocks(input: {
  selections: readonly SyllabusSearchHit[];
  startDayIndex: number;
  spreadDays: number;
  minsPerItem: number;
}): MicroTargetBlockDraft[] {
  const { selections, startDayIndex } = input;
  if (selections.length === 0) return [];
  const safeDays = Math.max(1, Math.min(14, Math.round(input.spreadDays)));
  const safeMins = Math.max(15, Math.min(180, Math.round(input.minsPerItem)));
  const out: MicroTargetBlockDraft[] = [];

  selections.forEach((sel, idx) => {
    const offset = safeDays === 1 ? 0 : idx % safeDays;
    out.push({
      dayIndex: startDayIndex + offset,
      topicId: sel.topicId,
      subject: sel.subject,
      title:
        sel.kind === 'SUBTOPIC' && sel.subtopic
          ? `${sel.subtopic} (${sel.topicTitle})`
          : sel.topicTitle,
      mins: safeMins,
      blockKind: 'STUDY',
    });
  });

  if (safeDays >= 2) {
    const first = selections[0];
    out.push({
      dayIndex: startDayIndex + safeDays - 1,
      topicId: first.topicId,
      subject: first.subject,
      title: `Target Revision — ${selections.length} selected item${selections.length === 1 ? '' : 's'}`,
      mins: Math.min(60, safeMins),
      blockKind: 'REVISION',
    });
  }

  return out;
}
