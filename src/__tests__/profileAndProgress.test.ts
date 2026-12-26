import { describe, expect, it } from 'vitest';
import {
  defaultUserProfile,
  getInitials,
  getNursingSubtleColophon,
  parseUserProfile,
} from '../core/profile';
import { computeProgressCockpit } from '../core/progressCockpit';
import {
  buildMicroTargetBlocks,
  searchWorkspaceSyllabus,
} from '../core/syllabusSearchTarget';

describe('User Profile & Subtle Nursing Colophon', () => {
  it('parses valid profile and falls back cleanly on corrupt JSON or missing photo', () => {
    expect(parseUserProfile('{broken').displayName).toBe(defaultUserProfile().displayName);
    const noPhoto = parseUserProfile(
      JSON.stringify({ displayName: 'A', avatarKind: 'PHOTO', avatarPhotoUri: null }),
    );
    expect(noPhoto.avatarKind).toBe('INITIALS');
    const ok = parseUserProfile(
      JSON.stringify({ displayName: 'Motu Panda', avatarKind: 'PRESET', avatarPresetId: 'PANDA_MONO' }),
    );
    expect(ok.avatarPresetId).toBe('PANDA_MONO');
    expect(getInitials('Ananya Sharma')).toBe('AS');
    expect(getInitials('Kuon')).toBe('KU');
  });

  it('returns subtle editorial serial and triggers Nov 1 / Dec 21 editions only on exact dates', () => {
    expect(getNursingSubtleColophon('2026-10-15')).toEqual({
      serial: 'ED. 21·12·19',
      dateNote: null,
    });
    expect(getNursingSubtleColophon('2026-11-01').dateNote).toBe('01·11 · BIRTHDAY EDITION');
    expect(getNursingSubtleColophon('2026-12-21').dateNote).toBe('21·12 · SINCE 2019');
  });
});

describe('Progress Cockpit & Horizon Engine', () => {
  it('aggregates done, revised, in-progress, timed minutes and horizon counts accurately', () => {
    const res = computeProgressCockpit({
      subjects: ['AHN-I', 'Micro'],
      topics: [
        {
          id: 't1',
          subject: 'AHN-I',
          title: 'Respiratory',
          skipped: 0,
          mastery_status: 'SOLID',
          subtopics_json: JSON.stringify(['COPD', 'Asthma']),
          subtopics_done_json: JSON.stringify(['COPD', 'Asthma']),
        },
        {
          id: 't2',
          subject: 'AHN-I',
          title: 'Cardio',
          skipped: 0,
          mastery_status: 'OKAY',
          subtopics_json: JSON.stringify(['MI', 'CHF']),
          subtopics_done_json: JSON.stringify(['MI']),
        },
        {
          id: 't3',
          subject: 'Micro',
          title: 'Immunity',
          skipped: 0,
          mastery_status: 'TODO',
          subtopics_json: JSON.stringify(['Innate']),
          subtopics_done_json: JSON.stringify([]),
        },
      ],
      blocks: [
        { day_index: 5, topic_id: 't1', status: 'DONE', block_kind: 'REVISION' },
        { day_index: 5, topic_id: 't2', status: 'PENDING', block_kind: 'STUDY' },
        { day_index: 6, topic_id: 't3', status: 'PENDING', block_kind: 'STUDY' },
        { day_index: 10, topic_id: 't3', status: 'PENDING', block_kind: 'STUDY' },
      ],
      telemetrySessions: [{ started_at: 1000, ended_at: 1000 + 45 * 60_000 }],
      todayDayIndex: 5,
    });

    expect(res.totalTopics).toBe(3);
    expect(res.doneTopics).toBe(1);
    expect(res.revisedTopics).toBe(1);
    expect(res.inProgressTopics).toBe(1);
    expect(res.totalTimedMinutes).toBe(45);
    expect(res.horizon.todayDone).toBe(1);
    expect(res.horizon.todayPending).toBe(1);
    expect(res.horizon.tomorrowPending).toBe(1);
    expect(res.horizon.weekPending).toBe(3);
    expect(res.topicLedger.find((t) => t.id === 't1')?.status).toBe('REVISED');
  });
});

describe('Instant Syllabus Search -> Micro-Target Builder', () => {
  const topics = [
    {
      id: 'u4',
      subject: 'AHN-I',
      title: 'Unit 4 — Respiratory',
      est_hours: 3,
      skipped: 0,
      mastery_status: 'TODO' as const,
      subtopics_json: JSON.stringify(['COPD & bronchial asthma', 'Water-seal chest drainage']),
      subtopics_done_json: '[]',
    },
    {
      id: 'u8',
      subject: 'AHN-I',
      title: 'Unit 8 — Endocrine',
      est_hours: 2,
      skipped: 0,
      mastery_status: 'TODO' as const,
      subtopics_json: JSON.stringify(['Diabetes mellitus & insulin', 'Thyroid disorders']),
      subtopics_done_json: '[]',
    },
  ];
  const activeIds = new Set(['u4', 'u8']);

  it('matches subtopics directly across subjects', () => {
    const hits = searchWorkspaceSyllabus('insulin', topics, activeIds);
    expect(hits.length).toBe(1);
    expect(hits[0].kind).toBe('SUBTOPIC');
    expect(hits[0].subtopic).toContain('insulin');
  });

  it('builds single-day targets and multi-day targets with final revision block', () => {
    const hits = searchWorkspaceSyllabus('COPD', topics, activeIds);
    const singleDay = buildMicroTargetBlocks({
      selections: hits,
      startDayIndex: 4,
      spreadDays: 1,
      minsPerItem: 45,
    });
    expect(singleDay.length).toBe(1);
    expect(singleDay[0].dayIndex).toBe(4);
    expect(singleDay[0].blockKind).toBe('STUDY');

    const multiDay = buildMicroTargetBlocks({
      selections: [hits[0], ...searchWorkspaceSyllabus('insulin', topics, activeIds)],
      startDayIndex: 4,
      spreadDays: 3,
      minsPerItem: 45,
    });
    expect(multiDay.length).toBe(3);
    expect(multiDay[2].blockKind).toBe('REVISION');
    expect(multiDay[2].dayIndex).toBe(6);
  });
});
