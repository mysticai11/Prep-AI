// Pure TypeScript bridge between concise Sem 3 chapters (`s3c_*`) and official verbatim INC
// atomic topic IDs (`inc_s<sem>_<course>_u<unit>_t<1-based-idx>`). Zero RN / Expo imports.
import {
  buildNursingAtomicTopicId,
  cleanNursingTopicTitle,
  cleanNursingUnitTitle,
  getNursingSemesterSeed,
  INC_BSC_NURSING_SEMESTERS,
  type NursingSemesterNumber,
} from './incBscNursingCurriculum';
import {
  SEM3_CLEAN_CHAPTERS,
  type Sem3CleanChapter,
} from './sem3CleanChapters';

const CLEAN_BY_ID = new Map<string, Sem3CleanChapter>(
  SEM3_CLEAN_CHAPTERS.map((ch) => [ch.id, ch]),
);

const SEM3_UNIT_ATOMIC_IDS = new Map<string, string[]>();
const ATOMIC_TO_CLEAN = new Map<string, Sem3CleanChapter>();

function getUnitKey(courseCode: string, unitNumber: number): string {
  return `${courseCode}::${unitNumber}`;
}

(function initBridgeIndex() {
  const sem3 = INC_BSC_NURSING_SEMESTERS.find((s) => s.semester === 3);
  if (!sem3) return;
  for (const course of sem3.courses) {
    for (const unit of course.units) {
      const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
      const atomicIds = rawTopics.map((_, idx) =>
        buildNursingAtomicTopicId(3, course.courseCode, unit.unitNumber, idx + 1),
      );
      SEM3_UNIT_ATOMIC_IDS.set(getUnitKey(course.courseCode, unit.unitNumber), atomicIds);
    }
  }
  for (const ch of SEM3_CLEAN_CHAPTERS) {
    const atomics = SEM3_UNIT_ATOMIC_IDS.get(getUnitKey(ch.courseCode, ch.incUnitNumber)) ?? [];
    for (const id of atomics) {
      if (!ATOMIC_TO_CLEAN.has(id)) {
        ATOMIC_TO_CLEAN.set(id, ch);
      }
    }
  }
})();

export function getCleanChapterById(id: string): Sem3CleanChapter | null {
  return CLEAN_BY_ID.get(id) ?? null;
}

export function getAtomicIdsForCleanChapterId(id: string): string[] {
  const ch = CLEAN_BY_ID.get(id);
  if (!ch) return [];
  return [...(SEM3_UNIT_ATOMIC_IDS.get(getUnitKey(ch.courseCode, ch.incUnitNumber)) ?? [])];
}

/**
 * Expands a mixed list of `s3c_*` clean chapter IDs and `inc_s*` atomic IDs into a deduplicated
 * array of atomic `inc_s*` IDs (so `SPREAD TEST` and Class Test syncing always match Syllabus).
 */
export function expandCleanOrAtomicIdsToAtomic(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const clean = CLEAN_BY_ID.get(id);
    if (clean) {
      const atomics = SEM3_UNIT_ATOMIC_IDS.get(getUnitKey(clean.courseCode, clean.incUnitNumber)) ?? [];
      for (const aId of atomics) {
        if (!seen.has(aId)) {
          seen.add(aId);
          out.push(aId);
        }
      }
    } else if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function findCleanChapterForAtomicId(topicId: string): Sem3CleanChapter | null {
  return CLEAN_BY_ID.get(topicId) ?? ATOMIC_TO_CLEAN.get(topicId) ?? null;
}

export function isCleanOrAtomicTopicDone(
  topicId: string,
  doneIds: ReadonlySet<string>,
): boolean {
  if (doneIds.has(topicId)) return true;
  const ch = CLEAN_BY_ID.get(topicId);
  if (!ch) return false;
  const atomics = SEM3_UNIT_ATOMIC_IDS.get(getUnitKey(ch.courseCode, ch.incUnitNumber)) ?? [];
  return atomics.length > 0 && atomics.every((id) => doneIds.has(id));
}

export function resolveMilestoneProgress(
  topicIds: readonly string[],
  doneIds: ReadonlySet<string>,
): { done: number; total: number; leftIds: string[] } {
  let done = 0;
  const leftIds: string[] = [];
  for (const id of topicIds) {
    if (isCleanOrAtomicTopicDone(id, doneIds)) {
      done += 1;
    } else {
      leftIds.push(id);
    }
  }
  return { done, total: topicIds.length, leftIds };
}

export interface IncAtomicSeedInfo {
  id: string;
  semester: NursingSemesterNumber;
  courseCode: string;
  subject: string;
  unitNumber: number;
  unitHeaderLabel: string;
  title: string;
  estHours: number;
  isUniversity: boolean;
  mandatoryNote: string | null;
  guidance: string;
}

const INC_ATOMIC_INDEX = new Map<string, IncAtomicSeedInfo>();

(function initAllIncAtomicIndex() {
  for (const semSeed of INC_BSC_NURSING_SEMESTERS) {
    for (const course of semSeed.courses) {
      for (const unit of course.units) {
        const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
        const minsPerTopic = Math.max(
          30,
          Math.min(60, Math.round((unit.hours * 60) / 4 / rawTopics.length)),
        );
        const estHours = Math.round((minsPerTopic / 60) * 100) / 100;
        const unitHeaderLabel = `Unit ${unit.unitNumber} · ${cleanNursingUnitTitle(unit.title)}`;
        for (let i = 0; i < rawTopics.length; i += 1) {
          const id = buildNursingAtomicTopicId(
            semSeed.semester,
            course.courseCode,
            unit.unitNumber,
            i + 1,
          );
          INC_ATOMIC_INDEX.set(id, {
            id,
            semester: semSeed.semester,
            courseCode: course.courseCode,
            subject: course.shortLabel,
            unitNumber: unit.unitNumber,
            unitHeaderLabel,
            title: cleanNursingTopicTitle(rawTopics[i].trim()),
            estHours,
            isUniversity: course.examType === 'UNIVERSITY_75',
            mandatoryNote: course.mandatoryModule ? `Mandatory: ${course.mandatoryModule}` : null,
            guidance: course.paperBlueprintLabel,
          });
        }
      }
    }
  }
})();

export function findIncAtomicSeedById(topicId: string): IncAtomicSeedInfo | null {
  return INC_ATOMIC_INDEX.get(topicId) ?? null;
}

/**
 * Returns subject tag list for the active Nursing semester (no hardcoded Sem 3 tags on other semesters).
 */
export function getNursingSubjectTags(semester: NursingSemesterNumber): string[] {
  const semSeed = getNursingSemesterSeed(semester);
  const labels = semSeed.courses.map((c) => c.shortLabel);
  return ['General', ...labels];
}

export function getUnitNumberFromLabel(unitLabel: string | null | undefined): number | null {
  if (!unitLabel) return null;
  const m = /Unit\s+(\d+)/i.exec(unitLabel);
  return m ? Number(m[1]) : null;
}

export function getNursingCourseStake(
  semester: NursingSemesterNumber,
  subjectOrCode: string | null | undefined,
): { subjectName: string; stakePill: string; stakeDetail: string } | null {
  if (!subjectOrCode) return null;
  const key = subjectOrCode.trim().toLowerCase();
  const semSeed = getNursingSemesterSeed(semester);
  const course = semSeed.courses.find(
    (c) =>
      c.courseCode.toLowerCase() === key ||
      c.shortLabel.toLowerCase() === key ||
      c.subjectName.toLowerCase() === key ||
      key.includes(c.shortLabel.toLowerCase()),
  );
  if (!course) return null;
  const stakePill =
    course.examType === 'UNIVERSITY_75'
      ? '75M Univ'
      : course.examType === 'COLLEGE_25'
        ? '25M College'
        : course.examType === 'INTERNSHIP_OSCE'
          ? 'OSCE / Prac'
          : 'Sem Internal';
  return {
    subjectName: course.subjectName,
    stakePill,
    stakeDetail: course.paperBlueprintLabel,
  };
}

/**
 * Expands any legacy `s3c_*` IDs inside an exam_milestone row to official 1-based `inc_s3_*` atomic IDs.
 */
export function upgradeLegacyS3cMilestoneIds(ids: readonly string[]): {
  nextIds: string[];
  changed: boolean;
} {
  const hasLegacy = ids.some((id) => id.startsWith('s3c_'));
  if (!hasLegacy) {
    return { nextIds: [...ids], changed: false };
  }
  const expanded = expandCleanOrAtomicIdsToAtomic(ids);
  return { nextIds: expanded, changed: true };
}

/**
 * Returns `Unit X · Clean Title` context for any legacy `s3c_*` or official `inc_s*` topic ID.
 */
export function findLegacyS3cUnitContext(topicId: string | null | undefined): string | null {
  if (!topicId) return null;
  const inc = INC_ATOMIC_INDEX.get(topicId);
  if (inc) return inc.unitHeaderLabel;
  const ch = CLEAN_BY_ID.get(topicId);
  if (ch) {
    return ch.unitLabel;
  }
  return null;
}
