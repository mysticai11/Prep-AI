import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbStudyBlockRow,
  DbSubjectConfigRow,
  DbWorkspaceRow,
  DbWorkspaceTopicRow,
} from '../../db/repository';
import { formatCourseClassTitle } from '../../core/schedule';

export interface CompileCurriculumOptions {
  workspace: DbWorkspaceRow;
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  horizonDays?: number;
  existingBlocks?: DbStudyBlockRow[];
  preserveDone?: boolean;
  startFromDay?: number;
  subjectConfigs?: DbSubjectConfigRow[];
  courseClasses?: DbCourseClassRow[];
}

/**
 * Pure TypeScript Dynamic Progressive Curriculum Compiler (60–120 days).
 * Walks yield-sorted canonical topics progressively:
 *  - Mon–Fri: Blocked Foundation (first 55%) -> Interleaved Speed + Wed/Fri Sectionals
 *  - Saturday: Closed-Book FSRS Hypercorrection Retest + Blackbook Sweep + Speed Gym
 *  - Sunday: Anchored Full Mock (CBT / 2-Pass OMR) + 5-Bucket Error Autopsy
 *  - Final taper_days: Exam-hour simulation + Safe Taper Cram (zero heavy new topics)
 * Smart Merge preserves EVERY DONE block untouched.
 */
export function compileProgressiveCurriculum(opts: CompileCurriculumOptions): DbStudyBlockRow[] {
  const {
    workspace,
    canonicalTopics,
    workspaceTopics,
    existingBlocks = [],
    preserveDone = true,
    startFromDay = 1,
    subjectConfigs = [],
    courseClasses = [],
  } = opts;

  const classConfigBySub = new Map<string, DbSubjectConfigRow>();
  for (const sc of subjectConfigs) {
    if (sc.workspace_id === workspace.id && sc.tracking_mode === 'class_based') {
      classConfigBySub.set(sc.subject_id, sc);
    }
  }
  const classQueueBySub = new Map<string, DbCourseClassRow[]>();
  const classCursorBySub = new Map<string, number>();
  for (const [subId] of classConfigBySub) {
    const queue = courseClasses
      .filter(
        (c) => c.workspace_id === workspace.id && c.subject_id === subId && c.status === 'PENDING',
      )
      .sort((a, b) => a.class_number - b.class_number);
    classQueueBySub.set(subId, queue);
    classCursorBySub.set(subId, 0);
  }

  const isGeneral = workspace.is_dated === 0;
  const totalDays = isGeneral
    ? 14
    : Math.max(28, Math.min(120, opts.horizonDays ?? Math.max(60, workspace.pace_weeks * 7)));
  const taperDays = isGeneral ? 0 : Math.min(14, Math.max(5, workspace.taper_days || 10));
  const taperStartDay = totalDays - taperDays + 1;

  const linkMap = new Map<string, DbWorkspaceTopicRow>();
  for (const wt of workspaceTopics) {
    if (wt.workspace_id === workspace.id) linkMap.set(wt.topic_id, wt);
  }

  let subjects: string[] = ['Computers', 'Maths', 'GK & J&K', 'English'];
  try {
    subjects = JSON.parse(workspace.subjects_json);
  } catch {
    // keep default
  }

  // Group linked non-skipped topics by subject, sorted highest pts/hr first
  const bySubject = new Map<string, DbCanonicalTopicRow[]>();
  for (const sub of subjects) {
    const list = canonicalTopics
      .filter((t) => t.subject === sub && linkMap.has(t.id) && t.skipped !== 1)
      .sort((a, b) => {
        const wa = linkMap.get(a.id)?.exam_weight ?? 1;
        const wb = linkMap.get(b.id)?.exam_weight ?? 1;
        const ya = (a.yield_marks * wa) / Math.max(0.5, a.est_hours);
        const yb = (b.yield_marks * wb) / Math.max(0.5, b.est_hours);
        return yb - ya;
      });
    if (list.length > 0) bySubject.set(sub, list);
  }

  const preservedBlocks = preserveDone
    ? existingBlocks.filter(
        (b) =>
          b.workspace_id === workspace.id &&
          (b.status === 'DONE' || (b.is_custom ?? 0) === 1),
      )
    : [];
  const preservedByDay = new Map<number, DbStudyBlockRow[]>();
  for (const b of preservedBlocks) {
    const arr = preservedByDay.get(b.day_index) ?? [];
    arr.push(b);
    preservedByDay.set(b.day_index, arr);
  }

  const compiled: DbStudyBlockRow[] = [];
  const subjectCursor = new Map<string, number>();
  const activeSubjects = subjects.filter(
    (s) => (bySubject.get(s)?.length ?? 0) > 0 || classConfigBySub.has(s),
  );
  const hasTyping = workspace.typing_benchmark_wpm > 0;
  let seq = 0;

  const pickNextTopic = (sub: string, phase: 'FOUNDATION' | 'INTERLEAVED'): DbCanonicalTopicRow | null => {
    const pool = bySubject.get(sub);
    if (!pool || pool.length === 0) return null;
    const idx = subjectCursor.get(sub) ?? 0;
    subjectCursor.set(sub, idx + 1);
    if (phase === 'FOUNDATION') {
      return pool[idx % pool.length];
    }
    // Interleaved phase cycles backwards from toughest/highest-yield pairs
    return pool[(idx * 2 + 1) % pool.length];
  };

  for (let day = 1; day <= totalDays; day++) {
    const existingPreservedForDay = preservedByDay.get(day) ?? [];
    if (preserveDone && day < startFromDay && existingPreservedForDay.length > 0) {
      compiled.push(...existingPreservedForDay);
      continue;
    }
    if (preserveDone && existingPreservedForDay.length > 0) {
      // Keep every completed and custom block on this day
      compiled.push(...existingPreservedForDay);
      if (day < startFromDay) {
        const pendingKeep = existingBlocks.filter(
          (b) =>
            b.workspace_id === workspace.id &&
            b.day_index === day &&
            b.status === 'PENDING' &&
            (b.is_custom ?? 0) !== 1,
        );
        compiled.push(...pendingKeep);
        continue;
      }
      const doneCountToday = existingPreservedForDay.filter((b) => b.status === 'DONE').length;
      if (doneCountToday >= 3) continue;
    }

    const idPrefix = `pg_${workspace.id}_d${day}`;
    const isTaper = !isGeneral && day >= taperStartDay;
    const dow = (day - 1) % 7; // 0..4 weekday, 5=Saturday, 6=Sunday
    const phaseRatio = day / Math.max(1, taperStartDay - 1);
    const phase: 'FOUNDATION' | 'INTERLEAVED' = phaseRatio <= 0.58 ? 'FOUNDATION' : 'INTERLEAVED';

    if (isTaper) {
      const daysLeft = totalDays - day;
      compiled.push(
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title:
            daysLeft <= 2
              ? `Light revision & rest`
              : `Practice Test (${workspace.total_questions} Qs)`,
          subject: activeSubjects[0] ?? 'Computers',
          mins: daysLeft <= 2 ? 60 : 90,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Quick mistake & vocab review',
          subject: activeSubjects.includes('English') ? 'English' : activeSubjects[0] ?? 'GK & J&K',
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
      if (hasTyping) {
        compiled.push({
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: workspace.id === 'ssc' ? 'Typing practice (15 min)' : 'Typing practice (10 min)',
          subject: 'Computers',
          mins: 30,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        });
      }
      continue;
    }

    if (!isGeneral && dow === 6) {
      // Anchored Sunday Full Mock Day
      compiled.push(
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: `Full Practice Test (${workspace.total_questions} Qs)`,
          subject: activeSubjects[0] ?? 'Computers',
          mins: Math.min(120, Math.max(60, workspace.total_questions)),
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Check test mistakes & weak topics',
          subject: activeSubjects.includes('GK & J&K') ? 'GK & J&K' : activeSubjects[0] ?? 'Maths',
          mins: 60,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
      if (hasTyping) {
        compiled.push({
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Typing practice',
          subject: 'Computers',
          mins: 25,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        });
      }
      continue;
    }

    if (!isGeneral && dow === 5) {
      // Saturday Blind Retest + Blackbook + Speed Gym
      compiled.push(
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Review mistakes from notebook',
          subject: activeSubjects[0] ?? 'Computers',
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Quick drills & mixed practice',
          subject: activeSubjects.includes('Maths') ? 'Maths' : activeSubjects[0] ?? 'Maths',
          mins: 55,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${idPrefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Vocab & current affairs review',
          subject: activeSubjects.includes('English') ? 'English' : activeSubjects[0] ?? 'GK & J&K',
          mins: 50,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
      continue;
    }

    // Weekday progressive 4-block study rotation
    const chosenSubs = activeSubjects.slice(0, 4);
    const isSectionalDay = !isGeneral && (dow === 2 || dow === 4); // Wed / Fri speed sectionals
    chosenSubs.forEach((sub, slotIdx) => {
      const clsCfg = classConfigBySub.get(sub);
      if (clsCfg) {
        const queue = classQueueBySub.get(sub) ?? [];
        const perDay = Math.max(1, Math.min(6, Math.floor(clsCfg.classes_per_day || 1)));
        const minsBase = slotIdx === 0 ? 65 : slotIdx === 1 ? 60 : slotIdx === 2 ? 45 : 35;
        for (let k = 0; k < perDay; k++) {
          const cur = classCursorBySub.get(sub) ?? 0;
          const cls = queue[cur];
          if (!cls) break;
          classCursorBySub.set(sub, cur + 1);
          compiled.push({
            id: `${idPrefix}_c${cls.class_number}_${++seq}`,
            workspace_id: workspace.id,
            day_index: day,
            topic_id: null,
            title: formatCourseClassTitle(clsCfg.course_name, sub, cls.class_number, cls.title),
            subject: sub,
            mins: minsBase,
            status: 'PENDING',
            completed_at: null,
            pushed_from_day: null,
            class_number: cls.class_number,
            is_custom: 0,
          });
        }
        return;
      }

      const topic = pickNextTopic(sub, phase);
      if (!topic) return;
      const minsBase = slotIdx === 0 ? 65 : slotIdx === 1 ? 60 : slotIdx === 2 ? 45 : 35;
      const suffix = isSectionalDay && slotIdx === 1 ? ' + short quiz' : '';
      const typingNote = hasTyping && slotIdx === 0 ? ' + typing' : '';
      compiled.push({
        id: `${idPrefix}_${++seq}`,
        workspace_id: workspace.id,
        day_index: day,
        topic_id: topic.id,
        title: `${topic.title}${suffix}${typingNote}`,
        subject: sub,
        mins: minsBase,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
      });
    });
  }

  return compiled;
}
