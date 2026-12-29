import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  extractMinutesFromClause,
  levenshtein,
  parseDailyNoteIntoProposals,
  splitNoteIntoClauses,
} from '../core/dailyNotesEngine';
import { runMigrations } from '../db/migrations';
import { runEraseAllUserDataQueries, runResetWorkspaceProgressQueries } from '../db/resetQueries';
import type { DbStudyBlockRow } from '../db/repository';

const topics = [
  {
    id: 't_reas_syll',
    title: 'Syllogism (Venn & Possibility)',
    subject: 'Reasoning',
    mastery_status: 'TODO' as const,
    subtopics_json: JSON.stringify(['All/Some', 'Either-Or', 'Possibility cases']),
  },
  {
    id: 't_comp_office',
    title: 'MS Word Track Changes & Mail Merge',
    subject: 'Computers',
    mastery_status: 'SOLID' as const,
    subtopics_json: JSON.stringify(['Track Changes', 'Mail Merge fields', 'Slide Master']),
  },
  {
    id: 't_math_di',
    title: 'Data Interpretation (Table, Bar & Pie)',
    subject: 'Quant & Maths',
    mastery_status: 'TODO' as const,
    subtopics_json: JSON.stringify(['Table DI', 'Caselet DI']),
  },
];

const todayBlocks: DbStudyBlockRow[] = [
  {
    id: 'b_syll',
    workspace_id: 'tri_exam_hybrid',
    day_index: 3,
    topic_id: 't_reas_syll',
    title: 'Syllogism',
    subject: 'Reasoning',
    mins: 45,
    status: 'PENDING',
    completed_at: null,
    pushed_from_day: null,
  },
  {
    id: 'b_u1',
    workspace_id: 'tri_exam_hybrid',
    day_index: 3,
    topic_id: 't_other1',
    title: 'Puzzles',
    subject: 'Reasoning',
    mins: 45,
    status: 'PENDING',
    completed_at: null,
    pushed_from_day: null,
  },
  {
    id: 'b_u2',
    workspace_id: 'tri_exam_hybrid',
    day_index: 3,
    topic_id: 't_other2',
    title: 'Active Passive Voice',
    subject: 'English',
    mins: 45,
    status: 'PENDING',
    completed_at: null,
    pushed_from_day: null,
  },
];

describe('dailyNotesEngine.ts — typo-tolerant offline parsing', () => {
  it('computes bounded Levenshtein distance accurately', () => {
    expect(levenshtein('syllogism', 'sylogism')).toBe(1);
    expect(levenshtein('struggled', 'strugld')).toBe(2);
    expect(levenshtein('computer', 'banana', 2)).toBeGreaterThan(2);
  });

  it('extracts durations from messy shorthand and preserves decimal hours while splitting clauses', () => {
    expect(extractMinutesFromClause('did 1.5hr maths')).toBe(90);
    expect(extractMinutesFromClause('studied 1h 30m')).toBe(90);
    expect(extractMinutesFromClause('~45mins revision')).toBe(45);
    expect(extractMinutesFromClause('read 2 hours')).toBe(120);

    const clauses = splitNoteIntoClauses('did 1.5hr sylogism watched mh14 1h strugld with mail merge');
    expect(clauses.length).toBeGreaterThanOrEqual(3);
  });

  it('handles typos, run-on ugly text, abbreviations, done-but-weak contradictions, extra topics, and untouched recommendation', () => {
    const res = parseDailyNoteIntoProposals({
      text: 'did 2 hrs sylogism watched mh14 1h strugld with mail merge read new banking act 2026 20 min',
      topics,
      todayBlocks,
      subjects: ['Quant & Maths', 'Reasoning', 'Computers', 'English', 'GA & J&K UT'],
      mathsHeroEnabled: true,
      dayIndex: 3,
    });

    // Matched typo'd "sylogism" -> Syllogism
    expect(res.proposals.some((p) => p.kind === 'COMPLETE_TOPIC' && p.topicId === 't_reas_syll')).toBe(true);
    // Detected mh14 -> Maths Hero Class 14
    expect(res.proposals.some((p) => p.kind === 'MARK_MH_CLASS' && p.classNumber === 14)).toBe(true);
    // Caught DONE_BUT_WEAK contradiction on SOLID "MS Word Track Changes & Mail Merge"
    expect(res.contradictions.some((c) => c.kind === 'DONE_BUT_WEAK' && c.topicId === 't_comp_office')).toBe(true);
    // Caught PLANNED_MISMATCH (45m planned vs 120m note)
    expect(res.contradictions.some((c) => c.kind === 'PLANNED_MISMATCH' && c.topicId === 't_reas_syll')).toBe(true);
    // Offered extra unlisted topic (unchecked by default)
    const extra = res.proposals.find((p) => p.kind === 'ADD_EXTRA_TOPIC');
    expect(extra).toBeDefined();
    expect(extra?.defaultChecked).toBe(false);
    // Recommended pushing 2 untouched planned blocks
    expect(res.recommendations.some((r) => r.kind === 'PUSH_UNTOUCHED')).toBe(true);
  });

  it('expands DI shorthand and detects Hinglish skipped/partial intents', () => {
    const res = parseDailyNoteIntoProposals({
      text: 'half di done; skipt active passive',
      topics,
      todayBlocks,
      subjects: ['Quant & Maths', 'English'],
      dayIndex: 3,
    });
    expect(res.proposals.some((p) => p.kind === 'PARTIAL_TOPIC' && p.topicId === 't_math_di')).toBe(true);
    expect(res.recommendations.some((r) => r.kind === 'CONTINUE_TOMORROW')).toBe(true);
  });

  it('migrates daily_notes cleanly (v14), preserves them on workspace reset, and clears on erase or opt-in', () => {
    const raw = new DatabaseSync(':memory:');
    const adapter = {
      execSync: (sql: string) => raw.exec(sql),
      runSync: (sql: string, params: Array<string | number | null> = []) =>
        raw.prepare(sql).run(...params),
      getAllSync: <T>(sql: string, params: Array<string | number | null> = []): T[] =>
        raw.prepare(sql).all(...params) as T[],
      getFirstSync: <T>(sql: string, params: Array<string | number | null> = []): T | null =>
        (raw.prepare(sql).get(...params) as T | undefined) ?? null,
      withTransactionSync: (fn: () => void) => {
        raw.exec('BEGIN IMMEDIATE;');
        try {
          fn();
          raw.exec('COMMIT;');
        } catch (err) {
          raw.exec('ROLLBACK;');
          throw err;
        }
      },
    };
    runMigrations(adapter as unknown as Parameters<typeof runMigrations>[0]);
    adapter.runSync(
      `INSERT INTO daily_notes (id, workspace_id, day_index, date_iso, body, applied_summary, updated_at)
       VALUES ('n1', 'ws_1', 1, '2026-12-27', 'did syllogism', '1 logged', 100),
              ('n2', 'ws_2', 1, '2026-12-27', 'other ws', null, 100);`,
    );
    // Default workspace reset keeps personal daily_notes safe
    runResetWorkspaceProgressQueries(adapter, 'ws_1', []);
    expect(adapter.getAllSync(`SELECT id FROM daily_notes WHERE workspace_id = 'ws_1';`)).toHaveLength(1);
    expect(adapter.getAllSync(`SELECT id FROM daily_notes WHERE workspace_id = 'ws_2';`)).toHaveLength(1);

    // Explicit clearNotes removes only that workspace's notes
    runResetWorkspaceProgressQueries(adapter, 'ws_1', [], { clearNotes: true });
    expect(adapter.getAllSync(`SELECT id FROM daily_notes WHERE workspace_id = 'ws_1';`)).toHaveLength(0);
    expect(adapter.getAllSync(`SELECT id FROM daily_notes WHERE workspace_id = 'ws_2';`)).toHaveLength(1);

    // Factory reset / erase clears everything
    runEraseAllUserDataQueries(adapter, '{}');
    expect(adapter.getAllSync('SELECT id FROM daily_notes;')).toHaveLength(0);
  });
});
