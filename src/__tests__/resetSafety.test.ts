import { describe, expect, it } from 'vitest';
import {
  extractMilestoneIdFromBlockId,
  findAffectedWorkspacesForTopicReset,
  groupPendingSessions,
} from '../core/resetSafety';

describe('resetSafety', () => {
  describe('findAffectedWorkspacesForTopicReset', () => {
    it('returns no shared workspaces for an isolated syllabus', () => {
      const res = findAffectedWorkspacesForTopicReset({
        activeWorkspaceId: 'nursing',
        workspaces: [
          { id: 'nursing', name: 'B.Sc. Nursing' },
          { id: 'jkssb', name: 'JKSSB JA' },
        ],
        workspaceTopics: [
          { workspace_id: 'nursing', topic_id: 't1' },
          { workspace_id: 'nursing', topic_id: 't2' },
          { workspace_id: 'jkssb', topic_id: 't3' },
        ],
      });

      expect(res.activeWorkspaceName).toBe('B.Sc. Nursing');
      expect(res.sharedWorkspaceNames).toEqual([]);
      expect(res.allAffectedNames).toEqual(['B.Sc. Nursing']);
      expect(res.topicIds).toEqual(['t1', 't2']);
    });

    it('lists every unique workspace sharing any topic with the active workspace', () => {
      const res = findAffectedWorkspacesForTopicReset({
        activeWorkspaceId: 'jkssb',
        workspaces: [
          { id: 'jkssb', name: 'JKSSB JA' },
          { id: 'ssc', name: 'SSC CGL' },
          { id: 'jkpsi', name: 'JKP SI' },
          { id: 'nursing', name: 'B.Sc. Nursing' },
        ],
        workspaceTopics: [
          { workspace_id: 'jkssb', topic_id: 't1' },
          { workspace_id: 'jkssb', topic_id: 't2' },
          { workspace_id: 'ssc', topic_id: 't1' },
          { workspace_id: 'ssc', topic_id: 't2' },
          { workspace_id: 'jkpsi', topic_id: 't2' },
          { workspace_id: 'nursing', topic_id: 'n1' },
        ],
      });

      expect(res.activeWorkspaceName).toBe('JKSSB JA');
      expect(res.sharedWorkspaceNames).toEqual(['SSC CGL', 'JKP SI']);
      expect(res.allAffectedNames).toEqual(['JKSSB JA', 'SSC CGL', 'JKP SI']);
      expect(res.topicIds).toEqual(['t1', 't2']);
    });
  });

  describe('extractMilestoneIdFromBlockId', () => {
    it('extracts milestone ids including ones containing underscores', () => {
      expect(extractMilestoneIdFromBlockId('ms_blk_ms_1700_0_1701')).toBe('ms_1700');
      expect(extractMilestoneIdFromBlockId('ms_blk_pharma_sessional_1_12_99999')).toBe(
        'pharma_sessional_1',
      );
    });

    it('returns null for non-milestone block ids', () => {
      expect(extractMilestoneIdFromBlockId('pb_plan1_0_1701')).toBeNull();
      expect(extractMilestoneIdFromBlockId('blk_day1_0')).toBeNull();
      expect(extractMilestoneIdFromBlockId('ms_blk_missing_ts')).toBeNull();
    });
  });

  describe('groupPendingSessions', () => {
    it('separates named plans, ms_blk test schedules, and earlier sessions while ignoring DONE blocks', () => {
      const grouped = groupPendingSessions({
        workspaceId: 'nursing',
        studyPlans: [
          { id: 'plan1', workspace_id: 'nursing', name: 'Pharma Plan', target_date: '2027-01-12' },
          { id: 'other_plan', workspace_id: 'jkssb', name: 'Other', target_date: '2027-01-15' },
        ],
        examMilestones: [
          { id: 'ms_pharma', workspace_id: 'nursing', title: 'Pharma Sessional', target_date: '2027-01-05' },
        ],
        blocks: [
          { id: 'pb_plan1_0_1', workspace_id: 'nursing', status: 'PENDING', plan_id: 'plan1', subject: 'Pharmacology', title: 'Unit 1', day_index: 1 },
          { id: 'pb_plan1_1_1', workspace_id: 'nursing', status: 'DONE', plan_id: 'plan1', subject: 'Pharmacology', title: 'Unit 0', day_index: 1 },
          { id: 'ms_blk_ms_pharma_0_2', workspace_id: 'nursing', status: 'PENDING', plan_id: null, subject: 'Pharmacology', title: 'Test prep', day_index: 2 },
          { id: 'ms_blk_ms_deleted_0_3', workspace_id: 'nursing', status: 'PENDING', plan_id: null, subject: 'Pathology', title: 'Orphan test', day_index: 3 },
          { id: 'blk_old_0', workspace_id: 'nursing', status: 'PENDING', plan_id: null, subject: 'Microbiology', title: 'Legacy block', day_index: 4 },
          { id: 'blk_other_ws', workspace_id: 'jkssb', status: 'PENDING', plan_id: null, subject: 'Maths', title: 'Other ws', day_index: 1 },
        ],
      });

      expect(grouped.planGroups).toHaveLength(1);
      expect(grouped.planGroups[0].plan.id).toBe('plan1');
      expect(grouped.planGroups[0].blocks.map((b) => b.id)).toEqual(['pb_plan1_0_1']);

      expect(grouped.testGroups).toHaveLength(2);
      expect(grouped.testGroups[0]).toMatchObject({
        milestoneId: 'ms_pharma',
        title: 'Pharma Sessional',
        targetDate: '2027-01-05',
      });
      expect(grouped.testGroups[0].blocks.map((b) => b.id)).toEqual(['ms_blk_ms_pharma_0_2']);
      expect(grouped.testGroups[1]).toMatchObject({
        milestoneId: 'ms_deleted',
        title: 'Test schedule',
        targetDate: null,
      });

      expect(grouped.earlierSessions.map((b) => b.id)).toEqual(['blk_old_0']);
    });
  });
});
