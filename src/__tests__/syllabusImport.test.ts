import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import {
  extractDocxXmlBlocks,
  parseCsvSyllabus,
  parseDocxBytes,
  stripRtf,
} from '../core/syllabusImport/docxReader';
import { parseSyllabusText } from '../core/syllabusImport/parseSyllabus';
import {
  buildMultiSubjectSchedule,
  computeSpreadEndDay,
} from '../core/syllabusImport/spreadScheduler';
import type {
  DbCanonicalTopicRow,
  DbStudyBlockRow,
  DbWorkspaceTopicRow,
} from '../db/repository';

describe('Phase B — Offline Syllabus Importer & Multi-Subject Scheduler', () => {
  it('parses colon/comma syllabus text with headings, bullets, and indented subtopics', () => {
    const raw = `
Unit I — Quantitative Maths
- Number System: Divisibility, Trailing Zeros, Unit Digit
- Percentage: Successive %, Venn Diagrams

Unit II — English
- Grammar
  - Pronouns
  - Prepositions
`;
    const draft = parseSyllabusText(raw, 'My Prep');
    expect(draft.subjects.length).toBe(2);
    expect(draft.subjects[0].name).toContain('Quantitative Maths');
    expect(draft.subjects[0].topics[0].title).toBe('Number System');
    expect(draft.subjects[0].topics[0].subtopics).toEqual(['Divisibility', 'Trailing Zeros', 'Unit Digit']);
    expect(draft.subjects[1].topics[0].title).toBe('Grammar');
    expect(draft.subjects[1].topics[0].subtopics).toEqual(['Pronouns', 'Prepositions']);
  });

  it('falls back to General subject for flat lists without dropping lines', () => {
    const draft = parseSyllabusText('Algebra\nGeometry\nTrigonometry', 'Quick List');
    expect(draft.subjects.length).toBe(1);
    expect(draft.subjects[0].name).toBe('General');
    expect(draft.subjects[0].topics.map((t) => t.title)).toEqual(['Algebra', 'Geometry', 'Trigonometry']);
  });

  it('unzips a real fflate-generated .docx preserving headings, lists, and table rows', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Computers</w:t></w:r></w:p>
          <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>MS Excel: IF, COUNTIF, VLOOKUP</w:t></w:r></w:p>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Operating Systems</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Scheduling, Deadlocks</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>`;
    const zipped = zipSync({ 'word/document.xml': strToU8(xml) });
    const parsed = parseDocxBytes(zipped, 'Exam Docx');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.draft.subjects[0].name).toBe('Computers');
    expect(parsed.draft.subjects[0].topics.length).toBe(2);
    expect(parsed.draft.subjects[0].topics[0].subtopics).toEqual(['IF', 'COUNTIF', 'VLOOKUP']);
    expect(parsed.draft.subjects[0].topics[1].title).toBe('Operating Systems');
  });

  it('rejects legacy binary .doc magic bytes and corrupt zip buffers cleanly', () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const resDoc = parseDocxBytes(ole);
    expect(resDoc.ok).toBe(false);
    if (!resDoc.ok) expect(resDoc.error).toMatch(/\.doc/i);

    const corrupt = parseDocxBytes(new Uint8Array([1, 2, 3, 4]));
    expect(corrupt.ok).toBe(false);
  });

  it('strips RTF control words and parses CSV syllabus rows', () => {
    const rtf = '{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}Physics\\par Optics\\par}';
    const stripped = stripRtf(rtf);
    expect(stripped).toContain('Physics');
    expect(stripped).toContain('Optics');
    const csv = parseCsvSyllabus('Subject,Topic,Subtopics\nPolity,Articles,"14;19;21"\nHistory,Modern,1857;1947', 'CSV Test');
    expect(csv.subjects.length).toBe(2);
    expect(csv.subjects[0].topics[0].subtopics).toEqual(['14', '19', '21']);
  });

  it('extracts xml blocks directly with proper list levels', () => {
    const blocks = extractDocxXmlBlocks(
      '<w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Biology</w:t></w:r></w:p></w:body>',
    );
    expect(blocks[0].isBold).toBe(true);
    expect(blocks[0].text).toBe('Biology');
  });

  it('schedules ALL 5+ subjects without dropping any, skips SOLID/skipped, keeps DONE/custom, and computes Mon-Fri end day accurately', () => {
    const subjects = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
    const topics: DbCanonicalTopicRow[] = [
      ...subjects.map((sub, i) => ({
        id: `t_${i}`,
        title: `Topic ${sub}`,
        subject: sub,
        yield_marks: 1,
        est_hours: 1,
        mastery_status: 'TODO' as const,
        skipped: 0,
        pdf_uri: null,
        pdf_page: null,
        priority_order: i,
      })),
      {
        id: 't_done',
        title: 'Already Solid',
        subject: 'S1',
        yield_marks: 1,
        est_hours: 1,
        mastery_status: 'SOLID',
        skipped: 0,
        pdf_uri: null,
        pdf_page: null,
      },
      {
        id: 't_skip',
        title: 'Hidden Topic',
        subject: 'S2',
        yield_marks: 1,
        est_hours: 1,
        mastery_status: 'TODO',
        skipped: 1,
        pdf_uri: null,
        pdf_page: null,
      },
    ];
    const links: DbWorkspaceTopicRow[] = topics.map((t) => ({
      workspace_id: 'ws_test',
      topic_id: t.id,
      is_delta: 0,
      exam_weight: 1,
    }));
    const existing: DbStudyBlockRow[] = [
      {
        id: 'keep_done',
        workspace_id: 'ws_test',
        day_index: 1,
        topic_id: 't_done',
        title: 'Finished Task',
        subject: 'S1',
        mins: 45,
        status: 'DONE',
        completed_at: 1000,
        pushed_from_day: null,
      },
    ];

    const res = buildMultiSubjectSchedule({
      workspaceId: 'ws_test',
      subjects,
      canonicalTopics: topics,
      workspaceTopics: links,
      existingBlocks: existing,
      startDay: 5, // Friday
      topicsPerDay: 1,
      minsPerTopic: 45,
      includeWeekends: false,
    });

    const scheduledSubs = new Set(res.blocks.filter((b) => b.status === 'PENDING').map((b) => b.subject));
    expect(scheduledSubs.size).toBe(6); // ALL 6 subjects included (no 4-subject cap!)
    expect(res.blocks.some((b) => b.id === 'keep_done')).toBe(true);
    expect(res.blocks.some((b) => b.topic_id === 't_skip')).toBe(false);
    expect(res.blocks.some((b) => b.status === 'PENDING' && b.topic_id === 't_done')).toBe(false);

    // 6 items @ 1/day starting Day 5 (Fri), skipping Sat(6)/Sun(7): Days 5, 8, 9, 10, 11, 12
    expect(res.endDay).toBe(12);
    expect(computeSpreadEndDay(5, 6, 1, false)).toBe(12);
    expect(computeSpreadEndDay(5, 6, 1, true)).toBe(10);
  });

  it('parses Module headings, decimal outlines (1.1 / 1.1.1), inline (hrs)/(marks), dense paragraphs, and merges duplicates', () => {
    const raw = `
Module 1 — Operating Systems (12 hrs)
1.1 Processes & Threads (4 hrs)
1.1.1 Context Switching
1.1.2 Thread Lifecycle
1.2 Scheduling (20 marks): FCFS, SJF, Round Robin, Priority scheduling, Multilevel Feedback Queue, Real-Time Scheduling
Processes & Threads: PCB
`;
    const draft = parseSyllabusText(raw, 'CS Sem 5');
    expect(draft.subjects.length).toBe(1);
    expect(draft.subjects[0].name).toContain('Operating Systems');
    const proc = draft.subjects[0].topics.find((t) => t.title === 'Processes & Threads');
    expect(proc).toBeDefined();
    expect(proc?.estHours).toBe(4);
    expect(proc?.subtopics).toEqual(
      expect.arrayContaining(['Context Switching', 'Thread Lifecycle', 'PCB']),
    );
    const sched = draft.subjects[0].topics.find((t) => t.title === 'Scheduling');
    expect(sched?.yieldMarks).toBe(20);
    expect(sched?.subtopics.length).toBeGreaterThanOrEqual(5);
    // Duplicate merged cleanly
    expect(draft.subjects[0].topics.length).toBe(2);
  });
});
