import { describe, expect, it } from 'vitest';
import {
  buildExamCountdown,
  buildMaintenanceLoopWeek,
  computeSharedAndDeltaCounts,
  getStudyDateDiffDays,
} from '../core/maintenanceLoop';
import { buildAutoRebalanceBlocks } from '../core/diagnosticEngine';
import { getLogicalStudyDate } from '../core/time/studyDate';
import { compileProgressiveCurriculum } from '../seeds/v4/curriculumCompiler';
import type {
  DbCanonicalTopicRow,
  DbStudyBlockRow,
  DbWorkspaceRow,
  DbWorkspaceTopicRow,
} from '../db/repository';

const BASE_WS: DbWorkspaceRow = {
  id: 'jkssb',
  name: 'JKSSB Junior Assistant',
  is_dated: 1,
  start_date: '2026-12-25',
  exam_date: '2027-11-01',
  pace_weeks: 8,
  emergency_mode: 0,
  taper_days: 10,
  total_questions: 80,
  max_marks: 80,
  pos_mark: 1,
  neg_mark: 0.25,
  target_cutoff: 68,
  typing_benchmark_wpm: 35,
  subjects_json: JSON.stringify(['Computers', 'Maths', 'GK & J&K', 'English']),
};

const TOPICS: DbCanonicalTopicRow[] = [
  { id: 't_strong', title: 'Basic Hardware', subject: 'Computers', yield_marks: 2, est_hours: 1, mastery_status: 'SOLID', skipped: 0, pdf_uri: null, pdf_page: null, diagnostic_band: 'STRENGTH' },
  { id: 't_weak', title: 'MS Excel Formulas', subject: 'Computers', yield_marks: 6, est_hours: 3, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null, diagnostic_band: 'WEAKNESS' },
  { id: 't_speed', title: 'Percentage', subject: 'Maths', yield_marks: 5, est_hours: 2, mastery_status: 'OKAY', skipped: 0, pdf_uri: null, pdf_page: null, diagnostic_band: 'SPEED_GAP' },
  { id: 't_delta', title: 'GIS & Survey', subject: 'Computers', yield_marks: 5, est_hours: 2, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null, diagnostic_band: null },
  { id: 't_skip', title: 'Skipped Topic', subject: 'English', yield_marks: 1, est_hours: 1, mastery_status: 'TODO', skipped: 1, pdf_uri: null, pdf_page: null, diagnostic_band: 'WEAKNESS' },
];

const LINKS: DbWorkspaceTopicRow[] = [
  { workspace_id: 'jkssb', topic_id: 't_strong', is_delta: 0, exam_weight: 1 },
  { workspace_id: 'jkssb', topic_id: 't_weak', is_delta: 0, exam_weight: 1 },
  { workspace_id: 'jkssb', topic_id: 't_speed', is_delta: 0, exam_weight: 1 },
  { workspace_id: 'jkssb', topic_id: 't_skip', is_delta: 0, exam_weight: 1 },
  { workspace_id: 'jkssb_nt', topic_id: 't_strong', is_delta: 0, exam_weight: 1 },
  { workspace_id: 'jkssb_nt', topic_id: 't_weak', is_delta: 0, exam_weight: 1 },
  { workspace_id: 'jkssb_nt', topic_id: 't_delta', is_delta: 1, exam_weight: 1 },
];

describe('Phase 3 — Fixed Core Prep, Maintenance Loop & Shared Mastery', () => {
  it('computes exact calendar day diff including 2026-12-25 -> 2027-11-01 = 311 days', () => {
    expect(getStudyDateDiffDays('2026-12-25', '2027-11-01')).toBe(311);
    expect(getStudyDateDiffDays('2027-11-01', '2026-12-25')).toBe(-311);
    expect(getStudyDateDiffDays('bad-date', '2027-11-01')).toBeNull();
    expect(getStudyDateDiffDays('2027-02-30', '2027-03-01')).toBeNull();
  });

  it('keeps exam date strictly as an optional countdown with taper hint at <=10d', () => {
    expect(buildExamCountdown(null, '2026-12-25')).toEqual({
      daysLeft: null,
      label: 'No exam date set (optional)',
      isPast: false,
      suggestTaper: false,
    });
    expect(buildExamCountdown('2027-01-04', '2026-12-25').suggestTaper).toBe(true);
    expect(buildExamCountdown('2027-11-01', '2026-12-25')).toEqual({
      daysLeft: 311,
      label: '311 days to exam',
      isPast: false,
      suggestTaper: false,
    });
    expect(buildExamCountdown('2026-12-20', '2026-12-25').isPast).toBe(true);
  });

  it('tracks shared canonical mastery across overlapping exams and separates delta topics', () => {
    const nt = computeSharedAndDeltaCounts({
      workspaceId: 'jkssb_nt',
      canonicalTopics: TOPICS,
      workspaceTopics: LINKS,
    });
    expect(nt).toEqual({
      totalLinked: 3,
      doneLinked: 1,
      sharedTotal: 2,
      sharedDone: 1,
      deltaTotal: 1,
      deltaDone: 0,
    });
    // Skipped topic excluded from jkssb counts
    const ja = computeSharedAndDeltaCounts({
      workspaceId: 'jkssb',
      canonicalTopics: TOPICS,
      workspaceTopics: LINKS,
    });
    expect(ja.totalLinked).toBe(3);
    expect(ja.sharedDone).toBe(1);
    expect(ja.deltaTotal).toBe(0);
  });

  it('builds repeatable 7-day Maintenance Loop prioritizing weak topics and daily typing log', () => {
    const week = buildMaintenanceLoopWeek({
      workspace: BASE_WS,
      startDayIndex: 61,
      canonicalTopics: TOPICS,
      workspaceTopics: LINKS,
      weekNumber: 1,
    });
    const days = new Set(week.map((b) => b.day_index));
    expect(days.size).toBe(7);
    // Day 61 starts with WEAKNESS topic
    const day61 = week.filter((b) => b.day_index === 61);
    expect(day61[0].topic_id).toBe('t_weak');
    expect(day61.some((b) => b.title.includes('Quick Grind'))).toBe(true);
    expect(day61.some((b) => b.title === 'Typing practice (log score)')).toBe(true);
    // Day 62 follows with SPEED_GAP topic
    const day62 = week.filter((b) => b.day_index === 62);
    expect(day62[0].topic_id).toBe('t_speed');
    // Day 66 is Saturday blind retest; Day 67 is Sunday full mock + autopsy
    expect(week.filter((b) => b.day_index === 66).some((b) => b.title.toLowerCase().includes('blind mistake retest'))).toBe(true);
    expect(week.filter((b) => b.day_index === 67).some((b) => b.title.includes('Sunday Full Practice Test'))).toBe(true);
  });

  it('omits typing blocks in Maintenance Loop when typing_benchmark_wpm is 0', () => {
    const week = buildMaintenanceLoopWeek({
      workspace: { ...BASE_WS, id: 'jkssb_nt', typing_benchmark_wpm: 0 },
      startDayIndex: 91,
      canonicalTopics: TOPICS,
      workspaceTopics: LINKS,
      weekNumber: 1,
    });
    expect(week.some((b) => b.title.toLowerCase().includes('typing'))).toBe(false);
  });

  it('lifts hardcoded 120d and 62d caps while keeping 6-16 wk plans and DONE/custom blocks intact', () => {
    const doneBlock: DbStudyBlockRow = {
      id: 'done_1',
      workspace_id: 'jkssb',
      day_index: 1,
      topic_id: 't_strong',
      title: 'Finished Block',
      subject: 'Computers',
      mins: 60,
      status: 'DONE',
      completed_at: 1798100000000,
      pushed_from_day: null,
    };
    const customBlock: DbStudyBlockRow = {
      id: 'cust_1',
      workspace_id: 'jkssb',
      day_index: 5,
      topic_id: null,
      title: 'My Custom Session',
      subject: 'Maths',
      mins: 45,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      is_custom: 1,
    };
    const compiled = compileProgressiveCurriculum({
      workspace: BASE_WS,
      canonicalTopics: TOPICS,
      workspaceTopics: LINKS,
      horizonDays: 180,
      existingBlocks: [doneBlock, customBlock],
      preserveDone: true,
      startFromDay: 1,
    });
    expect(Math.max(...compiled.map((b) => b.day_index))).toBe(180);
    expect(compiled.some((b) => b.id === 'done_1' && b.status === 'DONE')).toBe(true);
    expect(compiled.some((b) => b.id === 'cust_1' && b.is_custom === 1)).toBe(true);

    // 6-week plan unchanged (42 days)
    const sixWk = compileProgressiveCurriculum({
      workspace: { ...BASE_WS, pace_weeks: 6 },
      canonicalTopics: TOPICS,
      workspaceTopics: LINKS,
      horizonDays: 42,
      preserveDone: false,
    });
    expect(Math.max(...sixWk.map((b) => b.day_index))).toBe(42);

    // buildAutoRebalanceBlocks does not clamp to day 62
    const reb = buildAutoRebalanceBlocks({
      workspaceId: 'jkssb',
      currentDayIndex: 70,
      topicDiagnostics: [
        {
          canonicalTopicId: 't_weak',
          subject: 'Computers',
          correct: 1,
          wrong: 4,
          unattempted: 0,
          accuracyPct: 20,
          avgSecPerQ: 50,
          band: 'WEAKNESS',
        },
      ],
      topicTitleById: { t_weak: 'MS Excel Formulas' },
    });
    expect(reb[0].day_index).toBe(71);
  });

  it('keeps real 00:00 local midnight rollover by default and supports explicit 04:00 AM rolloverHour', () => {
    const beforeMidnight = new Date(2026, 11, 25, 23, 59, 0).getTime();
    const afterMidnight = new Date(2026, 11, 26, 0, 1, 0).getTime();
    expect(getLogicalStudyDate(beforeMidnight)).toBe('2026-12-25');
    expect(getLogicalStudyDate(afterMidnight)).toBe('2026-12-26');

    const before4am = new Date(2026, 11, 26, 3, 59, 0).getTime();
    const at4am = new Date(2026, 11, 26, 4, 0, 0).getTime();
    expect(getLogicalStudyDate(before4am, 4)).toBe('2026-12-25');
    expect(getLogicalStudyDate(at4am, 4)).toBe('2026-12-26');
  });
});
