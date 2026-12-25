import { createEmptyCard, fsrs, Rating, State, type Card } from 'ts-fsrs';
import type { DbFsrsCardRow } from '../db/repository';

const scheduler = fsrs({ enable_fuzz: false });

export type RecallGradeKey = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';

export interface IntervalPreview {
  AGAIN: string;
  HARD: string;
  GOOD: string;
  EASY: string;
}

function rowToCard(row: DbFsrsCardRow): Card {
  const base = createEmptyCard(new Date(row.due_at));
  return {
    ...base,
    due: new Date(row.due_at),
    stability: row.stability,
    difficulty: row.difficulty,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as State,
  };
}

export function createFsrsMistakeRow(params: {
  id: string;
  subject: string;
  bucket: string;
  prompt: string;
  answer: string;
  photoUri?: string | null;
  canonicalTopicId?: string | null;
  isHypercorrection?: boolean;
  trapTag?: string | null;
  nowMs?: number;
}): DbFsrsCardRow {
  const now = params.nowMs ?? Date.now();
  const card = createEmptyCard(new Date(now));
  return {
    id: params.id,
    subject: params.subject,
    bucket: params.bucket,
    prompt: params.prompt,
    answer: params.answer,
    photo_uri: params.photoUri ?? null,
    stability: card.stability,
    difficulty: card.difficulty,
    due_at: now, // Due immediately for active recall
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    canonical_topic_id: params.canonicalTopicId ?? null,
    is_hypercorrection: params.isHypercorrection ? 1 : 0,
    trap_tag: params.trapTag ?? null,
  };
}

/**
 * Prioritizes high-confidence errors (Hypercorrection Effect) at the front of the queue,
 * then sorts by earliest due_at timestamp.
 */
export function sortRecallQueueHypercorrectionFirst(cards: DbFsrsCardRow[]): DbFsrsCardRow[] {
  return [...cards].sort((a, b) => {
    const ha = a.is_hypercorrection === 1 ? 1 : 0;
    const hb = b.is_hypercorrection === 1 ? 1 : 0;
    if (ha !== hb) return hb - ha;
    return a.due_at - b.due_at;
  });
}

/**
 * Safe Taper Cram (`reschedule: false`): returns an exact copy of the card without
 * mutating stability, difficulty, due_at, reps, lapses, or state.
 */
export function applySafeCramNoReschedule(row: DbFsrsCardRow): DbFsrsCardRow {
  return { ...row };
}

function formatDeltaLabel(msDelta: number): string {
  const mins = Math.max(1, Math.round(msDelta / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.round(hrs / 24);
  return `${days}d`;
}

export function getIntervalPreviews(row: DbFsrsCardRow, nowMs = Date.now()): IntervalPreview {
  if (row.reps === 0 && row.state === State.New) {
    return { AGAIN: '10m', HARD: '1d', GOOD: '3d', EASY: '7d' };
  }
  const card = rowToCard(row);
  const now = new Date(nowMs);
  const out = scheduler.repeat(card, now);
  return {
    AGAIN: formatDeltaLabel(out[Rating.Again].card.due.getTime() - nowMs),
    HARD: formatDeltaLabel(out[Rating.Hard].card.due.getTime() - nowMs),
    GOOD: formatDeltaLabel(out[Rating.Good].card.due.getTime() - nowMs),
    EASY: formatDeltaLabel(out[Rating.Easy].card.due.getTime() - nowMs),
  };
}

export function gradeFsrsCard(
  row: DbFsrsCardRow,
  grade: RecallGradeKey,
  nowMs = Date.now(),
): DbFsrsCardRow {
  const ratingMap: Record<RecallGradeKey, Rating.Again | Rating.Hard | Rating.Good | Rating.Easy> = {
    AGAIN: Rating.Again,
    HARD: Rating.Hard,
    GOOD: Rating.Good,
    EASY: Rating.Easy,
  };

  if (row.reps === 0 && row.state === State.New) {
    const dayMs = 86400_000;
    const deltaMap: Record<RecallGradeKey, number> = {
      AGAIN: 10 * 60_000,
      HARD: 1 * dayMs,
      GOOD: 3 * dayMs,
      EASY: 7 * dayMs,
    };
    const nextCard = scheduler.repeat(rowToCard(row), new Date(nowMs))[ratingMap[grade]].card;
    return {
      ...row,
      stability: nextCard.stability,
      difficulty: nextCard.difficulty,
      reps: 1,
      lapses: grade === 'AGAIN' ? row.lapses + 1 : row.lapses,
      state: grade === 'AGAIN' ? State.Relearning : State.Review,
      due_at: nowMs + deltaMap[grade],
    };
  }

  const next = scheduler.repeat(rowToCard(row), new Date(nowMs))[ratingMap[grade]].card;
  return {
    ...row,
    stability: next.stability,
    difficulty: next.difficulty,
    reps: next.reps,
    lapses: next.lapses,
    state: next.state,
    due_at: next.due.getTime(),
  };
}
