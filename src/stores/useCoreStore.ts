import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  completeRevisionWithGrade,
  schedule137Checkpoints,
} from '../core/engine/memoryEngine';
import {
  compileOrRebasePlan,
  stretchOrCompressPlan,
} from '../core/engine/planCompiler';
import {
  absorbMissedTasks,
  applyShortDayThrottle,
  rippleMissedTasks,
} from '../core/engine/rescheduler';
import { createNamespacedKvStorage } from '../core/storage/kvStorage';
import { addDays, getLogicalStudyDate } from '../core/time/studyDate';
import { buildInitialSeedState } from '../seeds/examPresets';
import { buildJkssbFullSchedule } from '../seeds/jkssbMaster62Day';
import type { ImportedExamDraft } from '../seeds/llmImportPrompt';
import type {
  CanonicalTopic,
  CourseFilterTag,
  DailyTask,
  ExamTopicBinding,
  PlanDaySlot,
  RecallGrade,
  RevisionCheckpoint,
  StudyDate,
  SubjectSection,
  ThemePreference,
  TopicStatus,
  WorkspaceProfile,
} from '../types/schema';

interface CoreState {
  activeProfileId: string;
  theme: ThemePreference;
  profiles: WorkspaceProfile[];
  sections: SubjectSection[];
  canonicalTopics: Record<string, CanonicalTopic>;
  bindings: ExamTopicBinding[];
  daySlots: PlanDaySlot[];
  tasks: DailyTask[];
  revisions: RevisionCheckpoint[];
  lastToast: string | null;
  lastDeferredTask: { taskId: string; previousDate: StudyDate } | null;

  clearToast: () => void;
  toggleTheme: () => void;
  setActiveProfile: (profileId: string) => void;
  toggleTaskComplete: (taskId: string) => void;
  deferTaskToTomorrow: (taskId: string) => void;
  undoLastDefer: () => void;
  addTaskLoggedMinutes: (taskId: string, minutes: number) => void;
  addQuickTask: (date: StudyDate, title: string, minutes: number, sectionId?: string) => void;
  toggleMaintenanceMode: () => void;
  applyShortDay: (today: StudyDate) => void;
  absorbBacklog: (today: StudyDate) => void;
  rippleBacklog: (today: StudyDate) => void;
  stretchPlan: (horizonDays: 45 | 60 | 90 | 120, today: StudyDate) => void;
  rebaseStartDate: (newStartDate: StudyDate) => void;
  cycleTopicConfidence: (canonicalTopicId: string) => void;
  setTopicStatus: (canonicalTopicId: string, status: TopicStatus, today: StudyDate, sectionId: string) => void;
  toggleSubtopic: (canonicalTopicId: string, subtopic: string, today: StudyDate, sectionId: string) => void;
  toggleBindingFilter: (bindingId: string, next: CourseFilterTag) => void;
  completeMemoryCheck: (checkpointId: string, grade: RecallGrade, today: StudyDate) => void;
  applyReallocation: (weakSectionId: string, donorSectionId: string | null) => void;
  importExamFromDraft: (draft: ImportedExamDraft, today: StudyDate) => { ok: boolean; message: string };
  replaceFromBackup: (core: Pick<
    CoreState,
    'activeProfileId' | 'theme' | 'profiles' | 'sections' | 'canonicalTopics' | 'bindings' | 'daySlots' | 'tasks' | 'revisions'
  >) => void;
}

const seed = buildInitialSeedState();

export const useCoreStore = create<CoreState>()(
  persist(
    (set, get) => ({
      ...seed,
      lastToast: null,
      lastDeferredTask: null,

      clearToast: () => set({ lastToast: null, lastDeferredTask: null }),

      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'LIGHT' ? 'DARK' : 'LIGHT' })),

      setActiveProfile: (profileId) =>
        set({ activeProfileId: profileId, lastToast: 'Switched study workspace.' }),

      toggleTaskComplete: (taskId) => {
        const s = get();
        const today = getLogicalStudyDate();
        const target = s.tasks.find((t) => t.id === taskId);
        if (!target) return;
        const nextDone = target.status !== 'COMPLETED';

        const tasks = s.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: nextDone ? ('COMPLETED' as const) : ('PENDING' as const),
                completedAtMs: nextDone ? Date.now() : undefined,
              }
            : t,
        );

        let revisions = s.revisions;
        let canonicalTopics = s.canonicalTopics;
        if (nextDone && target.topicIds.length > 0) {
          const activeProfile = s.profiles.find((p) => p.id === s.activeProfileId);
          for (const cid of target.topicIds) {
            const topic = canonicalTopics[cid];
            if (topic) {
              canonicalTopics = {
                ...canonicalTopics,
                [cid]: { ...topic, status: 'FIRST_PASS_DONE', lastStudiedDate: today },
              };
              revisions = schedule137Checkpoints({
                existing: revisions,
                profileId: s.activeProfileId,
                canonicalTopicId: cid,
                sectionId: target.sectionId ?? 'sec_jkssb_comp',
                completedDate: today,
                mode: activeProfile?.mode ?? 'EXAM_TARGET',
              });
            }
          }
        } else if (!nextDone && target.topicIds.length > 0) {
          const topicIdSet = new Set(target.topicIds);
          revisions = revisions.filter(
            (r) =>
              !(
                r.profileId === s.activeProfileId &&
                topicIdSet.has(r.canonicalTopicId) &&
                r.status === 'PENDING'
              ),
          );
          for (const cid of target.topicIds) {
            const topic = canonicalTopics[cid];
            if (topic && topic.status === 'FIRST_PASS_DONE') {
              canonicalTopics = {
                ...canonicalTopics,
                [cid]: { ...topic, status: 'NOT_STARTED' },
              };
            }
          }
        }

        set({
          tasks,
          revisions,
          canonicalTopics,
          lastDeferredTask: null,
          lastToast: nextDone ? 'Marked done. Scheduled quick memory checks.' : 'Marked incomplete.',
        });
      },

      deferTaskToTomorrow: (taskId) => {
        const s = get();
        const target = s.tasks.find((t) => t.id === taskId);
        if (!target) return;
        const nextDate = addDays(target.scheduledDate, 1);
        set({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, scheduledDate: nextDate } : t,
          ),
          lastDeferredTask: { taskId, previousDate: target.scheduledDate },
          lastToast: 'Moved to tomorrow.',
        });
      },

      undoLastDefer: () => {
        const s = get();
        if (!s.lastDeferredTask) return;
        const { taskId, previousDate } = s.lastDeferredTask;
        set({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, scheduledDate: previousDate } : t,
          ),
          lastDeferredTask: null,
          lastToast: 'Restored to original day.',
        });
      },

      addTaskLoggedMinutes: (taskId, minutes) => {
        if (minutes <= 0) return;
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  loggedMinutes: t.loggedMinutes + minutes,
                  status:
                    t.loggedMinutes + minutes >= t.plannedMinutes ? 'COMPLETED' : 'PARTIAL',
                }
              : t,
          ),
          lastToast: `Saved ${minutes} min to your daily total.`,
        }));
      },

      addQuickTask: (date, title, minutes, sectionId) => {
        const clean = title.trim();
        if (!clean) return;
        const s = get();
        const next: DailyTask = {
          id: `custom_${Date.now()}`,
          profileId: s.activeProfileId,
          scheduledDate: date,
          sectionId,
          topicIds: [],
          kind: 'STUDY_TOPIC',
          title: clean,
          plannedMinutes: Math.max(10, Math.min(240, minutes)),
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: false,
          isCatchUp: false,
        };
        set({ tasks: [...s.tasks, next], lastToast: 'Added to your day.' });
      },

      toggleMaintenanceMode: () => {
        set((s) => {
          const profiles = s.profiles.map((p) =>
            p.id === s.activeProfileId ? { ...p, isMaintenanceMode: !p.isMaintenanceMode } : p,
          );
          const nowOn = profiles.find((p) => p.id === s.activeProfileId)?.isMaintenanceMode;
          return {
            profiles,
            lastToast: nowOn
              ? '90-min Maintenance Mode turned on.'
              : 'Returned to normal study schedule.',
          };
        });
      },

      applyShortDay: (today) => {
        const s = get();
        const result = applyShortDayThrottle({ allTasks: s.tasks, today, targetMinutes: 120 });
        set({
          tasks: result.updatedTasks,
          lastToast:
            result.deferredCount > 0
              ? `Short day set (2h). Moved ${result.deferredCount} task(s) to tomorrow.`
              : 'Today already fits inside 2 hours.',
        });
      },

      absorbBacklog: (today) => {
        const s = get();
        const profile = s.profiles.find((p) => p.id === s.activeProfileId);
        if (!profile) return;
        const daySlotsMap = Object.fromEntries(
          s.daySlots.filter((d) => d.profileId === profile.id).map((d) => [d.date, d]),
        );
        const bindingsByTopic = Object.fromEntries(
          s.bindings.filter((b) => b.profileId === profile.id).map((b) => [b.canonicalTopicId, b]),
        );
        const res = absorbMissedTasks({
          allTasks: s.tasks,
          daySlots: daySlotsMap,
          bindingsByTopicId: bindingsByTopic,
          profile,
          today,
          batchId: String(Date.now()),
        });
        set({
          tasks: res.updatedTasks,
          lastToast:
            res.overflowMinutes > 0
              ? `Added catch-up blocks (${res.overflowMinutes} min left — consider pushing 1 day).`
              : `Spread unfinished work cleanly across upcoming days.`,
        });
      },

      rippleBacklog: (today) => {
        const s = get();
        const res = rippleMissedTasks({
          allTasks: s.tasks,
          daySlots: s.daySlots.filter((d) => d.profileId === s.activeProfileId),
          today,
        });
        set({
          tasks: res.updatedTasks,
          lastToast: `Pushed ${res.shiftedTaskCount} task(s) forward. Sunday mocks stayed pinned.`,
        });
      },

      stretchPlan: (horizonDays, today) => {
        const s = get();
        const profile = s.profiles.find((p) => p.id === s.activeProfileId);
        if (!profile) return;
        const res = stretchOrCompressPlan({
          profile,
          horizonDays,
          sections: s.sections.filter((sec) => sec.profileId === profile.id),
          bindings: s.bindings.filter((b) => b.profileId === profile.id),
          canonicalById: s.canonicalTopics,
          existingSlots: s.daySlots.filter((d) => d.profileId === profile.id),
          existingTasks: s.tasks.filter((t) => t.profileId === profile.id),
          today,
        });

        const otherSlots = s.daySlots.filter((d) => d.profileId !== profile.id);
        const otherTasks = s.tasks.filter((t) => t.profileId !== profile.id);
        const profiles = s.profiles.map((p) =>
          p.id === profile.id ? { ...p, horizonDays, targetDate: res.newTargetDate } : p,
        );

        set({
          profiles,
          daySlots: [...otherSlots, ...res.daySlots],
          tasks: [...otherTasks, ...res.tasks],
          lastToast: res.mockPacing.summaryText,
        });
      },

      rebaseStartDate: (newStartDate) => {
        const s = get();
        const profile = s.profiles.find((p) => p.id === s.activeProfileId);
        if (!profile) return;

        const otherSlots = s.daySlots.filter((d) => d.profileId !== profile.id);
        const otherTasks = s.tasks.filter((t) => t.profileId !== profile.id);

        if (profile.templateId === 'JKSSB_JA') {
          const rebuilt = buildJkssbFullSchedule(newStartDate);
          const newTargetDate = addDays(newStartDate, 61);
          const newPeakStartDate = addDays(newStartDate, 17);
          const profiles = s.profiles.map((p) =>
            p.id === profile.id
              ? {
                  ...p,
                  startDate: newStartDate,
                  targetDate: newTargetDate,
                  peakStartDate: newPeakStartDate,
                  horizonDays: 62,
                }
              : p,
          );
          set({
            profiles,
            daySlots: [...otherSlots, ...rebuilt.daySlots],
            tasks: [...otherTasks, ...rebuilt.tasks],
            lastToast: `Rebased 62-day plan to start ${newStartDate}.`,
          });
          return;
        }

        const horizon = profile.horizonDays ?? 60;
        const newTargetDate = addDays(newStartDate, Math.max(1, horizon - 1));
        const nextProfile: WorkspaceProfile = {
          ...profile,
          startDate: newStartDate,
          targetDate: newTargetDate,
        };
        const compiled = compileOrRebasePlan({
          profile: nextProfile,
          sections: s.sections.filter((sec) => sec.profileId === profile.id),
          bindings: s.bindings.filter((b) => b.profileId === profile.id),
          canonicalById: s.canonicalTopics,
          existingSlots: [],
          existingTasks: [],
          rebaseFromDate: newStartDate,
          targetDate: newTargetDate,
        });
        set({
          profiles: s.profiles.map((p) => (p.id === profile.id ? nextProfile : p)),
          daySlots: [...otherSlots, ...compiled.daySlots],
          tasks: [...otherTasks, ...compiled.tasks],
          lastToast: `Rebased plan to start ${newStartDate}.`,
        });
      },

      cycleTopicConfidence: (canonicalTopicId) => {
        set((s) => {
          const t = s.canonicalTopics[canonicalTopicId];
          if (!t) return s;
          const nextConf = t.confidence === 3 ? 1 : ((t.confidence + 1) as 1 | 2 | 3);
          return {
            canonicalTopics: {
              ...s.canonicalTopics,
              [canonicalTopicId]: { ...t, confidence: nextConf },
            },
          };
        });
      },

      setTopicStatus: (canonicalTopicId, status, today, sectionId) => {
        const s = get();
        const t = s.canonicalTopics[canonicalTopicId];
        if (!t) return;
        const profile = s.profiles.find((p) => p.id === s.activeProfileId);
        const nextRevs =
          status === 'FIRST_PASS_DONE' || status === 'MASTERED'
            ? schedule137Checkpoints({
                existing: s.revisions,
                profileId: s.activeProfileId,
                canonicalTopicId,
                sectionId,
                completedDate: today,
                mode: profile?.mode ?? 'EXAM_TARGET',
              })
            : s.revisions.filter(
                (r) =>
                  !(
                    r.profileId === s.activeProfileId &&
                    r.canonicalTopicId === canonicalTopicId &&
                    r.status === 'PENDING'
                  ),
              );
        set({
          canonicalTopics: {
            ...s.canonicalTopics,
            [canonicalTopicId]: { ...t, status, lastStudiedDate: today },
          },
          revisions: nextRevs,
        });
      },

      toggleSubtopic: (canonicalTopicId, subtopic, today, sectionId) => {
        const s = get();
        const t = s.canonicalTopics[canonicalTopicId];
        if (!t) return;
        const current = t.completedSubtopics ?? [];
        const exists = current.includes(subtopic);
        const nextCompleted = exists
          ? current.filter((item) => item !== subtopic)
          : [...current, subtopic];
        const allDone = t.subtopics.length > 0 && nextCompleted.length >= t.subtopics.length;
        const nextStatus: TopicStatus = allDone
          ? 'FIRST_PASS_DONE'
          : nextCompleted.length > 0
          ? 'IN_PROGRESS'
          : 'NOT_STARTED';

        const profile = s.profiles.find((p) => p.id === s.activeProfileId);
        const nextRevs = allDone
          ? schedule137Checkpoints({
              existing: s.revisions,
              profileId: s.activeProfileId,
              canonicalTopicId,
              sectionId,
              completedDate: today,
              mode: profile?.mode ?? 'EXAM_TARGET',
            })
          : s.revisions.filter(
              (r) =>
                !(
                  r.profileId === s.activeProfileId &&
                  r.canonicalTopicId === canonicalTopicId &&
                  r.status === 'PENDING'
                ),
            );

        set({
          canonicalTopics: {
            ...s.canonicalTopics,
            [canonicalTopicId]: {
              ...t,
              completedSubtopics: nextCompleted,
              status: nextStatus,
              lastStudiedDate: today,
            },
          },
          revisions: nextRevs,
          lastToast: allDone ? `Completed all sub-topics in "${t.title}".` : s.lastToast,
        });
      },

      toggleBindingFilter: (bindingId, next) => {
        set((s) => ({
          bindings: s.bindings.map((b) =>
            b.id === bindingId ? { ...b, courseFilter: next } : b,
          ),
        }));
      },

      completeMemoryCheck: (checkpointId, grade, today) => {
        set((s) => ({
          revisions: completeRevisionWithGrade({
            existing: s.revisions,
            checkpointId,
            grade,
            today,
          }),
          lastToast:
            grade === 'FRAGILE'
              ? 'We will ask you again in 2 days.'
              : 'Memory check saved.',
        }));
      },

      applyReallocation: (weakSectionId, donorSectionId) => {
        set((s) => ({
          sections: s.sections.map((sec) => {
            if (sec.id === weakSectionId) {
              return { ...sec, floorDailyMinutes: sec.floorDailyMinutes + 30 };
            }
            if (donorSectionId && sec.id === donorSectionId) {
              return { ...sec, floorDailyMinutes: Math.max(30, sec.floorDailyMinutes - 30) };
            }
            return sec;
          }),
          lastToast: 'Updated daily subject time (+30 min/day for weak subject).',
        }));
      },

      importExamFromDraft: (draft, today) => {
        if (!draft?.name || !Array.isArray(draft.sections) || draft.sections.length === 0) {
          return { ok: false, message: 'JSON must include a name and at least one section.' };
        }
        const s = get();
        const pid = `profile_custom_${Date.now()}`;
        const horizon = Math.max(14, Math.min(365, draft.horizonDays ?? 60));
        const targetDate = addDays(today, horizon - 1);

        const newProfile: WorkspaceProfile = {
          id: pid,
          name: draft.name,
          shortLabel: draft.shortLabel ?? draft.name.slice(0, 14),
          mode: 'EXAM_TARGET',
          templateId: 'CUSTOM',
          createdAtMs: Date.now(),
          dayRolloverHour: 4,
          startDate: today,
          targetDate,
          horizonDays: horizon,
          isMaintenanceMode: false,
          dailyMinutes: {
            floor: draft.dailyFloorMinutes ?? 240,
            peak: draft.dailyPeakMinutes ?? 360,
            maintenance: 90,
            maxCatchUpExtra: 45,
          },
          activeTiers: { COMP: ['T1', 'T2', 'T3'], MATH: ['T1', 'T2', 'T3'], REAS: ['T1', 'T2', 'T3'], ENG: ['T1', 'T2', 'T3'], GK: ['T1', 'T2', 'T3'] },
          examSpec: {
            totalSelectionMarks: draft.writtenMaxMarks ?? 100,
            writtenMaxMarks: draft.writtenMaxMarks ?? 100,
            totalQuestions: draft.totalQuestions ?? 100,
            durationMinutes: draft.durationMinutes ?? 90,
            marksPerCorrect: 1,
            negativePerWrong: draft.negativePerWrong ?? 0.25,
            wrongAnswerCap: draft.wrongAnswerCap ?? 15,
            discardedQuestionRule: 'PRO_RATA',
            categoryCutoffs: { OM: Math.round((draft.writtenMaxMarks ?? 100) * 0.65) },
            selectedCategory: 'OM',
            attemptOrder: [],
            mockPlatforms: ['Testbook', 'Adda247'],
          },
          enabledModules: {
            TYPING_SKILL: false,
            MOCK_ANALYTICS: true,
            MISTAKE_NOTEBOOK: true,
            VOCAB_COUNTER: true,
            SPACED_137: true,
            EXAM_TIMER_80M: true,
            MAINTENANCE_MODE: true,
          },
        };

        const newSections: SubjectSection[] = [];
        const newCanonical = { ...s.canonicalTopics };
        const newBindings: ExamTopicBinding[] = [];

        draft.sections.forEach((sec, idx) => {
          const sid = `sec_${pid}_${idx}`;
          newSections.push({
            id: sid,
            profileId: pid,
            name: sec.name,
            shortName: sec.shortName || sec.name,
            accentHex: ['#0F766E', '#2563EB', '#6366F1', '#D97706'][idx % 4],
            maxMarks: sec.maxMarks,
            targetMarks: sec.targetMarks,
            floorDailyMinutes: sec.floorDailyMinutes ?? 45,
            peakDailyMinutes: sec.peakDailyMinutes ?? 75,
            order: idx + 1,
          });
          (sec.topics ?? []).forEach((t, tIdx) => {
            const key =
              t.canonicalKey?.trim() ||
              `custom_${t.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 28)}`;
            const existingMatch = Object.values(newCanonical).find((c) => c.canonicalKey === key);
            const cid = existingMatch ? existingMatch.id : `ct_${key}_${tIdx}`;
            if (!existingMatch) {
              newCanonical[cid] = {
                id: cid,
                canonicalKey: key,
                subjectCategory: 'GK',
                tier: t.tier ?? 'T1',
                title: t.title,
                subtopics: t.subtopics ?? [],
                status: 'NOT_STARTED',
                confidence: 2,
                totalLoggedMinutes: 0,
              };
            }
            newBindings.push({
              id: `bind_${pid}_${cid}`,
              profileId: pid,
              canonicalTopicId: cid,
              sectionId: sid,
              unitTitle: sec.shortName || sec.name,
              courseFilter: t.courseFilter ?? 'KEEP',
              tier: t.tier ?? 'T1',
              estimatedMinutes: t.estimatedMinutes ?? 60,
              pyqStats: t.pyqQuestions
                ? { totalQuestions: t.pyqQuestions, papersAppeared: 1, totalPapers: 1 }
                : undefined,
              resources: [],
            });
          });
        });

        const compiled = compileOrRebasePlan({
          profile: newProfile,
          sections: newSections,
          bindings: newBindings,
          canonicalById: newCanonical,
          existingSlots: [],
          existingTasks: [],
          rebaseFromDate: today,
          targetDate,
        });

        set({
          activeProfileId: pid,
          profiles: [...s.profiles, newProfile],
          sections: [...s.sections, ...newSections],
          canonicalTopics: newCanonical,
          bindings: [...s.bindings, ...newBindings],
          daySlots: [...s.daySlots, ...compiled.daySlots],
          tasks: [...s.tasks, ...compiled.tasks],
          lastToast: `Created "${newProfile.name}" with ${compiled.tasks.length} scheduled tasks.`,
        });
        return { ok: true, message: `Imported "${newProfile.name}" successfully.` };
      },

      replaceFromBackup: (core) => set({ ...core, lastToast: 'Restored study data safely.' }),
    }),
    {
      name: 'state',
      storage: createJSONStorage(() => createNamespacedKvStorage('core')),
      partialize: (s) => ({
        activeProfileId: s.activeProfileId,
        theme: s.theme,
        profiles: s.profiles,
        sections: s.sections,
        canonicalTopics: s.canonicalTopics,
        bindings: s.bindings,
        daySlots: s.daySlots,
        tasks: s.tasks,
        revisions: s.revisions,
      }),
    },
  ),
);
