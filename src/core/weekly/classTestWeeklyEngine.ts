// Pure TypeScript weekly Class Test focus engine (zero RN / Expo imports).
// Isolates Her's Class Test tasks inside `weekly_day_cards` via deterministic `ctm_` card IDs
// while pausing her ongoing regular semester plan — zero SQLite schema changes required.
import { addDays, diffDays } from '../time/studyDate';
import type { ActiveClassTestMode } from '../onboarding/onboardingGuard';
import type { StudyDate } from '../../types/schema';
import type { SpreadTopicInput } from './syllabusSpreader';
import type { WeeklyCard } from './types';

export const CLASS_TEST_CARD_PREFIX = 'ctm_';

/**
 * True if a weekly card belongs to Class Test Focus Mode (optionally scoped to one milestone).
 */
export function isClassTestCard(
  card: Pick<WeeklyCard, 'id'>,
  milestoneId?: string,
): boolean {
  if (milestoneId) {
    return card.id.startsWith(`${CLASS_TEST_CARD_PREFIX}${milestoneId}_`);
  }
  return card.id.startsWith(CLASS_TEST_CARD_PREFIX);
}

/**
 * True when the test date has passed and the app should gently prompt her to resume her regular plan.
 */
export function shouldPromptClassTestResume(
  activeMode: ActiveClassTestMode | null | undefined,
  todayIso: string,
): boolean {
  return Boolean(activeMode && todayIso > activeMode.testDate);
}

export interface BuildClassTestWeeklyDaysParams {
  workspaceId: string;
  milestoneId: string;
  title: string;
  testDateIso: string;
  todayIso: string;
  dailyTasks?: number;
  items: readonly SpreadTopicInput[];
  existingCardsByDate?: Record<string, WeeklyCard[]>;
  nowMs?: number;
}

export interface BuildClassTestWeeklyDaysResult {
  days: Record<string, WeeklyCard[]>;
  dayCount: number;
  cardCount: number;
}

/**
 * Builds Class Test Focus cards spread calmly from `todayIso` up to `testDateIso - 1`
 * (reserving the day before the test for final review when >= 3 days remain).
 * Leaves ALL existing non-Class-Test cards untouched.
 */
export function buildClassTestWeeklyDays(
  params: BuildClassTestWeeklyDaysParams,
): BuildClassTestWeeklyDaysResult {
  const {
    workspaceId,
    milestoneId,
    title,
    testDateIso,
    todayIso,
    dailyTasks = 3,
    items,
    existingCardsByDate = {},
    nowMs = Date.now(),
  } = params;

  const days: Record<string, WeeklyCard[]> = {};
  const daysUntilTest = diffDays(todayIso as StudyDate, testDateIso as StudyDate);

  // Collect dates from today through day before test (or just today if test is today/past).
  const lastPrepOffset = daysUntilTest >= 2 ? daysUntilTest - 1 : 0;
  const reserveFinalReviewDay = daysUntilTest >= 3;
  const finalReviewDateIso = reserveFinalReviewDay
    ? addDays(testDateIso as StudyDate, -1)
    : null;

  const studyDates: string[] = [];
  for (let offset = 0; offset <= lastPrepOffset; offset += 1) {
    const dateIso = addDays(todayIso as StudyDate, offset);
    // Keep all non-Class-Test cards + already DONE/STUDIED Class Test cards for this milestone.
    const kept = (existingCardsByDate[dateIso] ?? [])
      .filter((c) => {
        if (!isClassTestCard(c, milestoneId)) return true;
        return c.state === 'DONE' || c.state === 'STUDIED';
      })
      .map((c, idx) => ({ ...c, position: idx }));
    days[dateIso] = kept;
    if (finalReviewDateIso && dateIso === finalReviewDateIso) {
      continue;
    }
    studyDates.push(dateIso);
  }

  // Also strip stale PENDING Class Test cards for this milestone on any other date.
  for (const [dateIso, list] of Object.entries(existingCardsByDate)) {
    if (days[dateIso]) continue;
    const hasStale = list.some(
      (c) => isClassTestCard(c, milestoneId) && c.state !== 'DONE' && c.state !== 'STUDIED',
    );
    if (hasStale) {
      days[dateIso] = list
        .filter(
          (c) => !isClassTestCard(c, milestoneId) || c.state === 'DONE' || c.state === 'STUDIED',
        )
        .map((c, idx) => ({ ...c, position: idx }));
    }
  }

  const targetDates = studyDates.length > 0 ? studyDates : [todayIso];
  const safeDaily = Math.max(1, Math.min(6, Math.round(dailyTasks)));

  let idx = 0;
  // Pass 1: evenly round-robin across available prep days up to daily cap.
  for (let pass = 0; pass < safeDaily && idx < items.length; pass += 1) {
    for (const dateIso of targetDates) {
      if (idx >= items.length) break;
      const item = items[idx++];
      const bucket = days[dateIso] ?? [];
      bucket.push({
        id: `${CLASS_TEST_CARD_PREFIX}${milestoneId}_${dateIso}_${bucket.length}_${idx}_${nowMs.toString(36)}`,
        workspaceId,
        dateIso,
        position: bucket.length,
        subject: item.subject || 'Class Test',
        title: item.title,
        mins: Math.max(15, Math.min(180, Math.round(item.mins || 45))),
        note: item.note,
        topicId: item.id,
        state: 'PENDING',
        pinned: false,
        logBlockId: null,
        createdAt: nowMs,
        updatedAt: nowMs,
      });
      days[dateIso] = bucket;
    }
  }

  // Pass 2: if more topics than capacity, distribute overflow evenly (zero silent drops).
  let extraIdx = 0;
  while (idx < items.length) {
    const dateIso = targetDates[extraIdx % targetDates.length];
    const item = items[idx++];
    const bucket = days[dateIso] ?? [];
    bucket.push({
      id: `${CLASS_TEST_CARD_PREFIX}${milestoneId}_${dateIso}_${bucket.length}_${idx}_${nowMs.toString(36)}`,
      workspaceId,
      dateIso,
      position: bucket.length,
      subject: item.subject || 'Class Test',
      title: item.title,
      mins: Math.max(15, Math.min(180, Math.round(item.mins || 45))),
      note: item.note,
      topicId: item.id,
      state: 'PENDING',
      pinned: false,
      logBlockId: null,
      createdAt: nowMs,
      updatedAt: nowMs,
    });
    days[dateIso] = bucket;
    extraIdx += 1;
  }

  // Add calm final review day right before test date.
  if (finalReviewDateIso) {
    const bucket = days[finalReviewDateIso] ?? [];
    bucket.push({
      id: `${CLASS_TEST_CARD_PREFIX}${milestoneId}_${finalReviewDateIso}_rev_${nowMs.toString(36)}`,
      workspaceId,
      dateIso: finalReviewDateIso,
      position: bucket.length,
      subject: 'Revision',
      title: `Final review: ${title}`,
      mins: 45,
      note: 'Quick recap of key points and weak topics before tomorrow’s test.',
      topicId: null,
      state: 'PENDING',
      pinned: false,
      logBlockId: null,
      createdAt: nowMs,
      updatedAt: nowMs,
    });
    days[finalReviewDateIso] = bucket;
  }

  let dayCount = 0;
  let cardCount = 0;
  for (const list of Object.values(days)) {
    const ctCards = list.filter((c) => isClassTestCard(c, milestoneId) && c.state === 'PENDING');
    if (ctCards.length > 0) dayCount += 1;
    cardCount += ctCards.length;
  }

  return { days, dayCount, cardCount };
}

export interface ResumeMainPlanParams {
  cardsByDate: Record<string, WeeklyCard[]>;
  activeMode: ActiveClassTestMode;
  todayIso: string;
  doneTopicIds: ReadonlySet<string>;
  convertDoneToRevision: boolean;
  nowMs?: number;
}

export interface ResumeMainPlanResult {
  days: Record<string, WeeklyCard[]>;
  pausedDays: number;
  shiftedCount: number;
  skippedDoneCount: number;
  convertedRevisionCount: number;
}

/**
 * Resumes her paused regular semester plan after finishing a Class Test:
 * - Preserves ALL DONE / STUDIED history (both main plan and Class Test).
 * - Drops unfinished Class Test (`ctm_<milestoneId>_`) cards.
 * - Shifts pending regular-plan cards (`dateIso >= startedAtDate`) forward by exact `pausedDays` (0 overdue!).
 * - Handles topics finished during the test: auto-skips (default) OR converts to 20 min quick review.
 */
export function resumeMainPlanAfterClassTest(
  params: ResumeMainPlanParams,
): ResumeMainPlanResult {
  const {
    cardsByDate,
    activeMode,
    todayIso,
    doneTopicIds,
    convertDoneToRevision,
    nowMs = Date.now(),
  } = params;

  const pausedDays = Math.max(
    0,
    diffDays(activeMode.startedAtDate as StudyDate, todayIso as StudyDate),
  );

  const nextDays: Record<string, WeeklyCard[]> = {};
  const ensure = (iso: string): WeeklyCard[] => {
    if (!nextDays[iso]) nextDays[iso] = [];
    return nextDays[iso];
  };

  let shiftedCount = 0;
  let skippedDoneCount = 0;
  let convertedRevisionCount = 0;

  for (const [dateIso, list] of Object.entries(cardsByDate)) {
    // Ensure every previously populated date key exists in nextDays so cleared dates persist to SQLite.
    ensure(dateIso);
    for (const card of list) {
      // 1. Always preserve completed / partially studied history on its exact date.
      if (card.state === 'DONE' || card.state === 'STUDIED') {
        ensure(dateIso).push({ ...card });
        continue;
      }
      // 2. Drop unfinished Class Test cards for this finished milestone.
      if (isClassTestCard(card, activeMode.milestoneId)) {
        continue;
      }
      // 3. Regular plan cards BEFORE pause start date stay where they were.
      if (dateIso < activeMode.startedAtDate) {
        ensure(dateIso).push({ ...card });
        continue;
      }
      // 4. Regular plan PENDING/SKIPPED cards on or after pause start shift forward by pausedDays.
      const targetDateIso =
        pausedDays > 0 ? addDays(dateIso as StudyDate, pausedDays) : dateIso;
      if (card.state === 'PENDING' && card.topicId && doneTopicIds.has(card.topicId)) {
        if (!convertDoneToRevision) {
          skippedDoneCount += 1;
          continue;
        }
        const reviewTitle = card.title.startsWith('Quick review:')
          ? card.title
          : `Quick review: ${card.title}`;
        ensure(targetDateIso).push({
          ...card,
          dateIso: targetDateIso,
          title: reviewTitle,
          mins: 20,
          updatedAt: nowMs,
        });
        convertedRevisionCount += 1;
        continue;
      }
      ensure(targetDateIso).push({
        ...card,
        dateIso: targetDateIso,
        updatedAt: nowMs,
      });
      if (card.state === 'PENDING' && pausedDays > 0) {
        shiftedCount += 1;
      }
    }
  }

  for (const [dateIso, list] of Object.entries(nextDays)) {
    nextDays[dateIso] = list.map((c, idx) => ({ ...c, dateIso, position: idx }));
  }

  return {
    days: nextDays,
    pausedDays,
    shiftedCount,
    skippedDoneCount,
    convertedRevisionCount,
  };
}
