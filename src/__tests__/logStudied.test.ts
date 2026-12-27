import { describe, expect, it } from 'vitest';
import {
  EXTRA_TOPIC_MARKER,
  isExtraStudiedTopic,
  matchSyllabusTopicsForLog,
  partitionOfficialAndExtraTopics,
  type LoggableTopicRef,
} from '../core/logStudied';

const sampleTopics: LoggableTopicRef[] = [
  {
    id: 't_reas_syll',
    title: 'Syllogism (Venn & Possibility)',
    subject: 'Reasoning',
    subtopics_json: JSON.stringify(['All/Some', 'Either-Or', 'Possibility cases']),
  },
  {
    id: 't_math_ratio',
    title: 'Ratio, Proportion & Ages',
    subject: 'Quant & Maths',
    subtopics_json: JSON.stringify(['Compound ratios', 'Partnership']),
  },
  {
    id: 't_comp_office',
    title: 'MS Word Track Changes & Mail Merge',
    subject: 'Computers',
    subtopics_json: JSON.stringify(['Slide Master', 'Mail Merge fields']),
  },
  {
    id: 't_skip',
    title: 'Skipped Syllogism Notes',
    subject: 'Reasoning',
    skipped: 1,
  },
  {
    id: 't_extra',
    title: 'New Banking Act 2026',
    subject: 'GA & J&K UT',
    course_guidance: EXTRA_TOPIC_MARKER,
    pyq_frequency_label: 'Extra',
  },
];

describe('logStudied.ts', () => {
  it('ranks exact/prefix title matches highest and ignores skipped topics', () => {
    const hits = matchSyllabusTopicsForLog('syllogism', sampleTopics);
    expect(hits.length).toBe(1);
    expect(hits[0].topic.id).toBe('t_reas_syll');
  });

  it('matches subtopics cleanly even when wording is not in the title', () => {
    const hits = matchSyllabusTopicsForLog('slide master', sampleTopics);
    expect(hits.length).toBe(1);
    expect(hits[0].topic.id).toBe('t_comp_office');
  });

  it('returns empty list for blank or 1-char noise queries', () => {
    expect(matchSyllabusTopicsForLog('', sampleTopics)).toEqual([]);
    expect(matchSyllabusTopicsForLog('a', sampleTopics)).toEqual([]);
    expect(matchSyllabusTopicsForLog('xyzzy quantum', sampleTopics)).toEqual([]);
  });

  it('separates extra studied topics from official syllabus counts cleanly', () => {
    const { official, extra } = partitionOfficialAndExtraTopics(sampleTopics);
    expect(isExtraStudiedTopic(sampleTopics[4])).toBe(true);
    expect(isExtraStudiedTopic(sampleTopics[0])).toBe(false);
    expect(extra.map((t) => t.id)).toEqual(['t_extra']);
    expect(official.some((t) => t.id === 't_extra')).toBe(false);
    expect(official.length).toBe(4);
  });
});
