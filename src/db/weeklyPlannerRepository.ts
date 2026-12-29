// Shared typed SQLite repository for Weekly & Manual Study Edition (v16).
// Pure driver interface so app runtime (expo-sqlite) and Vitest (node:sqlite) run identical SQL.
import {
  createEmptyMathsHeroLog,
  createEmptyReasoningTopicLog,
  rowToWeeklyCard,
  weeklyCardToRow,
  type ClassLogKind,
  type ClassLogStateRow,
  type MathsHeroLog,
  type ReasoningTopicLog,
  type WeeklyCard,
  type WeeklyCardState,
  type WeeklyDayCardRow,
} from '../core/weekly/types';

export interface SqliteWeeklyDriver {
  getAllSync: <T>(sql: string, params: Array<string | number | null>) => T[];
  getFirstSync: <T>(sql: string, params: Array<string | number | null>) => T | null;
  runSync: (sql: string, params: Array<string | number | null>) => unknown;
  withTransactionSync: (fn: () => void) => void;
}

export function loadAllWeeklyDayCardRows(
  db: SqliteWeeklyDriver,
  workspaceId?: string,
): WeeklyDayCardRow[] {
  if (workspaceId) {
    return db.getAllSync<WeeklyDayCardRow>(
      `SELECT * FROM weekly_day_cards
       WHERE workspace_id = ?
       ORDER BY date_iso ASC, position ASC;`,
      [workspaceId],
    );
  }
  return db.getAllSync<WeeklyDayCardRow>(
    `SELECT * FROM weekly_day_cards
     ORDER BY workspace_id ASC, date_iso ASC, position ASC;`,
    [],
  );
}

export function loadAllClassLogStateRows(
  db: SqliteWeeklyDriver,
  workspaceId?: string,
): ClassLogStateRow[] {
  if (workspaceId) {
    return db.getAllSync<ClassLogStateRow>(
      `SELECT * FROM class_log_state
       WHERE workspace_id = ?
       ORDER BY log_kind ASC;`,
      [workspaceId],
    );
  }
  return db.getAllSync<ClassLogStateRow>(
    `SELECT * FROM class_log_state
     ORDER BY workspace_id ASC, log_kind ASC;`,
    [],
  );
}

export function loadWeeklyCardsForWorkspace(
  db: SqliteWeeklyDriver,
  workspaceId: string,
): WeeklyCard[] {
  return loadAllWeeklyDayCardRows(db, workspaceId).map(rowToWeeklyCard);
}

export function loadWeeklyCardsForDate(
  db: SqliteWeeklyDriver,
  workspaceId: string,
  dateIso: string,
): WeeklyCard[] {
  const rows = db.getAllSync<WeeklyDayCardRow>(
    `SELECT * FROM weekly_day_cards
     WHERE workspace_id = ? AND date_iso = ?
     ORDER BY position ASC;`,
    [workspaceId, dateIso],
  );
  return rows.map(rowToWeeklyCard);
}

export function upsertWeeklyCard(db: SqliteWeeklyDriver, card: WeeklyCard): void {
  const r = weeklyCardToRow(card);
  db.runSync(
    `INSERT OR REPLACE INTO weekly_day_cards
     (id, workspace_id, date_iso, position, subject, title, mins, note, topic_id,
      state, pinned, log_block_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      r.id,
      r.workspace_id,
      r.date_iso,
      r.position,
      r.subject,
      r.title,
      r.mins,
      r.note,
      r.topic_id,
      r.state,
      r.pinned,
      r.log_block_id,
      r.created_at,
      r.updated_at,
    ],
  );
}

export function replaceWeeklyDayCards(
  db: SqliteWeeklyDriver,
  workspaceId: string,
  dateIso: string,
  cards: readonly WeeklyCard[],
): void {
  db.withTransactionSync(() => {
    db.runSync(
      'DELETE FROM weekly_day_cards WHERE workspace_id = ? AND date_iso = ?;',
      [workspaceId, dateIso],
    );
    for (let i = 0; i < cards.length; i += 1) {
      upsertWeeklyCard(db, { ...cards[i], workspaceId, dateIso, position: i });
    }
  });
}

export function replaceMultipleWeeklyDays(
  db: SqliteWeeklyDriver,
  workspaceId: string,
  days: Record<string, readonly WeeklyCard[]>,
): void {
  db.withTransactionSync(() => {
    for (const [dateIso, cards] of Object.entries(days)) {
      db.runSync(
        'DELETE FROM weekly_day_cards WHERE workspace_id = ? AND date_iso = ?;',
        [workspaceId, dateIso],
      );
      for (let i = 0; i < cards.length; i += 1) {
        upsertWeeklyCard(db, { ...cards[i], workspaceId, dateIso, position: i });
      }
    }
  });
}

export function updateWeeklyCardStateInDb(
  db: SqliteWeeklyDriver,
  cardId: string,
  workspaceId: string,
  state: WeeklyCardState,
  logBlockId: string | null,
  updatedAt = Date.now(),
): void {
  db.runSync(
    `UPDATE weekly_day_cards
     SET state = ?, log_block_id = ?, updated_at = ?
     WHERE id = ? AND workspace_id = ?;`,
    [state, logBlockId, updatedAt, cardId, workspaceId],
  );
}

export function deleteWeeklyCard(
  db: SqliteWeeklyDriver,
  cardId: string,
  workspaceId: string,
): void {
  db.runSync(
    'DELETE FROM weekly_day_cards WHERE id = ? AND workspace_id = ?;',
    [cardId, workspaceId],
  );
}

export function clearWeeklyDay(
  db: SqliteWeeklyDriver,
  workspaceId: string,
  dateIso: string,
): void {
  db.runSync(
    'DELETE FROM weekly_day_cards WHERE workspace_id = ? AND date_iso = ?;',
    [workspaceId, dateIso],
  );
}

export function loadClassLogState<T>(
  db: SqliteWeeklyDriver,
  workspaceId: string,
  logKind: ClassLogKind,
  fallback: () => T,
): T {
  const row = db.getFirstSync<ClassLogStateRow>(
    `SELECT * FROM class_log_state WHERE workspace_id = ? AND log_kind = ?;`,
    [workspaceId, logKind],
  );
  if (!row?.payload_json) return fallback();
  try {
    return JSON.parse(row.payload_json) as T;
  } catch {
    return fallback();
  }
}

export function saveClassLogState<T>(
  db: SqliteWeeklyDriver,
  workspaceId: string,
  logKind: ClassLogKind,
  payload: T,
  updatedAt = Date.now(),
): void {
  db.runSync(
    `INSERT OR REPLACE INTO class_log_state (workspace_id, log_kind, payload_json, updated_at)
     VALUES (?, ?, ?, ?);`,
    [workspaceId, logKind, JSON.stringify(payload), updatedAt],
  );
}

export function loadMathsHeroLog(
  db: SqliteWeeklyDriver,
  workspaceId: string,
): MathsHeroLog {
  const parsed = loadClassLogState<Partial<MathsHeroLog>>(
    db,
    workspaceId,
    'MATHS_HERO',
    createEmptyMathsHeroLog,
  );
  return {
    classesDone: typeof parsed.classesDone === 'number' && Number.isFinite(parsed.classesDone)
      ? Math.max(0, Math.floor(parsed.classesDone))
      : 0,
    history: Array.isArray(parsed.history) ? parsed.history : [],
  };
}

export function loadReasoningTopicLog(
  db: SqliteWeeklyDriver,
  workspaceId: string,
): ReasoningTopicLog {
  const parsed = loadClassLogState<Partial<ReasoningTopicLog>>(
    db,
    workspaceId,
    'REASONING_YT',
    createEmptyReasoningTopicLog,
  );
  return {
    activeTopicId: typeof parsed.activeTopicId === 'string' ? parsed.activeTopicId : null,
    activeTopicTitle: typeof parsed.activeTopicTitle === 'string' ? parsed.activeTopicTitle : null,
    activeClassesDone: typeof parsed.activeClassesDone === 'number' && Number.isFinite(parsed.activeClassesDone)
      ? Math.max(0, Math.floor(parsed.activeClassesDone))
      : 0,
    completedTopics: Array.isArray(parsed.completedTopics) ? parsed.completedTopics : [],
    history: Array.isArray(parsed.history) ? parsed.history : [],
  };
}
