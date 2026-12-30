import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  buildSqliteBackupJson,
  executeAtomicRestore,
  parseSqliteBackupJson,
  USER_PREF_KEYS,
} from '../core/backup/sqliteBackup';
import {
  buildHerSemesterCatalog,
  buildHisSelfStudyCatalog,
  countExpandedSpreadBlocks,
} from '../core/catalog/personalCatalog';
import {
  computeLiveSyllabusMerge,
  isNewerSemver,
  LIVE_SYNC_PREF_KEYS,
  parsePrivateNotesPackJson,
  parsePublicLivePackJson,
  resolveHerNotesWithLivePack,
} from '../core/liveSync/liveSyncEngine';
import { runMigrations } from '../db/migrations';
import {
  findLegacyS3cUnitContext,
  getNursingCourseStake,
  upgradeLegacyS3cMilestoneIds,
} from '../seeds/nursing/nursingIdBridge';
import { SEM3_CLEAN_CHAPTERS } from '../seeds/nursing/sem3CleanChapters';
import { TRI_EXAM_TOPICS } from '../seeds/triExam/triExamSeed';

function createMigratedDb() {
  const raw = new DatabaseSync(':memory:');
  const driver = {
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
      } catch (e) {
        raw.exec('ROLLBACK;');
        throw e;
      }
    },
  };
  runMigrations(driver as never);
  return driver;
}

describe('Living subtopics, exam targeting, custom topics & zero-server live sync', () => {
  it('builds clean dynamic INC subtopic catalogs across Sem 1, Sem 3, and Sem 4 with zero raw PDF prefixes', () => {
    for (const sem of [1, 3, 4] as const) {
      const cat = buildHerSemesterCatalog(sem, []);
      expect(cat.length).toBeGreaterThanOrEqual(4);
      for (const course of cat) {
        for (const unit of course.units) {
          expect(unit.unitTitle).not.toMatch(/^Sec [AB]\s*[·\-–:]/i);
          expect(unit.unitTitle).not.toMatch(/\(\+?\s*BCLS\s+Module\)/i);
          for (const item of unit.items) {
            expect(item.id.startsWith(`inc_s${sem}_`)).toBe(true);
            expect(item.note).toBe(`Unit ${unit.unitNumber} · ${unit.unitTitle}`);
            expect(item.title).not.toMatch(/^Sec [AB]\s*[·\-–:]/i);
          }
        }
      }
    }
    const sem3Total = buildHerSemesterCatalog(3, []).reduce(
      (sum, c) => sum + c.units.reduce((us, u) => us + u.items.length, 0),
      0,
    );
    expect(sem3Total).toBe(310);
    expect(getNursingCourseStake(4, 'PHAR (II) 205')?.stakePill).toBe('75M Univ');
  });

  it('upgrades legacy s3c_* Class Test IDs to official inc_s3_* atomic IDs and returns unit context', () => {
    const ch = SEM3_CLEAN_CHAPTERS[0];
    const up = upgradeLegacyS3cMilestoneIds([ch.id]);
    expect(up.changed).toBe(true);
    expect(up.nextIds.length).toBeGreaterThan(0);
    expect(up.nextIds.every((id) => id.startsWith('inc_s3_'))).toBe(true);
    expect(findLegacyS3cUnitContext(ch.id)).toContain('Unit');

    const already = upgradeLegacyS3cMilestoneIds(up.nextIds);
    expect(already.changed).toBe(false);
  });

  it('includes JKP SI Advance Maths (10) on ALL and SI only, and never leaks Maths Hero or Reasoning cards', () => {
    const allItems = buildHisSelfStudyCatalog({ examFilter: 'ALL' }).flatMap((g) => g.items);
    const siItems = buildHisSelfStudyCatalog({ examFilter: 'jkpsi' }).flatMap((g) => g.items);
    const baItems = buildHisSelfStudyCatalog({ examFilter: 'jkbank_ba' }).flatMap((g) => g.items);
    const jaItems = buildHisSelfStudyCatalog({ examFilter: 'jkssb_ja' }).flatMap((g) => g.items);
    const coItems = buildHisSelfStudyCatalog({ examFilter: 'jkp_constable' }).flatMap((g) => g.items);

    const siAdvCount = (list: typeof allItems) => list.filter((it) => it.isSiAdv).length;
    expect(siAdvCount(allItems)).toBe(17);
    expect(siAdvCount(siItems)).toBe(17);
    expect(siAdvCount(baItems)).toBe(0);
    expect(siAdvCount(jaItems)).toBe(0);
    expect(siAdvCount(coItems)).toBe(0);

    const coveredIds = new Set(
      TRI_EXAM_TOPICS.filter((tp) => tp.mathsHeroStatus === 'COVERED').map((tp) => tp.id),
    );
    expect(allItems.some((it) => coveredIds.has(it.id))).toBe(false);
    expect(allItems.some((it) => it.subject === 'Reasoning')).toBe(false);
  });

  it('counts expanded multi-block study sessions accurately for PlanTargetSheet overflow checks', () => {
    const total = countExpandedSpreadBlocks([
      { id: 'a', subject: 'Computers', title: 'Excel', mins: 45, blocks: 3 },
      { id: 'b', subject: 'English', title: 'Tenses', mins: 45, blocks: 2 },
      { id: 'c', subject: 'GA & J&K UT', title: 'Rivers', mins: 45, blocks: 1 },
    ]);
    expect(total).toBe(6);
  });

  it('merges inline custom topics into Her matching unit and His subject catalog safely', () => {
    const customHer = {
      id: 'cust_her_s3_abc',
      title: 'Ward Round Case: Asthma',
      subject: 'AHN-I',
      est_hours: 0.75,
      mastery_status: 'TODO',
      pyq_frequency_label: 'Unit 4 · Respiratory',
      trap_2026_note: 'Check peak flow chart',
      course_guidance: 'SEM 3',
      is_custom: 1,
    };
    const herCat = buildHerSemesterCatalog(3, [customHer]);
    const ahn = herCat.find((c) => c.subjectShort === 'AHN-I')!;
    const u4 = ahn.units.find((u) => u.unitNumber === 4)!;
    expect(u4.items.some((it) => it.id === 'cust_her_s3_abc' && it.isCustom)).toBe(true);

    // Semester isolation: Sem 3 custom topic must NOT leak into Sem 4
    const sem4Ids = buildHerSemesterCatalog(4, [customHer]).flatMap((c) =>
      c.units.flatMap((u) => u.items.map((it) => it.id)),
    );
    expect(sem4Ids).not.toContain('cust_her_s3_abc');

    const customHis = {
      id: 'cust_his_xyz',
      title: 'Extra Banking Term',
      subject: 'English',
      est_hours: 0.5,
      mastery_status: 'TODO',
      pyq_frequency_label: 'Daily Skills',
      trap_2026_note: 'Idioms check',
      course_guidance: 'jkbank_ba',
      is_custom: 1,
    };
    const baIds = buildHisSelfStudyCatalog({ examFilter: 'jkbank_ba', canonicalTopics: [customHis] })
      .flatMap((g) => g.items.map((i) => i.id));
    const siIds = buildHisSelfStudyCatalog({ examFilter: 'jkpsi', canonicalTopics: [customHis] })
      .flatMap((g) => g.items.map((i) => i.id));
    expect(baIds).toContain('cust_his_xyz');
    expect(siIds).not.toContain('cust_his_xyz');
  });

  it('never duplicates seeded Nursing atomic topics even if legacy rows carry is_custom: 1', () => {
    const baseHer = buildHerSemesterCatalog(3, []);
    const allBaseIds = baseHer.flatMap((c) => c.units.flatMap((u) => u.items.map((it) => it.id)));
    const firstItem = baseHer[0].units[0].items[0];
    const poisonedLegacyRow = {
      id: firstItem.id,
      title: firstItem.title,
      subject: firstItem.subject,
      est_hours: 0.5,
      mastery_status: 'TODO',
      pyq_frequency_label: firstItem.meta,
      trap_2026_note: null,
      course_guidance: baseHer[0].paperLabel,
      is_custom: 1,
    };
    const afterPoison = buildHerSemesterCatalog(3, [poisonedLegacyRow]);
    const allAfterIds = afterPoison.flatMap((c) => c.units.flatMap((u) => u.items.map((it) => it.id)));
    expect(allAfterIds).toHaveLength(allBaseIds.length);
    expect(new Set(allAfterIds).size).toBe(allBaseIds.length);
  });

  it('validates live sync packs, rejects hostile/http URLs, and merges syllabus additively without overwriting SOLID or customized rows', () => {
    expect(parsePublicLivePackJson('{bad').ok).toBe(false);
    expect(
      parsePublicLivePackJson(
        JSON.stringify({
          packVersion: 2,
          updatedAtIso: '2027-01-10',
          latestRelease: { version: '1.2.0', apkUrl: 'http://insecure.example/app.apk' },
        }),
      ).ok,
    ).toBe(false);

    const valid = parsePublicLivePackJson(
      JSON.stringify({
        packVersion: 2,
        updatedAtIso: '2027-01-10',
        latestRelease: { version: '1.2.0', apkUrl: 'https://github.com/mysticai11/Prep-AI/releases/latest' },
        syllabusUpdates: [
          {
            id: 'live_new_1',
            mode: 'his',
            subject: 'GA & J&K UT',
            moduleOrUnit: 'India GK',
            title: 'Union Budget 2027',
            note: 'Fiscal deficit & schemes',
            exams: ['jkssb_ja', 'jkpsi'],
          },
          {
            id: 'existing_solid',
            mode: 'his',
            subject: 'English',
            moduleOrUnit: 'Grammar',
            title: 'Tenses',
            note: 'New trap note',
          },
        ],
      }),
    );
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const merged = computeLiveSyllabusMerge(
      [
        {
          id: 'existing_solid',
          title: 'Tenses',
          subject: 'English',
          yield_marks: 2,
          est_hours: 1,
          mastery_status: 'SOLID',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: '[]',
          subtopics_done_json: '[]',
          pyq_frequency_label: 'Grammar',
          trap_2026_note: 'Old note',
          course_guidance: null,
          is_custom: 0,
          is_customized: 1,
          is_high_yield: 1,
          priority_order: 1,
        },
      ],
      valid.data.syllabusUpdates ?? [],
      false,
      3,
    );
    expect(merged.toInsert.map((r) => r.id)).toEqual(['live_new_1']);
    expect(merged.toRefreshNotes).toHaveLength(0); // customized SOLID row untouched
  });

  it('pins forDateIso private notes, flags unseen notes, compares semver, and round-trips live_sync_* prefs in backup', () => {
    const parsedNotes = parsePrivateNotesPackJson(
      JSON.stringify({
        notes: [
          { id: 'n_exam', text: 'You got this today.', forDateIso: '2027-01-14' },
          { id: 'n_gen', text: 'Drink water!' },
        ],
      }),
    );
    expect(parsedNotes.ok).toBe(true);
    if (!parsedNotes.ok) return;

    const resolved = resolveHerNotesWithLivePack(
      ['Seed 1', 'Seed 2'],
      parsedNotes.data.notes,
      '2027-01-14',
      new Set(['n_gen']),
      0,
    );
    expect(resolved.items[0].id).toBe('n_exam');
    expect(resolved.items[0].isPinnedToday).toBe(true);
    expect(resolved.featuredIndex).toBe(0);
    expect(resolved.hasUnseenNote).toBe(true);
    expect(resolved.unseenIds).toEqual(['n_exam']);

    expect(isNewerSemver('1.2.0', '1.1.0')).toBe(true);
    expect(isNewerSemver('v2.0.0', '1.9.9')).toBe(true);
    expect(isNewerSemver('1.1.0', '1.1.0')).toBe(false);
    expect(isNewerSemver('1.0.9', '1.1.0')).toBe(false);

    for (const key of Object.values(LIVE_SYNC_PREF_KEYS)) {
      expect(USER_PREF_KEYS).toContain(key);
    }

    const db = createMigratedDb();
    db.runSync(
      `INSERT INTO workspaces (id, name, is_dated, start_date, exam_date, pace_weeks, subjects_json, profile_json)
       VALUES ('ws_his', 'My Prep', 1, '2027-01-01', '2027-04-01', 12, '[]', '{}');`,
    );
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
      userPrefs: {
        live_sync_private_notes_url: 'https://gist.githubusercontent.com/u/x/raw',
        live_sync_seen_note_ids_json: '["n_exam"]',
      },
    });
    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    executeAtomicRestore(db as never, parsed.data);
    const savedUrl = db.getFirstSync<{ value: string }>(
      `SELECT value FROM app_prefs WHERE key = 'live_sync_private_notes_url';`,
    );
    expect(savedUrl?.value).toBe('https://gist.githubusercontent.com/u/x/raw');
  });
});
