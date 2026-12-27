// Shared typed SQLite repository for Syllabus Intelligence (v15).
// Pure SQLite driver interface so app runtime (expo-sqlite) and Vitest (node:sqlite) run exact same SQL.
import type {
  DbLearningConceptRow,
  DbLearningSubtopicRow,
  DbPracticeRecordRow,
} from '../core/syllabusIntelligence/types';

export interface SqliteLearningDriver {
  getAllSync: <T>(sql: string, params: Array<string | number | null>) => T[];
  getFirstSync: <T>(sql: string, params: Array<string | number | null>) => T | null;
  runSync: (sql: string, params: Array<string | number | null>) => unknown;
  withTransactionSync: (fn: () => void) => void;
}

export function loadLearningSubtopics(
  db: SqliteLearningDriver,
  workspaceId?: string,
): DbLearningSubtopicRow[] {
  if (workspaceId) {
    return db.getAllSync<DbLearningSubtopicRow>(
      `SELECT * FROM learning_subtopics
       WHERE workspace_id = ?
       ORDER BY syllabus_point_id ASC, order_index ASC, created_at ASC;`,
      [workspaceId],
    );
  }
  return db.getAllSync<DbLearningSubtopicRow>(
    `SELECT * FROM learning_subtopics
     ORDER BY workspace_id ASC, syllabus_point_id ASC, order_index ASC, created_at ASC;`,
    [],
  );
}

export function loadLearningConcepts(
  db: SqliteLearningDriver,
  workspaceId?: string,
): DbLearningConceptRow[] {
  if (workspaceId) {
    return db.getAllSync<DbLearningConceptRow>(
      `SELECT * FROM learning_concepts
       WHERE workspace_id = ?
       ORDER BY subtopic_id ASC, order_index ASC, created_at ASC;`,
      [workspaceId],
    );
  }
  return db.getAllSync<DbLearningConceptRow>(
    `SELECT * FROM learning_concepts
     ORDER BY workspace_id ASC, subtopic_id ASC, order_index ASC, created_at ASC;`,
    [],
  );
}

export function loadPracticeRecords(
  db: SqliteLearningDriver,
  workspaceId?: string,
): DbPracticeRecordRow[] {
  if (workspaceId) {
    return db.getAllSync<DbPracticeRecordRow>(
      `SELECT * FROM practice_records
       WHERE workspace_id = ?
       ORDER BY attempted_at DESC;`,
      [workspaceId],
    );
  }
  return db.getAllSync<DbPracticeRecordRow>(
    `SELECT * FROM practice_records
     ORDER BY attempted_at DESC;`,
    [],
  );
}

export function upsertLearningSubtopic(
  db: SqliteLearningDriver,
  row: DbLearningSubtopicRow,
): void {
  db.runSync(
    `INSERT OR REPLACE INTO learning_subtopics
     (id, workspace_id, syllabus_point_id, title, description, difficulty, priority, est_mins,
      order_index, source_type, original_title, learning_status, completion_pct, mastery_pct,
      practice_target, last_studied_at, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      row.id,
      row.workspace_id,
      row.syllabus_point_id,
      row.title,
      row.description,
      row.difficulty,
      row.priority,
      row.est_mins,
      row.order_index,
      row.source_type,
      row.original_title,
      row.learning_status,
      row.completion_pct,
      row.mastery_pct,
      row.practice_target,
      row.last_studied_at,
      row.notes,
      row.created_at,
      row.updated_at,
    ],
  );
}

export function upsertLearningSubtopicsBatch(
  db: SqliteLearningDriver,
  rows: DbLearningSubtopicRow[],
): void {
  if (rows.length === 0) return;
  db.withTransactionSync(() => {
    for (const row of rows) {
      upsertLearningSubtopic(db, row);
    }
  });
}

export function deleteLearningSubtopic(
  db: SqliteLearningDriver,
  subtopicId: string,
): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM learning_concepts WHERE subtopic_id = ?;', [subtopicId]);
    db.runSync('DELETE FROM learning_subtopics WHERE id = ?;', [subtopicId]);
  });
}

export function removeBreakdownForTopic(
  db: SqliteLearningDriver,
  workspaceId: string,
  syllabusPointId: string,
): void {
  db.withTransactionSync(() => {
    db.runSync(
      `DELETE FROM learning_concepts
       WHERE workspace_id = ?
         AND subtopic_id IN (
           SELECT id FROM learning_subtopics
           WHERE workspace_id = ? AND syllabus_point_id = ?
         );`,
      [workspaceId, workspaceId, syllabusPointId],
    );
    db.runSync(
      'DELETE FROM learning_subtopics WHERE workspace_id = ? AND syllabus_point_id = ?;',
      [workspaceId, syllabusPointId],
    );
  });
}

export function upsertLearningConcept(
  db: SqliteLearningDriver,
  row: DbLearningConceptRow,
): void {
  db.runSync(
    `INSERT OR REPLACE INTO learning_concepts
     (id, workspace_id, subtopic_id, title, description, est_mins, order_index,
      source_type, original_title, is_done, practice_target, accuracy_pct, notes,
      created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      row.id,
      row.workspace_id,
      row.subtopic_id,
      row.title,
      row.description,
      row.est_mins,
      row.order_index,
      row.source_type,
      row.original_title,
      row.is_done,
      row.practice_target,
      row.accuracy_pct,
      row.notes,
      row.created_at,
      row.updated_at,
    ],
  );
}

export function upsertLearningConceptsBatch(
  db: SqliteLearningDriver,
  rows: DbLearningConceptRow[],
): void {
  if (rows.length === 0) return;
  db.withTransactionSync(() => {
    for (const row of rows) {
      upsertLearningConcept(db, row);
    }
  });
}

export function deleteLearningConcept(
  db: SqliteLearningDriver,
  conceptId: string,
): void {
  db.runSync('DELETE FROM learning_concepts WHERE id = ?;', [conceptId]);
}

export function insertPracticeRecord(
  db: SqliteLearningDriver,
  row: DbPracticeRecordRow,
): void {
  db.runSync(
    `INSERT OR REPLACE INTO practice_records
     (id, workspace_id, syllabus_point_id, subtopic_id, concept_id, source_kind, deck_id,
      questions_attempted, correct_answers, incorrect_answers, time_spent_sec, attempted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      row.id,
      row.workspace_id,
      row.syllabus_point_id,
      row.subtopic_id,
      row.concept_id,
      row.source_kind,
      row.deck_id,
      row.questions_attempted,
      row.correct_answers,
      row.incorrect_answers,
      row.time_spent_sec,
      row.attempted_at,
    ],
  );
}

export function linkDrillRecordToSyllabus(
  db: SqliteLearningDriver,
  drillId: string,
  syllabusPointId: string | null,
  subtopicId: string | null,
): void {
  db.runSync(
    `UPDATE drill_sessions
     SET syllabus_point_id = ?, subtopic_id = ?
     WHERE id = ?;`,
    [syllabusPointId, subtopicId, drillId],
  );
}

export function updateBlockLearningMetadata(
  db: SqliteLearningDriver,
  blockId: string,
  patch: {
    actualMins?: number | null;
    isLocked?: number;
    isManualEdit?: number;
    taskType?: string | null;
    subtopicId?: string | null;
    conceptId?: string | null;
  },
): void {
  const sets: string[] = [];
  const params: Array<string | number | null> = [];
  if ('actualMins' in patch) {
    sets.push('actual_mins = ?');
    params.push(patch.actualMins ?? null);
  }
  if ('isLocked' in patch && patch.isLocked !== undefined) {
    sets.push('is_locked = ?');
    params.push(patch.isLocked);
  }
  if ('isManualEdit' in patch && patch.isManualEdit !== undefined) {
    sets.push('is_manual_edit = ?');
    params.push(patch.isManualEdit);
  }
  if ('taskType' in patch) {
    sets.push('task_type = ?');
    params.push(patch.taskType ?? null);
  }
  if ('subtopicId' in patch) {
    sets.push('subtopic_id = ?');
    params.push(patch.subtopicId ?? null);
  }
  if ('conceptId' in patch) {
    sets.push('concept_id = ?');
    params.push(patch.conceptId ?? null);
  }
  if (sets.length === 0) return;
  params.push(blockId);
  db.runSync(`UPDATE study_blocks SET ${sets.join(', ')} WHERE id = ?;`, params);
}
