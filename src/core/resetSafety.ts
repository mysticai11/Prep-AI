export interface WorkspaceSummary {
  id: string;
  name: string;
}

export interface WorkspaceTopicLink {
  workspace_id: string;
  topic_id: string;
}

export interface AffectedWorkspacesResult {
  activeWorkspaceName: string;
  sharedWorkspaceNames: string[];
  allAffectedNames: string[];
  topicIds: string[];
}

export function findAffectedWorkspacesForTopicReset(params: {
  activeWorkspaceId: string;
  workspaces: ReadonlyArray<WorkspaceSummary>;
  workspaceTopics: ReadonlyArray<WorkspaceTopicLink>;
}): AffectedWorkspacesResult {
  const { activeWorkspaceId, workspaces, workspaceTopics } = params;
  const wsNameById = new Map(workspaces.map((w) => [w.id, w.name]));
  const activeWorkspaceName = wsNameById.get(activeWorkspaceId) ?? activeWorkspaceId;

  const topicIdSet = new Set<string>();
  for (const wt of workspaceTopics) {
    if (wt.workspace_id === activeWorkspaceId) {
      topicIdSet.add(wt.topic_id);
    }
  }

  const sharedWorkspaceIdSet = new Set<string>();
  for (const wt of workspaceTopics) {
    if (wt.workspace_id !== activeWorkspaceId && topicIdSet.has(wt.topic_id)) {
      sharedWorkspaceIdSet.add(wt.workspace_id);
    }
  }

  const sharedWorkspaceNames: string[] = [];
  const seenNames = new Set<string>([activeWorkspaceName]);
  for (const wsId of sharedWorkspaceIdSet) {
    const name = wsNameById.get(wsId) ?? wsId;
    if (!seenNames.has(name)) {
      seenNames.add(name);
      sharedWorkspaceNames.push(name);
    }
  }

  return {
    activeWorkspaceName,
    sharedWorkspaceNames,
    allAffectedNames: [activeWorkspaceName, ...sharedWorkspaceNames],
    topicIds: Array.from(topicIdSet),
  };
}

export function extractMilestoneIdFromBlockId(blockId: string): string | null {
  const m = /^ms_blk_(.+)_\d+_\d+$/.exec(blockId);
  return m ? m[1] : null;
}

export interface GroupableStudyBlock {
  id: string;
  workspace_id: string;
  status: string;
  plan_id?: string | null;
  subject: string;
  title: string;
  day_index: number;
}

export interface GroupableStudyPlan {
  id: string;
  workspace_id: string;
  name: string;
  start_date?: string | null;
  target_date: string;
}

export interface GroupableExamMilestone {
  id: string;
  workspace_id: string;
  title: string;
  target_date: string;
}

export interface GroupedPendingPlan<B extends GroupableStudyBlock> {
  plan: GroupableStudyPlan;
  blocks: B[];
}

export interface GroupedPendingTest<B extends GroupableStudyBlock> {
  milestoneId: string;
  title: string;
  targetDate: string | null;
  blocks: B[];
}

export interface GroupedPendingSessions<B extends GroupableStudyBlock> {
  planGroups: Array<GroupedPendingPlan<B>>;
  testGroups: Array<GroupedPendingTest<B>>;
  earlierSessions: B[];
}

export function groupPendingSessions<B extends GroupableStudyBlock>(params: {
  workspaceId: string;
  blocks: ReadonlyArray<B>;
  studyPlans: ReadonlyArray<GroupableStudyPlan>;
  examMilestones: ReadonlyArray<GroupableExamMilestone>;
}): GroupedPendingSessions<B> {
  const { workspaceId, blocks, studyPlans, examMilestones } = params;

  const wsPlans = studyPlans.filter((p) => p.workspace_id === workspaceId);
  const planById = new Map(wsPlans.map((p) => [p.id, p]));
  const milestoneById = new Map(
    examMilestones
      .filter((m) => m.workspace_id === workspaceId)
      .map((m) => [m.id, m]),
  );

  const planBlocksMap = new Map<string, B[]>();
  const testBlocksMap = new Map<string, B[]>();
  const earlierSessions: B[] = [];

  for (const b of blocks) {
    if (b.workspace_id !== workspaceId || b.status !== 'PENDING') continue;

    if (b.plan_id && planById.has(b.plan_id)) {
      const list = planBlocksMap.get(b.plan_id) ?? [];
      list.push(b);
      planBlocksMap.set(b.plan_id, list);
      continue;
    }

    const milestoneId = extractMilestoneIdFromBlockId(b.id);
    if (milestoneId) {
      const list = testBlocksMap.get(milestoneId) ?? [];
      list.push(b);
      testBlocksMap.set(milestoneId, list);
      continue;
    }

    earlierSessions.push(b);
  }

  const planGroups: Array<GroupedPendingPlan<B>> = wsPlans.map((plan) => ({
    plan,
    blocks: planBlocksMap.get(plan.id) ?? [],
  }));

  const testGroups: Array<GroupedPendingTest<B>> = [];
  for (const [milestoneId, msBlocks] of testBlocksMap.entries()) {
    const ms = milestoneById.get(milestoneId);
    testGroups.push({
      milestoneId,
      title: ms?.title ?? 'Test schedule',
      targetDate: ms?.target_date ?? null,
      blocks: msBlocks,
    });
  }

  return { planGroups, testGroups, earlierSessions };
}
