// Pure TypeScript typo-tolerant offline Daily Study Notes parser, contradiction catcher & recommender.
// Zero RN / Expo / network imports. Handles typos, missing punctuation, shorthand, and Hinglish.
import type { DbStudyBlockRow } from '../db/repository';
import type { LoggableTopicRef } from './logStudied';

export type NoteClauseIntent = 'DONE' | 'PARTIAL' | 'WEAK' | 'SKIPPED';

export type NoteActionKind =
  | 'COMPLETE_TOPIC'
  | 'PARTIAL_TOPIC'
  | 'MARK_MH_CLASS'
  | 'ADD_EXTRA_TOPIC'
  | 'REOPEN_AND_REVIEW'
  | 'QUEUE_D1_REVIEW'
  | 'PUSH_UNTOUCHED';

export interface NoteProposalAction {
  id: string;
  kind: NoteActionKind;
  intent: NoteClauseIntent;
  label: string;
  detail: string;
  defaultChecked: boolean;
  topicId?: string;
  topicTitle?: string;
  subject?: string;
  mins?: number;
  classNumber?: number;
  matchedBlockId?: string;
  rawClause: string;
  matchScore?: number;
}

export interface NoteContradiction {
  id: string;
  kind: 'DONE_BUT_WEAK' | 'PLANNED_MISMATCH' | 'DUPLICATE_MENTION';
  message: string;
  topicId?: string;
  suggestedActionIds: string[];
}

export interface NoteRecommendation {
  id: string;
  kind: 'QUEUE_D1_REVIEW' | 'CONTINUE_TOMORROW' | 'PUSH_UNTOUCHED';
  message: string;
  actionId: string;
}

export interface DailyNoteAnalysis {
  proposals: NoteProposalAction[];
  contradictions: NoteContradiction[];
  recommendations: NoteRecommendation[];
  detectedMinutesTotal: number;
}

export interface ParseDailyNoteInput {
  text: string;
  topics: readonly (LoggableTopicRef & { mastery_status?: 'TODO' | 'OKAY' | 'SOLID' })[];
  todayBlocks: readonly DbStudyBlockRow[];
  subjects: readonly string[];
  mathsHeroEnabled?: boolean;
  dayIndex: number;
}

// Common abbreviations used by Indian competitive & nursing exam aspirants
const SHORTHAND_EXPANSIONS: ReadonlyArray<[RegExp, string]> = [
  [/\bmh\s*#?\s*(\d{1,2})\b/gi, 'maths hero class $1'],
  [/\b(?:cls|lec|lect|lecture|vid|video|ep)\s*#?\s*(\d{1,2})\b/gi, 'class $1'],
  [/\bdi\b/gi, 'data interpretation'],
  [/\bsi\s*&\s*ci\b|\bsi\s+ci\b|\bsici\b/gi, 'simple compound interest'],
  [/\bp\s*&\s*l\b|\bpnl\b/gi, 'profit loss'],
  [/\brc\b/gi, 'reading comprehension'],
  [/\bppt\b/gi, 'powerpoint'],
  [/\bms\s*word\b/gi, 'word'],
  [/\bms\s*excel\b/gi, 'excel'],
  [/\bjk\b/gi, 'j and k'],
  [/\bca\b/gi, 'current events'],
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'only', 'just',
  'very', 'also', 'then', 'about', 'some', 'more', 'today', 'yesterday', 'tomorrow',
  'did', 'done', 'finished', 'completed', 'studied', 'read', 'watched', 'revised',
  'practiced', 'practised', 'covered', 'solved', 'started', 'went', 'made',
  'skipped', 'missed', 'left', 'stopped', 'struggled', 'forgot', 'confused',
  'weak', 'hard', 'tough', 'difficult', 'half', 'part', 'partial', 'need', 'needs',
  'revision', 'review', 'revise', 'topic', 'chapter', 'unit', 'notes', 'min', 'mins',
  'minute', 'minutes', 'hr', 'hrs', 'hour', 'hours', 'all', 'not', 'but', 'was',
  'were', 'had', 'have', 'liya', 'kiya', 'padha', 'dekh', 'baki', 'kal', 'aaj',
  'thoda', 'zyada', 'questions', 'question', 'qs', 'pyq', 'pyqs', 'class', 'maths',
  'hero', 'in', 'on', 'at', 'of', 'to', 'by', 'a', 'an', 'my', 'i', 'me', 'it',
]);

const WEAK_WORDS = [
  'struggled', 'struggling', 'forgot', 'forgetting', 'weak', 'confused', 'confusing',
  'hard', 'tough', 'difficult', 'stuck', 'doubt', 'doubts', 'error', 'errors',
  'mistake', 'mistakes', 'wrong', 'tricky', 'revise', 'revision', 'revisit',
  'problem', 'mushkil', 'nahi', 'samajh',
];
const PARTIAL_WORDS = [
  'half', 'part', 'partial', 'partially', 'incomplete', 'stopped', 'unfinished',
  'left', 'remaining', 'baki', 'thoda', 'aadha', 'almost', 'only',
];
const SKIPPED_WORDS = [
  'skipped', 'skip', 'missed', 'miss', 'didnt', 'couldnt', 'unable', 'cancelled',
  'canceled', 'chhod', 'nahin', 'notdone',
];
const DONE_WORDS = [
  'did', 'done', 'finished', 'finish', 'completed', 'complete', 'studied', 'study',
  'watched', 'watch', 'read', 'covered', 'cover', 'solved', 'solve', 'practiced',
  'practised', 'revised', 'cleared', 'padha', 'kiya', 'liya', 'dekh',
];

/**
 * Bounded Levenshtein edit distance (fast, zero external deps).
 */
export function levenshtein(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const la = a.length;
  const lb = b.length;
  let prev = new Array<number>(lb + 1);
  let curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[lb];
}

function tokenFuzzyEquals(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  if (a.startsWith(b) || b.startsWith(a)) return Math.min(a.length, b.length) >= 4;
  const maxD = Math.min(a.length, b.length) >= 7 ? 2 : 1;
  return levenshtein(a, b, maxD) <= maxD;
}

function hasFuzzyWord(tokens: readonly string[], dict: readonly string[]): boolean {
  for (const tok of tokens) {
    if (tok.length < 3) continue;
    for (const word of dict) {
      if (tok === word) return true;
      if (tok.length >= 4 && word.length >= 4) {
        const maxD = Math.min(tok.length, word.length) >= 7 ? 2 : 1;
        if (levenshtein(tok, word, maxD) <= maxD) return true;
      }
    }
  }
  return false;
}

function cleanTextForTokenizing(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’']/g, '') // didn't -> didnt, couldn't -> couldnt
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/(\d)\.(\d)/g, '$1_DOT_$2')
    .replace(/\./g, ' ')
    .replace(/_DOT_/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

function applyShorthandExpansions(raw: string): string {
  let out = raw;
  for (const [re, rep] of SHORTHAND_EXPANSIONS) {
    out = out.replace(re, rep);
  }
  return out;
}

/**
 * Extracts study minutes from messy forms: "45m", "45 min", "1h", "1.5hr", "1h 30m", "2 hrs", "1 hour 15 mins".
 */
export function extractMinutesFromClause(clause: string): number | null {
  const s = clause.toLowerCase();
  const combo = s.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\s*(\d{1,2})\s*(?:m|min|mins|minute|minutes)?\b/);
  if (combo) {
    const h = Number(combo[1]);
    const m = Number(combo[2]);
    if (Number.isFinite(h) && Number.isFinite(m) && h >= 0 && m >= 0 && m < 60) {
      const total = Math.round(h * 60 + m);
      return total >= 5 && total <= 480 ? total : null;
    }
  }
  const hrMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  if (hrMatch) {
    const h = Number(hrMatch[1]);
    if (Number.isFinite(h) && h > 0 && h <= 8) return Math.round(h * 60);
  }
  const minMatch = s.match(/~?\s*(\d{1,3})\s*(?:m|min|mins|minute|minutes)\b/);
  if (minMatch) {
    const m = Number(minMatch[1]);
    if (Number.isFinite(m) && m >= 5 && m <= 480) return Math.round(m);
  }
  return null;
}

const CLAUSE_VERBS = [
  ...DONE_WORDS,
  ...SKIPPED_WORDS,
  'struggled',
  'struggling',
  'forgot',
  'also',
  'then',
  'next',
];

function isClauseStartVerb(tok: string): boolean {
  const clean = tok.toLowerCase().replace(/[^a-z]/g, '');
  if (clean.length < 3) return false;
  if (CLAUSE_VERBS.includes(clean)) return true;
  // Fuzzy verb detection so typos like "strugld", "watced", "finised", "skipt" still split cleanly!
  if (clean.length >= 4) {
    for (const v of [
      'struggled', 'watched', 'finished', 'completed', 'studied', 'skipped',
      'revised', 'practiced', 'covered', 'solved', 'missed', 'forgot',
    ]) {
      const maxD = clean.length >= 7 ? 2 : 1;
      if (levenshtein(clean, v, maxD) <= maxD) return true;
    }
  }
  return false;
}

/**
 * Splits ugly run-on notes cleanly without splitting decimal numbers (1.5hr) or "J&K".
 * Handles missing punctuation AND typo'd action verbs ("strugld", "watced", "skipt").
 */
export function splitNoteIntoClauses(rawText: string): string[] {
  const normalizedLines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[;•]+/g, '\n')
    // Protect decimal digits like 1.5 before splitting sentences
    .replace(/(\d)\.(\d)/g, '$1__DEC__$2')
    .replace(/\.\s+/g, '\n')
    .replace(/__DEC__/g, '.');

  const out: string[] = [];
  for (const line of normalizedLines.split('\n')) {
    const trimmed = line.replace(/^[\s\-*]+/, '').trim();
    if (trimmed.length < 3) continue;
    const expanded = applyShorthandExpansions(trimmed);
    const words = expanded.split(/\s+/).filter(Boolean);
    let current: string[] = [];

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const prevClean = (words[i - 1] ?? '').toLowerCase().replace(/[^a-z]/g, '');
      const endsWithComma = (words[i - 1] ?? '').endsWith(',');
      const canSplitHere =
        current.length >= 2 &&
        prevClean !== 'and' &&
        prevClean !== 'also' &&
        prevClean !== 'not' &&
        prevClean !== 'did' &&
        prevClean !== 'could' &&
        (isClauseStartVerb(w) || (endsWithComma && w.length >= 3));

      if (canSplitHere) {
        const chunk = current.join(' ').replace(/^[\s,.\-]+|[\s,.\-]+$/g, '').trim();
        if (chunk.length >= 3) out.push(chunk);
        current = [];
      }
      current.push(w);
    }
    const tail = current.join(' ').replace(/^[\s,.\-]+|[\s,.\-]+$/g, '').trim();
    if (tail.length >= 3) out.push(tail);
  }
  return out;
}

function classifyIntent(tokens: readonly string[], rawLower: string): NoteClauseIntent {
  if (
    rawLower.includes('did not') ||
    rawLower.includes('could not') ||
    rawLower.includes('not done') ||
    rawLower.includes('not finished') ||
    hasFuzzyWord(tokens, SKIPPED_WORDS)
  ) {
    return 'SKIPPED';
  }
  if (hasFuzzyWord(tokens, WEAK_WORDS)) return 'WEAK';
  if (hasFuzzyWord(tokens, PARTIAL_WORDS)) return 'PARTIAL';
  if (hasFuzzyWord(tokens, DONE_WORDS)) return 'DONE';
  return 'DONE';
}

function fuzzyMatchBestTopic<
  T extends LoggableTopicRef & { mastery_status?: 'TODO' | 'OKAY' | 'SOLID' },
>(clauseClean: string, contentTokens: readonly string[], topics: readonly T[]): { topic: T; score: number } | null {
  if (contentTokens.length === 0) return null;
  let best: { topic: T; score: number } | null = null;

  for (const tp of topics) {
    if (tp.skipped === 1) continue;
    const titleClean = cleanTextForTokenizing(tp.title);
    const titleTokens = titleClean
      .split(' ')
      .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
    let subTokens: string[] = [];
    if (tp.subtopics_json) {
      try {
        const parsed = JSON.parse(tp.subtopics_json);
        if (Array.isArray(parsed)) {
          subTokens = cleanTextForTokenizing(parsed.join(' '))
            .split(' ')
            .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
        }
      } catch {
        subTokens = [];
      }
    }

    let score = 0;
    const matchedTitleSet = new Set<string>();
    const matchedSubSet = new Set<string>();

    for (const ct of contentTokens) {
      if (ct.length < 3) continue;
      if (titleTokens.some((tt) => tokenFuzzyEquals(ct, tt))) {
        score += 24;
        matchedTitleSet.add(ct);
      } else if (subTokens.some((st) => tokenFuzzyEquals(ct, st))) {
        score += 14;
        matchedSubSet.add(ct);
      }
    }

    if (titleClean.length >= 4 && clauseClean.includes(titleClean)) score += 45;
    if (matchedTitleSet.size >= 2) score += 20;
    if (matchedTitleSet.size === 0 && matchedSubSet.size >= 2) score += 12;

    if (score >= 24 && (!best || score > best.score)) {
      best = { topic: tp, score };
    }
  }
  return best;
}

function guessSubjectFromClause(
  clauseLower: string,
  subjects: readonly string[],
): string {
  const hints: ReadonlyArray<[RegExp, RegExp]> = [
    [/\b(math|quant|algebra|geom|trig|ratio|percent|profit|speed|di|interest|series|mensuration)\b/i, /quant|math/i],
    [/\b(reason|syllog|puzzle|seating|coding|blood|direction|analogy|inequalit)\b/i, /reason/i],
    [/\b(eng|grammar|vocab|idiom|tense|voice|narration|comprehension|cloze)\b/i, /eng/i],
    [/\b(comp|word|excel|ppt|powerpoint|os|windows|internet|email|network|cpu|memory|database|cyber)\b/i, /comp/i],
    [/\b(gk|ga|jk|jammu|kashmir|polity|history|geo|river|act|constitution|science|vitamin|current|sport|bank)\b/i, /gk|ga|j&k|general/i],
  ];
  for (const [kwRe, subRe] of hints) {
    if (kwRe.test(clauseLower)) {
      const hit = subjects.find((s) => subRe.test(s));
      if (hit) return hit;
    }
  }
  return subjects[0] ?? 'General';
}

function cleanExtraTitle(clause: string): string {
  return clause
    .replace(/\b(?:did|done|finished|completed|studied|watched|read|covered|solved|revised|practiced|practised|also|then|today|yesterday|for|about|around)\b/gi, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/gi, ' ')
    .replace(/[~(),;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * Main offline parser: turns messy freeform study notes into checkable actions,
 * contradiction flags, and calm next-step recommendations.
 */
export function parseDailyNoteIntoProposals(input: ParseDailyNoteInput): DailyNoteAnalysis {
  const raw = input.text.trim();
  if (!raw) {
    return { proposals: [], contradictions: [], recommendations: [], detectedMinutesTotal: 0 };
  }

  const clauses = splitNoteIntoClauses(raw);
  const proposals: NoteProposalAction[] = [];
  const contradictions: NoteContradiction[] = [];
  const recommendations: NoteRecommendation[] = [];
  const seenTopicIds = new Set<string>();
  const seenMhClasses = new Set<number>();
  const touchedBlockIds = new Set<string>();
  let detectedMinutesTotal = 0;

  clauses.forEach((clause, idx) => {
    const cleaned = cleanTextForTokenizing(clause);
    const allTokens = cleaned.split(' ').filter(Boolean);
    const contentTokens = allTokens.filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok) && !/^\d/.test(tok));
    const intent = classifyIntent(allTokens, cleaned);
    const mins = extractMinutesFromClause(clause);
    if (mins && intent !== 'SKIPPED') detectedMinutesTotal += mins;

    // 1. Check Maths Hero / class number mentions ("class 14", "mh 14", "lec 14")
    const mhMatch = clause.match(/\b(?:maths\s+hero\s+)?class\s+(\d{1,2})\b/i);
    if (mhMatch) {
      const num = Number(mhMatch[1]);
      if (num >= 1 && num <= 83 && !seenMhClasses.has(num)) {
        seenMhClasses.add(num);
        const existingBlk = input.todayBlocks.find((b) => b.class_number === num);
        if (existingBlk) touchedBlockIds.add(existingBlk.id);
        proposals.push({
          id: `mh_${num}_${idx}`,
          kind: 'MARK_MH_CLASS',
          intent,
          label: `Maths Hero — Class ${String(num).padStart(2, '0')}`,
          detail:
            intent === 'WEAK'
              ? 'Mark watched · flag for review'
              : intent === 'SKIPPED'
                ? 'Skipped today'
                : `${mins ? `${mins}m · ` : ''}Mark class done`,
          defaultChecked: intent !== 'SKIPPED',
          classNumber: num,
          subject: 'Maths Hero',
          mins: mins ?? 60,
          matchedBlockId: existingBlk?.id,
          rawClause: clause,
        });
        return;
      }
    }

    // 2. Fuzzy match against syllabus topics (typo tolerant!)
    const hit = fuzzyMatchBestTopic(cleaned, contentTokens, input.topics);
    if (hit) {
      const tp = hit.topic;
      if (seenTopicIds.has(tp.id)) {
        contradictions.push({
          id: `dup_${tp.id}_${idx}`,
          kind: 'DUPLICATE_MENTION',
          message: `"${tp.title}" mentioned more than once — kept the clearest action.`,
          topicId: tp.id,
          suggestedActionIds: [],
        });
        return;
      }
      seenTopicIds.add(tp.id);

      const plannedBlock = input.todayBlocks.find((b) => b.topic_id === tp.id);
      if (plannedBlock) touchedBlockIds.add(plannedBlock.id);

      const isAlreadyDone =
        tp.mastery_status === 'SOLID' || plannedBlock?.status === 'DONE';

      // Contradiction 1: Done earlier, but note says struggled / weak / partial
      if (isAlreadyDone && (intent === 'WEAK' || intent === 'PARTIAL')) {
        const reopenId = `reopen_${tp.id}_${idx}`;
        const revId = `rev_${tp.id}_${idx}`;
        proposals.push({
          id: revId,
          kind: 'QUEUE_D1_REVIEW',
          intent: 'WEAK',
          label: `Queue D+1 review: ${tp.title}`,
          detail: 'Note says weak/partial despite being marked done',
          defaultChecked: true,
          topicId: tp.id,
          topicTitle: tp.title,
          subject: tp.subject,
          mins: 20,
          rawClause: clause,
          matchScore: hit.score,
        });
        proposals.push({
          id: reopenId,
          kind: 'REOPEN_AND_REVIEW',
          intent: 'PARTIAL',
          label: `Re-open ${tp.title}`,
          detail: 'Switch status back to in-progress',
          defaultChecked: false,
          topicId: tp.id,
          topicTitle: tp.title,
          subject: tp.subject,
          rawClause: clause,
          matchScore: hit.score,
        });
        contradictions.push({
          id: `cbw_${tp.id}_${idx}`,
          kind: 'DONE_BUT_WEAK',
          message: `"${tp.title}" is marked done, but your note says ${intent === 'WEAK' ? 'you struggled with it' : 'only part was done'}.`,
          topicId: tp.id,
          suggestedActionIds: [revId, reopenId],
        });
        recommendations.push({
          id: `rec_rev_${tp.id}`,
          kind: 'QUEUE_D1_REVIEW',
          message: `Add a 20m D+1 recall for "${tp.title}".`,
          actionId: revId,
        });
        return;
      }

      // Contradiction 2: Time or status mismatch against today's planned block
      if (plannedBlock) {
        if (intent === 'SKIPPED' && plannedBlock.status === 'PENDING') {
          contradictions.push({
            id: `mis_skip_${tp.id}_${idx}`,
            kind: 'PLANNED_MISMATCH',
            message: `"${tp.title}" was planned today (${plannedBlock.mins}m), note says skipped.`,
            topicId: tp.id,
            suggestedActionIds: [],
          });
        } else if (mins && Math.abs(mins - plannedBlock.mins) >= 40 && (mins >= plannedBlock.mins * 2 || plannedBlock.mins >= mins * 2)) {
          contradictions.push({
            id: `mis_time_${tp.id}_${idx}`,
            kind: 'PLANNED_MISMATCH',
            message: `"${tp.title}" was planned ${plannedBlock.mins}m, note says ${mins}m.`,
            topicId: tp.id,
            suggestedActionIds: [],
          });
        }
      }

      if (intent === 'SKIPPED') {
        return;
      }

      const kind: NoteActionKind =
        intent === 'PARTIAL' ? 'PARTIAL_TOPIC' : 'COMPLETE_TOPIC';
      const actionId = `tp_${tp.id}_${idx}`;
      proposals.push({
        id: actionId,
        kind,
        intent,
        label: tp.title,
        detail: `${tp.subject} · ${mins ?? plannedBlock?.mins ?? 30}m · ${
          intent === 'WEAK'
            ? 'Log + queue D+1 review'
            : intent === 'PARTIAL'
              ? 'Save partial'
              : 'Mark done'
        }`,
        defaultChecked: true,
        topicId: tp.id,
        topicTitle: tp.title,
        subject: tp.subject,
        mins: mins ?? plannedBlock?.mins ?? 30,
        matchedBlockId: plannedBlock?.id,
        rawClause: clause,
        matchScore: hit.score,
      });

      if (intent === 'WEAK') {
        const revId = `rev_weak_${tp.id}_${idx}`;
        proposals.push({
          id: revId,
          kind: 'QUEUE_D1_REVIEW',
          intent: 'WEAK',
          label: `D+1 review: ${tp.title}`,
          detail: '20m tomorrow recall',
          defaultChecked: true,
          topicId: tp.id,
          topicTitle: tp.title,
          subject: tp.subject,
          mins: 20,
          rawClause: clause,
        });
        recommendations.push({
          id: `rec_w_${tp.id}`,
          kind: 'QUEUE_D1_REVIEW',
          message: `Schedule a quick review for "${tp.title}" tomorrow.`,
          actionId: revId,
        });
      } else if (intent === 'PARTIAL') {
        recommendations.push({
          id: `rec_p_${tp.id}`,
          kind: 'CONTINUE_TOMORROW',
          message: `Carry the remaining part of "${tp.title}" to tomorrow.`,
          actionId,
        });
      }
      return;
    }

    // 3. Unmatched substantive clause -> offer as Extra topic (unchecked by default for safety)
    const extraTitle = cleanExtraTitle(clause);
    if (extraTitle.length >= 4 && (contentTokens.length >= 2 || mins !== null) && intent !== 'SKIPPED') {
      const sub = guessSubjectFromClause(clause, input.subjects);
      proposals.push({
        id: `extra_${idx}`,
        kind: 'ADD_EXTRA_TOPIC',
        intent,
        label: `Extra: ${extraTitle}`,
        detail: `${sub} · ${mins ?? 25}m · Not in syllabus yet`,
        defaultChecked: false,
        topicTitle: extraTitle,
        subject: sub,
        mins: mins ?? 25,
        rawClause: clause,
      });
    }
  });

  // 4. Recommend pushing untouched planned blocks if 2+ remain untouched
  const untouchedPending = input.todayBlocks.filter(
    (b) => b.status === 'PENDING' && !touchedBlockIds.has(b.id),
  );
  if (untouchedPending.length >= 2 && proposals.length > 0) {
    const pushId = 'push_untouched';
    proposals.push({
      id: pushId,
      kind: 'PUSH_UNTOUCHED',
      intent: 'SKIPPED',
      label: `Push ${untouchedPending.length} untouched tasks to tomorrow`,
      detail: untouchedPending.slice(0, 2).map((b) => b.title).join(', '),
      defaultChecked: false,
      rawClause: '',
    });
    recommendations.push({
      id: 'rec_push_untouched',
      kind: 'PUSH_UNTOUCHED',
      message: `${untouchedPending.length} planned tasks weren't mentioned — push them to tomorrow?`,
      actionId: pushId,
    });
  }

  return { proposals, contradictions, recommendations, detectedMinutesTotal };
}
