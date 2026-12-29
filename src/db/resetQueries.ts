// Pure SQLite reset/erase executors sharing exact production SQL between app & Vitest node:sqlite tests.
export interface SqliteExecDriver {
  runSync: (sql: string, params: Array<string | number | null>) => unknown;
  getFirstSync?: <T>(sql: string, params: Array<string | number | null>) => T | null;
  withTransactionSync: (fn: () => void) => void;
}

const TRANSIENT_PROFILE_PROGRESS_KEYS = [
  'topicStates',
  'manualDayOverrides',
  'activeBatchTopicIds',
  'activeBatchTargetDays',
  'activeBatchStartedAt',
  'activeClassTestMode',
  'lightDayDate',
  'todaySwappedOut',
  'vacationPaused',
  'vacationPausedAt',
  'vacationPausedUntil',
] as const;

/**
 * Strips all progress/transient keys from workspace `profile_json` while preserving
 * identity, role, theme, exam dates, and weekly timetable configuration.
 */
export function stripTransientProfileProgress(
  rawProfileJson: string | null | undefined,
): string {
  if (!rawProfileJson || !rawProfileJson.trim()) return '{}';
  try {
    const parsed = JSON.parse(rawProfileJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return '{}';
    const next: Record<string, unknown> = { ...parsed };
    for (const key of TRANSIENT_PROFILE_PROGRESS_KEYS) {
      delete next[key];
    }
    return JSON.stringify(next);
  } catch {
    return '{}';
  }
}

/**
 * Resets progress for a single workspace using strictly verified schema columns.
 * Never touches study_blocks/study_plans/daily_notes belonging to other workspaces.
 * By default (`preserveSharedStats: true`), preserves cross-workspace drills/typing/telemetry/FSRS/vocab.
 */
export function runResetWorkspaceProgressQueries(
  db: SqliteExecDriver,
  workspaceId: string,
  topicIds: readonly string[],
  options: { preserveSharedStats?: boolean; clearNotes?: boolean; cleanedProfileJson?: string } = {},
): void {
  const preserveSharedStats = options.preserveSharedStats ?? true;
  const clearNotes = options.clearNotes ?? false;
  db.withTransactionSync(() => {
    for (const id of topicIds) {
      db.runSync(
        `UPDATE canonical_topics
         SET subtopics_done_json = '[]',
             mastery_status = 'TODO',
             diagnostic_band = NULL
         WHERE id = ?;`,
        [id],
      );
    }
    db.runSync('DELETE FROM study_blocks WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM study_plans WHERE workspace_id = ?;', [workspaceId]);
    if (clearNotes) {
      db.runSync('DELETE FROM daily_notes WHERE workspace_id = ?;', [workspaceId]);
    }
    db.runSync('DELETE FROM practice_records WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM learning_concepts WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM learning_subtopics WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM weekly_day_cards WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM class_log_state WHERE workspace_id = ?;', [workspaceId]);
    db.runSync(
      `UPDATE course_classes
       SET status = 'PENDING',
           revised = 0,
           completed_at = NULL
       WHERE workspace_id = ?;`,
      [workspaceId],
    );
    db.runSync(
      `DELETE FROM pyq_attempt_items
       WHERE attempt_id IN (SELECT id FROM mock_attempts WHERE workspace_id = ?);`,
      [workspaceId],
    );
    db.runSync('DELETE FROM mock_attempts WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM nursing_internals WHERE workspace_id = ?;', [workspaceId]);
    db.runSync(
      `UPDATE nursing_clinical_logs
       SET skill_lab_done = 0,
           clinical_done = 0,
           status = 'PENDING',
           notes = ''
       WHERE workspace_id = ?;`,
      [workspaceId],
    );
    if (!preserveSharedStats) {
      db.runSync('DELETE FROM telemetry_sessions;', []);
      db.runSync('DELETE FROM drill_sessions;', []);
      db.runSync('DELETE FROM typing_sessions;', []);
      db.runSync('DELETE FROM vocab_daily;', []);
      db.runSync('DELETE FROM fsrs_cards;', []);
    }
    if (options.cleanedProfileJson !== undefined) {
      db.runSync('UPDATE workspaces SET profile_json = ? WHERE id = ?;', [
        options.cleanedProfileJson,
        workspaceId,
      ]);
    } else if (typeof db.getFirstSync === 'function') {
      const wsRow = db.getFirstSync<{ profile_json: string | null }>(
        'SELECT profile_json FROM workspaces WHERE id = ?;',
        [workspaceId],
      );
      if (wsRow) {
        const cleaned = stripTransientProfileProgress(wsRow.profile_json);
        db.runSync('UPDATE workspaces SET profile_json = ? WHERE id = ?;', [
          cleaned,
          workspaceId,
        ]);
      }
    }
  });
}

/**
 * Erases all user data across tables while preserving a pre-erase safety backup in app_prefs.
 */
export function runEraseAllUserDataQueries(
  db: SqliteExecDriver,
  safetyBackupJson: string,
): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM study_blocks;', []);
    db.runSync('DELETE FROM study_plans;', []);
    db.runSync('DELETE FROM daily_notes;', []);
    db.runSync('DELETE FROM practice_records;', []);
    db.runSync('DELETE FROM learning_concepts;', []);
    db.runSync('DELETE FROM learning_subtopics;', []);
    db.runSync('DELETE FROM weekly_day_cards;', []);
    db.runSync('DELETE FROM class_log_state;', []);
    db.runSync('DELETE FROM pyq_attempt_items;', []);
    db.runSync('DELETE FROM mock_attempts;', []);
    db.runSync('DELETE FROM telemetry_sessions;', []);
    db.runSync('DELETE FROM drill_sessions;', []);
    db.runSync('DELETE FROM typing_sessions;', []);
    db.runSync('DELETE FROM vocab_daily;', []);
    db.runSync('DELETE FROM fsrs_cards;', []);
    db.runSync('DELETE FROM cheat_sheets;', []);
    db.runSync('DELETE FROM exam_milestones;', []);
    db.runSync('DELETE FROM nursing_internals;', []);
    db.runSync('DELETE FROM nursing_clinical_logs;', []);
    db.runSync('DELETE FROM course_classes;', []);
    db.runSync('DELETE FROM subject_configs;', []);
    db.runSync('DELETE FROM workspace_topics;', []);
    db.runSync('DELETE FROM canonical_topics;', []);
    db.runSync('DELETE FROM workspaces;', []);
    db.runSync('DELETE FROM blackbook_items;', []);
    db.runSync('DELETE FROM atlas_chapters;', []);
    db.runSync('DELETE FROM pyq_questions;', []);
    db.runSync('DELETE FROM pyq_passages;', []);
    db.runSync('DELETE FROM pyq_packs;', []);
    db.runSync('DELETE FROM search_documents;', []);
    db.runSync('DELETE FROM app_prefs;', []);
    db.runSync(
      'INSERT OR REPLACE INTO app_prefs (key, value) VALUES (?, ?);',
      ['p3_pre_erase_backup_json', safetyBackupJson],
    );
    db.runSync(
      'INSERT OR REPLACE INTO app_prefs (key, value) VALUES (?, ?);',
      ['onboarding_completed', '0'],
    );
  });
}
