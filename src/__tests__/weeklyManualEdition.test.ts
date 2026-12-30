import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  buildSqliteBackupJson,
  executeAtomicRestore,
  parseSqliteBackupJson,
} from '../core/backup/sqliteBackup';
import { parseAndValidateBackupJson } from '../core/backup/portableBackup';
import { getLogicalStudyDate } from '../core/time/studyDate';
import {
  createEmptyMathsHeroLog,
  createEmptyReasoningTopicLog,
  CURATED_REASONING_TOPICS,
  type MathsHeroLog,
  type ReasoningTopicLog,
  type WeeklyCard,
} from '../core/weekly/types';
import {
  JAN_2027_WEEK_PRESETS,
  mergeImportedDayCards,
  parseWeeklyImportJson,
  SAMPLE_WEEK_1_PAYLOAD,
} from '../core/weekly/weeklyImport';
import { runMigrations } from '../db/migrations';
import { runResetWorkspaceProgressQueries } from '../db/resetQueries';
import {
  loadAllClassLogStateRows,
  loadAllWeeklyDayCardRows,
  loadMathsHeroLog,
  loadReasoningTopicLog,
  loadWeeklyCardsForDate,
  loadWeeklyCardsForWorkspace,
  replaceMultipleWeeklyDays,
  replaceWeeklyDayCards,
  saveClassLogState,
  updateWeeklyCardStateInDb,
  upsertWeeklyCard,
} from '../db/weeklyPlannerRepository';
import {
  getIncTopicsForCleanChapter,
  SEM3_CLEAN_CHAPTERS,
  SEM3_EXAM_STAKES,
} from '../seeds/nursing/sem3CleanChapters';
import { INC_BSC_NURSING_SEMESTERS } from '../seeds/nursing/incBscNursingCurriculum';
import { TRI_EXAM_TOPICS } from '../seeds/triExam/triExamSeed';

function createMigratedMemoryDb() {
  const raw = new DatabaseSync(':memory:');
  const adapter = {
    raw,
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
  return adapter;
}

function seedWorkspace(db: ReturnType<typeof createMigratedMemoryDb>, id: string, profile: Record<string, unknown>) {
  db.runSync(
    `INSERT INTO workspaces (id, name, is_dated, start_date, exam_date, pace_weeks, subjects_json, profile_json)
     VALUES (?, ?, 1, '2027-01-01', '2027-04-01', 12, '[]', ?);`,
    [id, id === 'ws_his' ? 'His Prep' : 'Her Prep', JSON.stringify(profile)],
  );
}

describe('Kuon Weekly & Manual Edition — 7 Acceptance Suites', () => {
  it('1. Reset Hygiene clears weekly_day_cards, class_log_state, study_blocks, and transient profile_json while preserving identity/role/examDates/theme', () => {
    const db = createMigratedMemoryDb();
    seedWorkspace(db, 'ws_his', {
      displayName: 'Arjun',
      personalRole: 'his_competitive',
      examDates: { jkbank_ba: '2027-03-10' },
      topicStates: { tri_c_cpu_pipe: { stage: 'LEARNED', minutesLogged: 90 } },
      manualDayOverrides: { '2027-01-01': [] },
      activeBatchTopicIds: ['tri_c_cpu_pipe'],
      activeClassTestMode: { milestoneId: 'ct1' },
      lightDayDate: '2027-01-01',
      todaySwappedOut: ['tri_c_cpu_pipe'],
      vacationPaused: true,
    });
    db.runSync(`INSERT INTO app_prefs (key, value) VALUES ('theme', 'MIDNIGHT');`);
    db.runSync(
      `INSERT INTO canonical_topics (id, title, subject, yield_marks, est_hours, mastery_status, skipped, subtopics_json, subtopics_done_json)
       VALUES ('tri_c_cpu_pipe', 'CPU Execution & Pipelining', 'Computers', 4, 1.5, 'SOLID', 0, '["IR vs PC"]', '["IR vs PC"]');`,
    );
    upsertWeeklyCard(db, {
      id: 'wk_1',
      workspaceId: 'ws_his',
      dateIso: '2027-01-01',
      position: 0,
      subject: 'Computers',
      title: 'CPU Execution & Pipelining',
      mins: 45,
      state: 'DONE',
      pinned: false,
      createdAt: 100,
      updatedAt: 100,
    });
    saveClassLogState<MathsHeroLog>(db, 'ws_his', 'MATHS_HERO', {
      classesDone: 5,
      history: [{ classNumber: 5, dateIso: '2027-01-01', loggedAt: 100 }],
    });

    runResetWorkspaceProgressQueries(db, 'ws_his', ['tri_c_cpu_pipe']);

    expect(loadWeeklyCardsForWorkspace(db, 'ws_his')).toHaveLength(0);
    expect(loadMathsHeroLog(db, 'ws_his')).toEqual(createEmptyMathsHeroLog());
    expect(loadReasoningTopicLog(db, 'ws_his')).toEqual(createEmptyReasoningTopicLog());

    const topic = db.getFirstSync<{ mastery_status: string; subtopics_done_json: string }>(
      `SELECT mastery_status, subtopics_done_json FROM canonical_topics WHERE id = 'tri_c_cpu_pipe';`,
    );
    expect(topic).toEqual({ mastery_status: 'TODO', subtopics_done_json: '[]' });

    const ws = db.getFirstSync<{ profile_json: string }>(
      `SELECT profile_json FROM workspaces WHERE id = 'ws_his';`,
    );
    expect(JSON.parse(ws?.profile_json ?? '{}')).toEqual({
      displayName: 'Arjun',
      personalRole: 'his_competitive',
      examDates: { jkbank_ba: '2027-03-10' },
    });
    expect(
      db.getFirstSync<{ value: string }>(`SELECT value FROM app_prefs WHERE key = 'theme';`)?.value,
    ).toBe('MIDNIGHT');
  });

  it('2. Midnight Date Rollover switches strictly at local 00:00 (not 04:00 AM)', () => {
    const endOfJan1 = new Date(2027, 0, 1, 23, 59, 59).getTime();
    const startOfJan2 = new Date(2027, 0, 2, 0, 0, 1).getTime();
    expect(getLogicalStudyDate(endOfJan1)).toBe('2027-01-01');
    expect(getLogicalStudyDate(startOfJan2)).toBe('2027-01-02');
  });

  it('3. His Class Logs track Maths Hero (Class 1 -> 2 -> Undo -> 1) and Reasoning (pick -> log -> finish)', () => {
    const db = createMigratedMemoryDb();
    seedWorkspace(db, 'ws_his', { personalRole: 'his_competitive' });

    // Maths Hero
    const mh1: MathsHeroLog = { classesDone: 1, history: [{ classNumber: 1, dateIso: '2027-01-01', loggedAt: 1 }] };
    saveClassLogState(db, 'ws_his', 'MATHS_HERO', mh1);
    const mh2: MathsHeroLog = {
      classesDone: 2,
      history: [...mh1.history, { classNumber: 2, dateIso: '2027-01-02', loggedAt: 2 }],
    };
    saveClassLogState(db, 'ws_his', 'MATHS_HERO', mh2);
    expect(loadMathsHeroLog(db, 'ws_his').classesDone).toBe(2);
    // Undo
    saveClassLogState(db, 'ws_his', 'MATHS_HERO', mh1);
    expect(loadMathsHeroLog(db, 'ws_his').classesDone).toBe(1);

    // Reasoning
    const rs1: ReasoningTopicLog = {
      activeTopicId: 'rs_syllogism',
      activeTopicTitle: 'Syllogism',
      activeClassesDone: 2,
      completedTopics: [],
      history: [
        { topicId: 'rs_syllogism', topicTitle: 'Syllogism', classNumber: 1, dateIso: '2027-01-01', loggedAt: 1 },
        { topicId: 'rs_syllogism', topicTitle: 'Syllogism', classNumber: 2, dateIso: '2027-01-02', loggedAt: 2 },
      ],
    };
    saveClassLogState(db, 'ws_his', 'REASONING_YT', rs1);
    expect(loadReasoningTopicLog(db, 'ws_his').activeTopicTitle).toBe('Syllogism');

    // Finish topic
    const rsDone: ReasoningTopicLog = {
      ...rs1,
      activeTopicId: null,
      activeTopicTitle: null,
      activeClassesDone: 0,
      completedTopics: [
        { topicId: 'rs_syllogism', topicTitle: 'Syllogism', classesDone: 2, finishedOn: '2027-01-02' },
      ],
    };
    saveClassLogState(db, 'ws_his', 'REASONING_YT', rsDone);
    const loaded = loadReasoningTopicLog(db, 'ws_his');
    expect(loaded.activeTopicId).toBeNull();
    expect(loaded.completedTopics).toHaveLength(1);
    expect(loaded.completedTopics[0].topicTitle).toBe('Syllogism');
  });

  it('4. Weekly Import creates 7 days / 14 cards, state updates freeze position, keepDone preserves Done cards', () => {
    const db = createMigratedMemoryDb();
    seedWorkspace(db, 'ws_his', { personalRole: 'his_competitive' });

    const parsed = parseWeeklyImportJson(JSON.stringify(SAMPLE_WEEK_1_PAYLOAD));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.dayCount).toBe(7);
    expect(parsed.cardCount).toBe(14);

    const daysMap: Record<string, WeeklyCard[]> = {};
    for (const [dateIso, inputs] of Object.entries(parsed.payload.days)) {
      daysMap[dateIso] = mergeImportedDayCards([], inputs, {
        workspaceId: 'ws_his',
        dateIso,
        keepDone: true,
        now: 1000,
        idFactory: (i) => `imp_${dateIso}_${i}`,
      });
    }
    replaceMultipleWeeklyDays(db, 'ws_his', daysMap);

    const jan1 = loadWeeklyCardsForDate(db, 'ws_his', '2027-01-01');
    expect(jan1).toHaveLength(2);
    expect(jan1[0].position).toBe(0);
    expect(jan1[1].position).toBe(1);

    // Mark card 0 DONE — order must stay frozen
    updateWeeklyCardStateInDb(db, jan1[0].id, 'ws_his', 'DONE', 'snap_2027-01-01_0', 2000);
    const afterDone = loadWeeklyCardsForDate(db, 'ws_his', '2027-01-01');
    expect(afterDone.map((c) => [c.id, c.position, c.state])).toEqual([
      [jan1[0].id, 0, 'DONE'],
      [jan1[1].id, 1, 'PENDING'],
    ]);

    // Re-import with keepDone = true preserves DONE card
    const merged = mergeImportedDayCards(afterDone, parsed.payload.days['2027-01-01'], {
      workspaceId: 'ws_his',
      dateIso: '2027-01-01',
      keepDone: true,
      now: 3000,
      idFactory: (i) => `reimp_${i}`,
    });
    expect(merged[0].state).toBe('DONE');
    expect(merged[0].title).toBe('CPU Execution & Pipelining');
    expect(merged).toHaveLength(2);
  });

  it('5. Zero Topic Leak Guard: curated seed counts match spec and sample week has zero Maths/Reasoning cards', () => {
    const countBySub = new Map<string, number>();
    for (const t of TRI_EXAM_TOPICS) {
      countBySub.set(t.subject, (countBySub.get(t.subject) ?? 0) + 1);
    }
    expect(TRI_EXAM_TOPICS).toHaveLength(226);
    expect(countBySub.get('Computers')).toBe(34);
    expect(countBySub.get('English')).toBe(29);
    expect(countBySub.get('GA & J&K UT')).toBe(87);
    expect(countBySub.get('Reasoning')).toBe(34);
    expect(countBySub.get('Quant & Maths')).toBe(42);

    // Sample Week 1 never puts Maths or Reasoning topic cards on Today/Plan
    for (const cards of Object.values(SAMPLE_WEEK_1_PAYLOAD.days)) {
      for (const c of cards) {
        expect(c.subject.toLowerCase()).not.toContain('math');
        expect(c.subject.toLowerCase()).not.toContain('reas');
      }
    }

    // Reasoning picker matches the exact 34 curated Reasoning atomic subtopics
    expect(CURATED_REASONING_TOPICS).toHaveLength(34);
    const seedReasonIds = new Set(
      TRI_EXAM_TOPICS.filter((t) => t.subject === 'Reasoning').map((t) => t.id),
    );
    for (const p of CURATED_REASONING_TOPICS) {
      expect(seedReasonIds.has(p.id)).toBe(true);
    }
  });

  it('6. Her Manual Plan Builder persists 2 Sem 3 chapters + 1 custom task, supports reorder, copy-day, and remove', () => {
    const db = createMigratedMemoryDb();
    seedWorkspace(db, 'ws_her', { personalRole: 'her_nursing', nursingSemester: 3 });

    expect(SEM3_EXAM_STAKES).toHaveLength(4);
    expect(SEM3_CLEAN_CHAPTERS.length).toBeGreaterThanOrEqual(30);

    const ch1 = SEM3_CLEAN_CHAPTERS[0];
    const ch2 = SEM3_CLEAN_CHAPTERS[1];
    const dayCards: WeeklyCard[] = [
      {
        id: 'her_1',
        workspaceId: 'ws_her',
        dateIso: '2027-01-01',
        position: 0,
        subject: ch1.subjectShort,
        title: ch1.title,
        mins: 45,
        topicId: ch1.id,
        state: 'PENDING',
        pinned: false,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'her_2',
        workspaceId: 'ws_her',
        dateIso: '2027-01-01',
        position: 1,
        subject: ch2.subjectShort,
        title: ch2.title,
        mins: 45,
        topicId: ch2.id,
        state: 'PENDING',
        pinned: false,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 'her_3',
        workspaceId: 'ws_her',
        dateIso: '2027-01-01',
        position: 2,
        subject: 'College / General',
        title: 'College care plan',
        mins: 30,
        state: 'PENDING',
        pinned: false,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    replaceWeeklyDayCards(db, 'ws_her', '2027-01-01', dayCards);

    // Reorder: move card 2 to position 0
    const reordered = [dayCards[2], dayCards[0], dayCards[1]];
    replaceWeeklyDayCards(db, 'ws_her', '2027-01-01', reordered);
    expect(loadWeeklyCardsForDate(db, 'ws_her', '2027-01-01').map((c) => c.title)).toEqual([
      'College care plan',
      ch1.title,
      ch2.title,
    ]);

    // Copy to Jan 2
    replaceWeeklyDayCards(
      db,
      'ws_her',
      '2027-01-02',
      reordered.map((c, i) => ({ ...c, id: `her_cp_${i}`, dateIso: '2027-01-02', position: i })),
    );
    expect(loadWeeklyCardsForDate(db, 'ws_her', '2027-01-02')).toHaveLength(3);

    // Remove 1 card on Jan 1
    replaceWeeklyDayCards(db, 'ws_her', '2027-01-01', [reordered[0], reordered[2]]);
    expect(loadWeeklyCardsForDate(db, 'ws_her', '2027-01-01')).toHaveLength(2);
  });

  it('7. Backup & Restore round-trips weekly_day_cards and class_log_state, and restores pre-v16 backups cleanly', () => {
    const db = createMigratedMemoryDb();
    seedWorkspace(db, 'ws_his', { personalRole: 'his_competitive' });
    upsertWeeklyCard(db, {
      id: 'bk_c1',
      workspaceId: 'ws_his',
      dateIso: '2027-01-01',
      position: 0,
      subject: 'Computers',
      title: 'CPU Execution & Pipelining',
      mins: 45,
      state: 'DONE',
      pinned: false,
      createdAt: 100,
      updatedAt: 200,
    });
    saveClassLogState<MathsHeroLog>(db, 'ws_his', 'MATHS_HERO', {
      classesDone: 7,
      history: [{ classNumber: 7, dateIso: '2027-01-01', loggedAt: 200 }],
    });

    const json = buildSqliteBackupJson({
      workspaces: db.getAllSync('SELECT * FROM workspaces;'),
      canonicalTopics: [],
      workspaceTopics: [],
      studyBlocks: [],
      vocabDaily: [],
      cheatSheets: [],
      fsrsCards: [],
      mockAttempts: [],
      typingSessions: [],
      telemetrySessions: [],
      subjectConfigs: [],
      courseClasses: [],
      pyqPacks: [],
      pyqPassages: [],
      pyqQuestions: [],
      pyqAttemptItems: [],
      blackbookProgress: [],
      weeklyDayCards: loadAllWeeklyDayCardRows(db),
      classLogStates: loadAllClassLogStateRows(db),
      userPrefs: { theme: 'MIDNIGHT', haptics_enabled: '1', personal_role: 'his_competitive' },
    });

    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const freshDb = createMigratedMemoryDb();
    executeAtomicRestore(freshDb, parsed.data);

    expect(loadWeeklyCardsForWorkspace(freshDb, 'ws_his')).toHaveLength(1);
    expect(loadMathsHeroLog(freshDb, 'ws_his').classesDone).toBe(7);

    // Pre-v16 sqliteBackup restore without weeklyDayCards / classLogStates succeeds
    const preV16Obj = JSON.parse(json) as { snapshot: Record<string, unknown> };
    delete preV16Obj.snapshot.weeklyDayCards;
    delete preV16Obj.snapshot.classLogStates;
    const preV16Parsed = parseSqliteBackupJson(JSON.stringify(preV16Obj));
    expect(preV16Parsed.ok).toBe(true);
    if (preV16Parsed.ok) {
      expect(preV16Parsed.data.weeklyDayCards).toEqual([]);
      expect(preV16Parsed.data.classLogStates).toEqual([]);
    }

    // Pre-v16 portableBackup restore without weeklyDayCards / classLogStates succeeds
    const portable = parseAndValidateBackupJson(
      JSON.stringify({
        schemaVersion: 1,
        exportedAtIso: '2026-12-28T00:00:00.000Z',
        appName: 'Kuon',
        core: {
          activeProfileId: 'ws_his',
          theme: 'DARK',
          profiles: [{ id: 'ws_his' }],
          sections: [],
          canonicalTopics: {},
          bindings: [],
          daySlots: [],
          tasks: [],
          revisions: [],
        },
        logs: {
          sessions: [],
          mocks: [],
          typingRuns: [],
          mistakes: [],
          vocabCards: [],
          dailyVocab: {},
        },
      }),
    );
    expect(portable.ok).toBe(true);
    if (portable.ok) {
      expect(portable.data.weeklyDayCards).toEqual([]);
      expect(portable.data.classLogStates).toEqual([]);
    }
  });

  it('8. JAN_2027_WEEK_PRESETS validate cleanly (31 days, 62 blocks, zero Maths/Reasoning) and preserve corrected facts', () => {
    expect(JAN_2027_WEEK_PRESETS).toHaveLength(5);
    const seenDates = new Set<string>();
    let totalBlocks = 0;

    for (const preset of JAN_2027_WEEK_PRESETS) {
      const parsed = parseWeeklyImportJson(JSON.stringify(preset.payload));
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;
      for (const [dateIso, cards] of Object.entries(parsed.payload.days)) {
        seenDates.add(dateIso);
        totalBlocks += cards.length;
        for (const c of cards) {
          expect(c.subject.toLowerCase()).not.toContain('math');
          expect(c.subject.toLowerCase()).not.toContain('reas');
        }
      }
    }

    expect(seenDates.size).toBe(31);
    expect(totalBlocks).toBe(62);

    const rivers = TRI_EXAM_TOPICS.find((t) => t.id === 'tri_g_jk_rivers_only');
    const ant = TRI_EXAM_TOPICS.find((t) => t.id === 'tri_e_ant');
    const bhairowal = TRI_EXAM_TOPICS.find((t) => t.id === 'tri_g_jk_bhairowal');
    expect(rivers?.beyondSyllabusNote).toContain('Asikni');
    expect(ant?.beyondSyllabusNote).toContain('≠ Frugal');
    expect(bhairowal?.beyondSyllabusNote).toContain('ratified 26 Dec');
  });

  it('9. SEM3_CLEAN_CHAPTERS covers all 37 official INC Sem 3 units 1:1 with non-empty official topics', () => {
    const sem3 = INC_BSC_NURSING_SEMESTERS.find((s) => s.semester === 3);
    expect(sem3).toBeDefined();
    if (!sem3) return;

    const officialUnits = new Set<string>();
    for (const course of sem3.courses) {
      for (const unit of course.units) {
        officialUnits.add(`${course.courseCode}::${unit.unitNumber}`);
      }
    }
    expect(officialUnits.size).toBe(37);

    const mappedUnits = new Set<string>();
    const seenIds = new Set<string>();
    for (const ch of SEM3_CLEAN_CHAPTERS) {
      expect(seenIds.has(ch.id)).toBe(false);
      seenIds.add(ch.id);
      const key = `${ch.courseCode}::${ch.incUnitNumber}`;
      expect(officialUnits.has(key)).toBe(true);
      mappedUnits.add(key);
      const incTopics = getIncTopicsForCleanChapter(ch);
      expect(incTopics.length).toBeGreaterThan(0);
    }
    expect(mappedUnits.size).toBe(37);
  });
});
