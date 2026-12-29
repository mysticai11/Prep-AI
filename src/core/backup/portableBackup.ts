import { z } from 'zod';
import type {
  CanonicalTopic,
  DailyTask,
  DailyVocabCounter,
  ExamTopicBinding,
  MistakeEntry,
  MockAttemptLog,
  PlanDaySlot,
  RevisionCheckpoint,
  StudySessionLog,
  SubjectSection,
  TypingRunLog,
  VocabCard,
  WorkspaceProfile,
} from '../../types/schema';

export const BackupEnvelopeSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAtIso: z.string().min(1),
  appName: z.literal('Kuon'),
  core: z.object({
    activeProfileId: z.string().min(1),
    theme: z.enum(['LIGHT', 'DARK']),
    profiles: z.array(z.any()).min(1),
    sections: z.array(z.any()),
    canonicalTopics: z.record(z.string(), z.any()),
    bindings: z.array(z.any()),
    daySlots: z.array(z.any()),
    tasks: z.array(z.any()),
    revisions: z.array(z.any()),
  }),
  logs: z.object({
    sessions: z.array(z.any()),
    mocks: z.array(z.any()),
    typingRuns: z.array(z.any()),
    mistakes: z.array(z.any()),
    vocabCards: z.array(z.any()),
    dailyVocab: z.record(z.string(), z.object({ words: z.number(), idioms: z.number() })),
  }),
  weeklyDayCards: z.array(z.any()).optional().default([]),
  classLogStates: z.array(z.any()).optional().default([]),
});

export interface PortableBackupPayload {
  schemaVersion: 1;
  exportedAtIso: string;
  appName: 'Kuon';
  core: {
    activeProfileId: string;
    theme: 'LIGHT' | 'DARK';
    profiles: WorkspaceProfile[];
    sections: SubjectSection[];
    canonicalTopics: Record<string, CanonicalTopic>;
    bindings: ExamTopicBinding[];
    daySlots: PlanDaySlot[];
    tasks: DailyTask[];
    revisions: RevisionCheckpoint[];
  };
  logs: {
    sessions: StudySessionLog[];
    mocks: MockAttemptLog[];
    typingRuns: TypingRunLog[];
    mistakes: MistakeEntry[];
    vocabCards: VocabCard[];
    dailyVocab: Record<string, DailyVocabCounter>;
  };
  weeklyDayCards?: Array<Record<string, unknown>>;
  classLogStates?: Array<Record<string, unknown>>;
}

export function createBackupJson(payload: Omit<PortableBackupPayload, 'schemaVersion' | 'appName' | 'exportedAtIso'>): string {
  const full: PortableBackupPayload = {
    schemaVersion: 1,
    appName: 'Kuon',
    exportedAtIso: new Date().toISOString(),
    ...payload,
  };
  return JSON.stringify(full, null, 2);
}

export function parseAndValidateBackupJson(rawJson: string):
  | { ok: true; data: PortableBackupPayload }
  | { ok: false; errorMessage: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      errorMessage: 'This file is not valid JSON. Your current study data was not changed.',
    };
  }

  const check = BackupEnvelopeSchema.safeParse(parsed);
  if (!check.success) {
    return {
      ok: false,
      errorMessage:
        'Backup file is missing required Kuon fields. Your current study data was not changed. Choose a valid backup file.',
    };
  }

  return { ok: true, data: check.data as PortableBackupPayload };
}
