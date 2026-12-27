// Pure TypeScript matcher & classifier for logging studied syllabus or extra topics (zero RN / Expo imports).
export const EXTRA_TOPIC_MARKER = 'EXTRA_STUDIED';

export interface LoggableTopicRef {
  id: string;
  title: string;
  subject: string;
  subtopics_json?: string | null;
  subtopics_done_json?: string | null;
  course_guidance?: string | null;
  pyq_frequency_label?: string | null;
  skipped?: number;
}

export interface LogTopicMatch<T extends LoggableTopicRef> {
  topic: T;
  score: number;
}

export function isExtraStudiedTopic(topic: Pick<LoggableTopicRef, 'course_guidance' | 'pyq_frequency_label'>): boolean {
  return (
    topic.course_guidance === EXTRA_TOPIC_MARKER ||
    topic.pyq_frequency_label === 'Extra'
  );
}

/**
 * Splits workspace topics into official syllabus topics vs user-logged extra topics
 * so extra topics never distort official exam counts.
 */
export function partitionOfficialAndExtraTopics<T extends LoggableTopicRef>(
  topics: readonly T[],
): { official: T[]; extra: T[] } {
  const official: T[] = [];
  const extra: T[] = [];
  for (const tp of topics) {
    if (isExtraStudiedTopic(tp)) extra.push(tp);
    else official.push(tp);
  }
  return { official, extra };
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Fuzzy-matches what the user typed ("syllogism", "ratio shortcuts", "mail merge")
 * against linked syllabus topics (title, subject, and subtopics).
 */
export function matchSyllabusTopicsForLog<T extends LoggableTopicRef>(
  query: string,
  topics: readonly T[],
  limit = 6,
): Array<LogTopicMatch<T>> {
  const qNorm = normalize(query);
  const active = topics.filter((tp) => tp.skipped !== 1);
  if (!qNorm) return [];

  const tokens = qNorm.split(' ').filter((tok) => tok.length >= 2);
  if (tokens.length === 0) return [];

  const scored: Array<LogTopicMatch<T>> = [];

  for (const tp of active) {
    const titleNorm = normalize(tp.title);
    const subNorm = normalize(tp.subject);
    let subtopicsNorm = '';
    if (tp.subtopics_json) {
      try {
        const parsed = JSON.parse(tp.subtopics_json);
        if (Array.isArray(parsed)) subtopicsNorm = normalize(parsed.join(' '));
      } catch {
        subtopicsNorm = '';
      }
    }

    let score = 0;
    if (titleNorm === qNorm) score += 100;
    else if (titleNorm.startsWith(qNorm)) score += 70;
    else if (titleNorm.includes(qNorm)) score += 55;
    else if (subtopicsNorm.includes(qNorm)) score += 35;

    let matchedTokens = 0;
    for (const tok of tokens) {
      if (titleNorm.includes(tok)) {
        score += 18;
        matchedTokens += 1;
      } else if (subtopicsNorm.includes(tok)) {
        score += 10;
        matchedTokens += 1;
      } else if (subNorm.includes(tok)) {
        score += 5;
        matchedTokens += 1;
      }
    }

    if (matchedTokens === tokens.length) score += 20;
    if (score > 0) {
      scored.push({ topic: tp, score });
    }
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.topic.title.localeCompare(b.topic.title);
    })
    .slice(0, Math.max(1, limit));
}
