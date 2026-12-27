import { describe, expect, it } from 'vitest';
import { computeWeeklyTruthReview } from '../core/analytics/weeklyReview';
import type { DbCanonicalTopicRow, DbDailyNoteRow, DbStudyBlockRow } from '../db/repository';

const mkBlock = (over: Partial<DbStudyBlockRow>): DbStudyBlockRow => ({
  id: 'b',
  workspace_id: 'ws_1',
  day_index: 1,
  topic_id: null,
  title: 'Task',
  subject: 'Reasoning',
  mins: 45,
  status: 'PENDING',
  completed_at: null,
  pushed_from_day: null,
  ...over,
});

const mkTopic = (over: Partial<DbCanonicalTopicRow>): DbCanonicalTopicRow => ({
  id: 't1',
  title: 'Syllogism (Venn)',
  subject: 'Reasoning',
  yield_marks: 5,
  est_hours: 2,
  mastery_status: 'TODO',
  skipped: 0,
  pdf_uri: null,
  pdf_page: null,
  ...over,
});

describe('weeklyReview.ts', () => {
  it('returns neutral null metrics with zero synthetic defaults when empty', () => {
    const rev = computeWeeklyTruthReview({
      workspaceId: 'ws_1',
      weekNumber: 1,
      todayDayIndex: 3,
      blocks: [],
      dailyNotes: [],
      topics: [],
    });
    expect(rev.hasAnyActivity).toBe(false);
    expect(rev.completionPct).toBeNull();
    expect(rev.studyStreakDays).toBeNull();
    expect(rev.completedMins).toBe(0);
    expect(rev.weakTopicTitles).toEqual([]);
  });

  it('computes real completion %, actual vs planned mins, consecutive streak, and note-flagged weak topics', () => {
    const blocks: DbStudyBlockRow[] = [
      mkBlock({ id: 'b1', day_index: 1, mins: 60, status: 'DONE' }),
      mkBlock({ id: 'b2', day_index: 2, mins: 45, status: 'DONE' }),
      mkBlock({ id: 'b3', day_index: 3, mins: 45, status: 'DONE' }),
      mkBlock({ id: 'b4', day_index: 4, mins: 30, status: 'PENDING' }),
      mkBlock({ id: 'other', workspace_id: 'ws_2', day_index: 3, mins: 90, status: 'DONE' }),
    ];
    const notes: DbDailyNoteRow[] = [
      {
        id: 'n1',
        workspace_id: 'ws_1',
        day_index: 3,
        date_iso: '2026-12-27',
        body: 'strugld with syllogism today',
        applied_summary: '1 logged',
        updated_at: 100,
      },
    ];
    const topics: DbCanonicalTopicRow[] = [
      mkTopic({ id: 't1', title: 'Syllogism (Venn)' }),
      mkTopic({ id: 't2', title: 'Data Interpretation', diagnostic_band: 'WEAKNESS' }),
    ];

    const rev = computeWeeklyTruthReview({
      workspaceId: 'ws_1',
      weekNumber: 1,
      todayDayIndex: 3,
      blocks,
      dailyNotes: notes,
      topics,
    });

    expect(rev.doneBlocks).toBe(3);
    expect(rev.totalBlocks).toBe(4);
    expect(rev.completionPct).toBe(75);
    expect(rev.completedMins).toBe(150);
    expect(rev.plannedMins).toBe(180);
    expect(rev.studyStreakDays).toBe(3);
    expect(rev.notesLoggedCount).toBe(1);
    expect(rev.weakTopicTitles).toContain('Syllogism (Venn)');
    expect(rev.weakTopicTitles).toContain('Data Interpretation');
  });

  it('breaks streak accurately when both today and yesterday have zero completed blocks', () => {
    const rev = computeWeeklyTruthReview({
      workspaceId: 'ws_1',
      weekNumber: 1,
      todayDayIndex: 5,
      blocks: [mkBlock({ id: 'b1', day_index: 2, status: 'DONE' })],
      dailyNotes: [],
      topics: [],
    });
    expect(rev.studyStreakDays).toBe(0);
  });
});
