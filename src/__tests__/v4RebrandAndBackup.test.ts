import { describe, expect, it } from 'vitest';
import { createBackupJson, parseAndValidateBackupJson } from '../core/backup/portableBackup';

describe('Kuon v4 Exclusive Rebrand Backup Contract', () => {
  it('writes and restores Kuon backup payloads cleanly', () => {
    const json = createBackupJson({
      core: {
        activeProfileId: 'profile_jkssb_ja',
        theme: 'LIGHT',
        profiles: [{ id: 'profile_jkssb_ja' } as never],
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
    });
    const parsed = JSON.parse(json);
    expect(parsed.appName).toBe('Kuon');
    const validated = parseAndValidateBackupJson(json);
    expect(validated.ok).toBe(true);
  });

  it('rejects legacy ExamOS backup payloads cleanly', () => {
    const legacy = JSON.stringify({
      schemaVersion: 1,
      exportedAtIso: '2026-12-24T00:00:00.000Z',
      appName: 'ExamOS',
      core: {
        activeProfileId: 'p',
        theme: 'LIGHT',
        profiles: [{}],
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
    });
    const res = parseAndValidateBackupJson(legacy);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorMessage).toContain('Kuon');
    }
  });
});
