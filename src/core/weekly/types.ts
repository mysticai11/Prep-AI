// Pure TypeScript types for Kuon Weekly & Manual Study Edition (zero RN / Expo imports).

export type WeeklyCardState = 'PENDING' | 'DONE' | 'STUDIED' | 'SKIPPED';

export interface WeeklyCard {
  id: string;
  workspaceId: string;
  dateIso: string;       // YYYY-MM-DD
  position: number;      // 0-based fixed order
  subject: string;       // e.g. 'Computers' | 'English' | 'GA & J&K UT' | 'AHN-I' | 'Micro & IC' | 'Pharm-I' | 'Path-I' | 'General'
  title: string;         // 2–6 words, never truncated
  mins: number;          // e.g. 20, 30, 45, 60
  note?: string;         // optional 1–2 line trap/focus note
  topicId?: string | null;
  state: WeeklyCardState;
  pinned: boolean;
  logBlockId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface MathsHeroClassEntry {
  classNumber: number;
  dateIso: string;
  loggedAt: number;
  note?: string;
}

export interface MathsHeroLog {
  classesDone: number;
  history: MathsHeroClassEntry[];
}

export interface ReasoningClassEntry {
  topicId: string;
  topicTitle: string;
  classNumber: number;
  dateIso: string;
  loggedAt: number;
}

export interface CompletedReasoningTopic {
  topicId: string;
  topicTitle: string;
  classesDone: number;
  finishedOn: string;
}

export interface ReasoningTopicLog {
  activeTopicId: string | null;
  activeTopicTitle: string | null;
  activeClassesDone: number;
  completedTopics: CompletedReasoningTopic[];
  history: ReasoningClassEntry[];
}

export interface WeeklyImportCardInput {
  subject: string;
  title: string;
  mins?: number;         // default 45
  note?: string;
  topicId?: string;
}

export interface WeeklyImportPayload {
  weekStart: string;     // YYYY-MM-DD
  days: Record<string, WeeklyImportCardInput[]>; // dateIso -> cards
}

export interface WeeklyDayCardRow {
  id: string;
  workspace_id: string;
  date_iso: string;
  position: number;
  subject: string;
  title: string;
  mins: number;
  note: string | null;
  topic_id: string | null;
  state: WeeklyCardState;
  pinned: number;
  log_block_id: string | null;
  created_at: number;
  updated_at: number;
}

export type ClassLogKind = 'MATHS_HERO' | 'REASONING_YT';

export interface ClassLogStateRow {
  workspace_id: string;
  log_kind: ClassLogKind;
  payload_json: string;
  updated_at: number;
}

export function createEmptyMathsHeroLog(): MathsHeroLog {
  return { classesDone: 0, history: [] };
}

export function createEmptyReasoningTopicLog(): ReasoningTopicLog {
  return {
    activeTopicId: null,
    activeTopicTitle: null,
    activeClassesDone: 0,
    completedTopics: [],
    history: [],
  };
}

export function rowToWeeklyCard(row: WeeklyDayCardRow): WeeklyCard {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    dateIso: row.date_iso,
    position: row.position,
    subject: row.subject,
    title: row.title,
    mins: row.mins,
    note: row.note ?? undefined,
    topicId: row.topic_id ?? null,
    state: row.state,
    pinned: row.pinned === 1,
    logBlockId: row.log_block_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function weeklyCardToRow(card: WeeklyCard): WeeklyDayCardRow {
  return {
    id: card.id,
    workspace_id: card.workspaceId,
    date_iso: card.dateIso,
    position: card.position,
    subject: card.subject,
    title: card.title,
    mins: card.mins,
    note: card.note ?? null,
    topic_id: card.topicId ?? null,
    state: card.state,
    pinned: card.pinned ? 1 : 0,
    log_block_id: card.logBlockId ?? null,
    created_at: card.createdAt,
    updated_at: card.updatedAt,
  };
}
