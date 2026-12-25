import { describe, expect, it } from 'vitest';
import { buildCanonicalGraphV4 } from '../seeds/v4/canonicalGraphV4';
import { compileProgressiveCurriculum } from '../seeds/v4/curriculumCompiler';
import { ATLAS_CHAPTERS_V4 } from '../seeds/v4/atlasSeedV4';
import { BLACKBOOK_ITEMS_V4 } from '../seeds/v4/blackbookSeedV4';
import { TYPING_PASSAGES_V4 } from '../seeds/v4/typingPassagesV4';
import { buildV4PyqBundle } from '../seeds/v4/pyqBankV4';
import { buildV2SeedSnapshot } from '../seeds/v2AcademicSeeds';

describe('Kuon v4 Academic Vault & Progressive Curriculum Compiler', () => {
  const graph = buildCanonicalGraphV4();
  const topicIds = new Set(graph.canonicalTopics.map((t) => t.id));
  const pyqBundle = buildV4PyqBundle();
  const passageIds = new Set(pyqBundle.passages.map((p) => p.id));

  it('seeds at least 95 unique canonical topics with concrete subtopics', () => {
    expect(graph.canonicalTopics.length).toBeGreaterThanOrEqual(95);
    expect(topicIds.size).toBe(graph.canonicalTopics.length);
    for (const t of graph.canonicalTopics) {
      const subs = JSON.parse(t.subtopics_json ?? '[]');
      expect(Array.isArray(subs) && subs.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('has zero orphan canonical_topic_id or passage_id in v4 PYQs', () => {
    for (const q of pyqBundle.questions) {
      expect(topicIds.has(q.canonical_topic_id), `Orphan topic ${q.canonical_topic_id} in ${q.id}`).toBe(true);
      if (q.passage_id) {
        expect(passageIds.has(q.passage_id), `Orphan passage ${q.passage_id} in ${q.id}`).toBe(true);
      }
      const opts = JSON.parse(q.options_json);
      expect(opts.length).toBe(4);
      expect(q.correct_index).toBeGreaterThanOrEqual(0);
      expect(q.correct_index).toBeLessThanOrEqual(3);
    }
  });

  it('seeds 8 full endurance typing passages (>=550 words each)', () => {
    expect(TYPING_PASSAGES_V4.length).toBe(8);
    for (const p of TYPING_PASSAGES_V4) {
      expect(p.wordCount).toBeGreaterThanOrEqual(550);
    }
  });

  it('seeds 30 Atlas chapters, 12 shared-stimulus sets, and 320 unique Blackbook items', () => {
    expect(ATLAS_CHAPTERS_V4.length).toBe(30);
    expect(pyqBundle.passages.length).toBe(12);
    expect(BLACKBOOK_ITEMS_V4.length).toBe(320);
    const terms = new Set(BLACKBOOK_ITEMS_V4.map((b) => `${b.category}:${b.term}`));
    expect(terms.size).toBe(BLACKBOOK_ITEMS_V4.length);
  });

  it('compiles non-repetitive 60+ day progressive curriculum across all 7 workspaces', () => {
    const base = buildV2SeedSnapshot();
    for (const ws of base.workspaces) {
      const blocks = compileProgressiveCurriculum({
        workspace: ws,
        canonicalTopics: graph.canonicalTopics,
        workspaceTopics: graph.workspaceTopics,
        preserveDone: false,
      });
      expect(blocks.length).toBeGreaterThan(20);
      if (ws.is_dated === 1) {
        const distinctDays = new Set(blocks.map((b) => b.day_index));
        expect(distinctDays.size).toBeGreaterThanOrEqual(60);
      }
    }
  });

  it('Smart Merge preserves every DONE block intact when recompiling', () => {
    const base = buildV2SeedSnapshot();
    const jkssb = base.workspaces.find((w) => w.id === 'jkssb')!;
    const doneBlock = {
      id: 'done_keep_1',
      workspace_id: 'jkssb',
      day_index: 1,
      topic_id: 't_comp_office',
      title: 'User Completed Session',
      subject: 'Computers',
      mins: 60,
      status: 'DONE' as const,
      completed_at: 1700000000000,
      pushed_from_day: null,
    };
    const merged = compileProgressiveCurriculum({
      workspace: jkssb,
      canonicalTopics: graph.canonicalTopics,
      workspaceTopics: graph.workspaceTopics,
      existingBlocks: [doneBlock],
      preserveDone: true,
      startFromDay: 2,
    });
    expect(merged.some((b) => b.id === 'done_keep_1' && b.status === 'DONE')).toBe(true);
    expect(merged.some((b) => b.day_index === 2 && b.status === 'PENDING')).toBe(true);
  });
});
