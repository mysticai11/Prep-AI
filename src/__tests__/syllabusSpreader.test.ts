import { describe, expect, it } from 'vitest';
import {
  buildSpreadDays,
  interleaveSpreadItems,
  type SpreadTopicInput,
} from '../core/weekly/syllabusSpreader';
import type { WeeklyCard } from '../core/weekly/types';

describe('syllabusSpreader (Hybrid Working Planner)', () => {
  it('interleaves subjects round-robin instead of grouping one subject straight through', () => {
    const items: SpreadTopicInput[] = [
      { id: 'a1', subject: 'AHN-I', title: 'COPD', mins: 45 },
      { id: 'a2', subject: 'AHN-I', title: 'Asthma', mins: 45 },
      { id: 'm1', subject: 'Micro & IC', title: 'HAI', mins: 45 },
      { id: 'p1', subject: 'Pharm-I', title: 'GI Drugs', mins: 45 },
    ];
    const out = interleaveSpreadItems(items);
    expect(out.map((i) => i.subject)).toEqual([
      'AHN-I',
      'Micro & IC',
      'Pharm-I',
      'AHN-I',
    ]);
  });

  it('expands multi-block topics into sequential (1/N) .. (N/N) parts', () => {
    const items: SpreadTopicInput[] = [
      { id: 'jk1', subject: 'GA & J&K UT', title: 'Ancient J&K', mins: 45, blocks: 3 },
    ];
    const out = interleaveSpreadItems(items);
    expect(out.map((i) => i.title)).toEqual([
      'Ancient J&K (1/3)',
      'Ancient J&K (2/3)',
      'Ancient J&K (3/3)',
    ]);
  });

  it('preserves existing DONE cards on overlapping dates and adds Sunday revision on 7+ day plans', () => {
    const doneCard: WeeklyCard = {
      id: 'done_1',
      workspaceId: 'ws_her',
      dateIso: '2026-12-29',
      position: 0,
      subject: 'AHN-I',
      title: 'Already finished',
      mins: 30,
      state: 'DONE',
      pinned: false,
      createdAt: 1,
      updatedAt: 1,
    };
    const res = buildSpreadDays({
      workspaceId: 'ws_her',
      startDateIso: '2026-12-29', // Tue
      totalDays: 7, // covers Sun 2027-01-03
      dailyTasks: 2,
      includeSundayRevision: true,
      existingCardsByDate: { '2026-12-29': [doneCard] },
      items: [
        { id: 't1', subject: 'AHN-I', title: 'Shock', mins: 45 },
        { id: 't2', subject: 'Micro & IC', title: 'PPE', mins: 45 },
        { id: 't3', subject: 'Pharm-I', title: 'PPIs', mins: 45 },
        { id: 't4', subject: 'Path-I', title: 'Necrosis', mins: 45 },
        { id: 't5', subject: 'AHN-I', title: 'COPD', mins: 45 },
        { id: 't6', subject: 'Micro & IC', title: 'BMW Rules', mins: 45 },
      ],
      nowMs: 1000,
    });
    expect(res.days['2026-12-29'][0].id).toBe('done_1');
    expect(res.days['2026-12-29'][0].state).toBe('DONE');
    expect(res.days['2027-01-03'].some((c) => c.subject === 'Revision')).toBe(true);
  });

  it('spreads custom short targets cleanly with zero dropped items', () => {
    const items: SpreadTopicInput[] = Array.from({ length: 10 }, (_, i) => ({
      id: `t_${i}`,
      subject: i % 2 === 0 ? 'English' : 'Computers',
      title: `Topic ${i}`,
      mins: 45,
    }));
    const res = buildSpreadDays({
      workspaceId: 'ws_his',
      startDateIso: '2027-01-04',
      totalDays: 4,
      dailyTasks: 2,
      includeSundayRevision: false,
      items,
      nowMs: 2000,
    });
    expect(res.cardCount).toBe(10);
    expect(res.dayCount).toBe(4);
  });
});
