// Pure TypeScript unified dynamic catalog engine for both personal modes.
// Zero React Native / Expo imports so Vitest runs deterministically.
import type { TriExamId } from '../onboarding/onboardingGuard';
import type { SpreadTopicInput } from '../weekly/syllabusSpreader';
import {
  buildNursingAtomicTopicId,
  cleanNursingTopicTitle,
  cleanNursingUnitTitle,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { getUnitNumberFromLabel } from '../../seeds/nursing/nursingIdBridge';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';

export interface MinimalCanonicalTopicRow {
  id: string;
  title: string;
  subject: string;
  est_hours: number;
  mastery_status: string;
  pyq_frequency_label?: string | null;
  trap_2026_note?: string | null;
  course_guidance?: string | null;
  is_custom?: number | null;
  is_customized?: number | null;
}

export interface CatalogTopicItem {
  id: string;
  subject: string;
  title: string;
  mins: number;
  blocks: number;
  note?: string;
  meta: string;
  unitNumber?: number;
  unitTitle?: string;
  courseCode?: string;
  stakePill?: string;
  exams?: readonly TriExamId[];
  isCustom?: boolean;
  isSiAdv?: boolean;
}

export interface HerUnitGroup {
  unitKey: string;
  courseCode: string;
  subjectShort: string;
  unitNumber: number;
  unitTitle: string;
  hours: number;
  items: CatalogTopicItem[];
}

export interface HerCourseCatalog {
  courseCode: string;
  subjectShort: string;
  subjectName: string;
  stakePill: string;
  paperLabel: string;
  units: HerUnitGroup[];
}

export function getNursingCourseStakePill(examType: string): string {
  if (examType === 'UNIVERSITY_75') return '75M Univ';
  if (examType === 'COLLEGE_25') return '25M College';
  if (examType === 'INTERNSHIP_OSCE') return 'OSCE / Prac';
  return 'Sem Internal';
}

const VALID_TRI_EXAMS = new Set<TriExamId>([
  'jkbank_ba',
  'jkssb_ja',
  'jkpsi',
  'jkp_constable',
]);

function parseExamCsv(raw: string | null | undefined): TriExamId[] | undefined {
  if (!raw) return undefined;
  const parsed = raw
    .split(',')
    .map((s) => s.trim() as TriExamId)
    .filter((id) => VALID_TRI_EXAMS.has(id));
  return parsed.length > 0 ? parsed : undefined;
}

function belongsToNursingSemester(
  ct: MinimalCanonicalTopicRow,
  semester: NursingSemesterNumber,
): boolean {
  if (ct.id.startsWith(`cust_her_s${semester}_`)) return true;
  if (/^cust_her_s\d+_/.test(ct.id)) return false;
  if (ct.course_guidance && /^SEM\s*(\d+)/i.test(ct.course_guidance)) {
    const m = /^SEM\s*(\d+)/i.exec(ct.course_guidance);
    return m ? Number(m[1]) === semester : false;
  }
  return true;
}

/**
 * Dynamic official INC subtopic catalog across all 8 semesters (Sem 1-8).
 * Cleans raw PDF prefixes, attaches `Unit X · Title` note context to every subtopic,
 * and merges user custom topics (`is_custom === 1`) inline inside their matching unit.
 */
export function buildHerSemesterCatalog(
  semester: NursingSemesterNumber,
  canonicalTopics: readonly MinimalCanonicalTopicRow[] = [],
): HerCourseCatalog[] {
  const semSeed = getNursingSemesterSeed(semester);
  const customRows = canonicalTopics.filter(
    (ct) => (ct.is_custom ?? 0) === 1 && belongsToNursingSemester(ct, semester),
  );

  const seedIds = new Set<string>();
  const built = semSeed.courses.map((course) => {
    const stakePill = getNursingCourseStakePill(course.examType);
    const units: HerUnitGroup[] = course.units.map((unit) => {
      const cleanUnit = cleanNursingUnitTitle(unit.title);
      const unitContext = `Unit ${unit.unitNumber} · ${cleanUnit}`;
      const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
      const minsPerTopic = Math.max(
        30,
        Math.min(60, Math.round((unit.hours * 60) / 4 / rawTopics.length)),
      );
      const roundedMins = Math.round(minsPerTopic / 15) * 15 || 30;
      const items: CatalogTopicItem[] = rawTopics.map((raw, idx) => {
        const atomicId = buildNursingAtomicTopicId(semester, course.courseCode, unit.unitNumber, idx + 1);
        seedIds.add(atomicId);
        return {
          id: atomicId,
          subject: course.shortLabel,
          title: cleanNursingTopicTitle(raw.trim()),
          mins: Math.max(30, Math.min(60, roundedMins)),
          blocks: 1,
          note: unitContext,
          meta: unitContext,
          unitNumber: unit.unitNumber,
          unitTitle: cleanUnit,
          courseCode: course.courseCode,
          stakePill,
        };
      });
      return {
        unitKey: `${course.courseCode}_u${unit.unitNumber}`,
        courseCode: course.courseCode,
        subjectShort: course.shortLabel,
        unitNumber: unit.unitNumber,
        unitTitle: cleanUnit,
        hours: unit.hours,
        items,
      };
    });

    const courseCustom = customRows.filter(
      (ct) =>
        !seedIds.has(ct.id) &&
        (ct.subject === course.shortLabel ||
          (ct.course_guidance && ct.course_guidance.includes(course.courseCode))),
    );

    if (courseCustom.length > 0) {
      const unmatched: CatalogTopicItem[] = [];
      for (const ct of courseCustom) {
        const mins = Math.max(15, Math.min(180, Math.round((ct.est_hours || 0.75) * 60)));
        const unitNum = getUnitNumberFromLabel(ct.pyq_frequency_label);
        const matchUnit =
          unitNum !== null
            ? units.find((u) => u.unitNumber === unitNum)
            : units.find(
                (u) =>
                  ct.pyq_frequency_label &&
                  u.unitTitle.toLowerCase() === ct.pyq_frequency_label.toLowerCase(),
              );
        const item: CatalogTopicItem = {
          id: ct.id,
          subject: course.shortLabel,
          title: ct.title,
          mins,
          blocks: 1,
          note: ct.trap_2026_note?.trim() || (matchUnit ? `Unit ${matchUnit.unitNumber} · ${matchUnit.unitTitle}` : 'Custom topic'),
          meta: matchUnit ? `Unit ${matchUnit.unitNumber} · ${matchUnit.unitTitle}` : (ct.pyq_frequency_label || 'Custom Topics'),
          unitNumber: matchUnit?.unitNumber ?? 99,
          unitTitle: matchUnit?.unitTitle ?? (ct.pyq_frequency_label || 'Custom Topics'),
          courseCode: course.courseCode,
          stakePill,
          isCustom: true,
        };
        if (matchUnit) {
          matchUnit.items.push(item);
        } else {
          unmatched.push(item);
        }
      }
      if (unmatched.length > 0) {
        units.push({
          unitKey: `${course.courseCode}_u99_custom`,
          courseCode: course.courseCode,
          subjectShort: course.shortLabel,
          unitNumber: 99,
          unitTitle: 'Custom Topics',
          hours: 0,
          items: unmatched,
        });
      }
    }

    return {
      courseCode: course.courseCode,
      subjectShort: course.shortLabel,
      subjectName: course.subjectName,
      stakePill,
      paperLabel: course.paperBlueprintLabel,
      units,
    };
  });
  return built;
}

const HIS_SELF_STUDY_GROUP_ORDER: ReadonlyArray<{
  groupKey: string;
  groupLabel: string;
  subject: string;
  siAdvOnly?: boolean;
}> = [
  { groupKey: 'Computers', groupLabel: 'Computers', subject: 'Computers' },
  { groupKey: 'English', groupLabel: 'English', subject: 'English' },
  { groupKey: 'GA & J&K UT', groupLabel: 'GA & J&K UT', subject: 'GA & J&K UT' },
  {
    groupKey: 'JKP SI Advance Maths',
    groupLabel: 'JKP SI Advance Maths',
    subject: 'Quant & Maths',
    siAdvOnly: true,
  },
];

/**
 * Dynamic His Mode self-study catalog for `MAKE A PLAN` and manual builders.
 * - Includes Computers (13), English (19), GA & J&K UT (36), PLUS the 10 JKP SI Advance Maths
 *   (`BEYOND_MH`) chapters and inline user custom topics.
 * - Strictly excludes Maths Hero (`COVERED`) and `Reasoning` topics from Today/Plan card catalogs.
 * - Filters by `examFilter` (`ALL` includes SI ADV; `jkbank_ba`/`jkssb_ja`/`jkp_constable` exclude SI ADV).
 */
export function buildHisSelfStudyCatalog(options: {
  examFilter?: 'ALL' | TriExamId;
  canonicalTopics?: readonly MinimalCanonicalTopicRow[];
}): Array<{ groupKey: string; groupLabel: string; items: CatalogTopicItem[] }> {
  const examFilter = options.examFilter ?? 'ALL';
  const seedIds = new Set(TRI_EXAM_TOPICS.map((tp) => tp.id));
  const customRows = (options.canonicalTopics ?? []).filter(
    (ct) =>
      (ct.is_custom ?? 0) === 1 &&
      !ct.id.startsWith('cust_her_') &&
      !seedIds.has(ct.id),
  );

  return HIS_SELF_STUDY_GROUP_ORDER.map((grp) => {
    const seedItems: CatalogTopicItem[] = TRI_EXAM_TOPICS.filter((tp) => {
      if (tp.subject !== grp.subject) return false;
      if (grp.siAdvOnly && tp.mathsHeroStatus !== 'BEYOND_MH') return false;
      if (examFilter !== 'ALL' && !tp.exams.includes(examFilter)) return false;
      return true;
    }).map((tp) => ({
      id: tp.id,
      subject: tp.subject,
      title: tp.title,
      mins: 45,
      blocks: Math.max(1, Math.min(4, Math.round(tp.estHours / 0.75))),
      note: tp.beyondSyllabusNote,
      meta: tp.moduleLabel,
      exams: tp.exams,
      isSiAdv: tp.mathsHeroStatus === 'BEYOND_MH',
    }));

    const customItems: CatalogTopicItem[] = customRows
      .filter((ct) => ct.subject === grp.subject)
      .filter((ct) => {
        if (examFilter === 'ALL') return true;
        const exams = parseExamCsv(ct.course_guidance);
        return !exams || exams.includes(examFilter);
      })
      .map((ct) => {
        const mins = Math.max(15, Math.min(180, Math.round((ct.est_hours || 0.75) * 60)));
        return {
          id: ct.id,
          subject: ct.subject,
          title: ct.title,
          mins,
          blocks: Math.max(1, Math.min(4, Math.round(mins / 45))),
          note: ct.trap_2026_note?.trim() || undefined,
          meta: ct.pyq_frequency_label?.trim() || 'Custom',
          exams: parseExamCsv(ct.course_guidance),
          isCustom: true,
          isSiAdv: grp.siAdvOnly,
        };
      });

    return {
      groupKey: grp.groupKey,
      groupLabel: grp.groupLabel,
      items: [...seedItems, ...customItems],
    };
  }).filter((g) => g.items.length > 0);
}

/**
 * Counts actual expanded study blocks (matching `interleaveSpreadItems`) so PlanTargetSheet
 * overflow warnings and `FIT YD` are exact for 2×45M / 3×45M chapters.
 */
export function countExpandedSpreadBlocks(items: readonly SpreadTopicInput[]): number {
  let total = 0;
  for (const item of items) {
    total += Math.max(1, Math.min(8, Math.round(item.blocks ?? 1)));
  }
  return total;
}
