import type {
  MistakeEntry,
  MockAttemptLog,
  StudyDate,
  SubjectSection,
  TypingRunLog,
} from '../../types/schema';
import { addDays } from '../time/studyDate';

export interface ReallocationSuggestion {
  weakSectionId: string;
  weakSectionName: string;
  donorSectionId: string | null;
  donorSectionName: string | null;
  deltaMinutesPerDay: 30;
  week1Pct: number;
  week2Pct: number;
  targetPct: number;
  plainMessage: string;
}

export function detectWeakSections(params: {
  mocks: MockAttemptLog[];
  mistakes: MistakeEntry[];
  sections: SubjectSection[];
  today: StudyDate;
}): ReallocationSuggestion[] {
  const { mocks, mistakes, sections, today } = params;
  const w2Start = addDays(today, -6);
  const w1Start = addDays(today, -13);

  const neverStudiedByMockSec = new Map<string, number>();
  for (const m of mistakes) {
    if (m.reason === 'NEVER_STUDIED' && m.sourceMockId) {
      const k = `${m.sourceMockId}:${m.sectionId}`;
      neverStudiedByMockSec.set(k, (neverStudiedByMockSec.get(k) ?? 0) + 1);
    }
  }

  const evalWindow = (section: SubjectSection, start: StudyDate, end: StudyDate) => {
    let earned = 0;
    let eligibleQs = 0;
    for (const mock of mocks) {
      if (mock.studyDate < start || mock.studyDate > end) continue;
      const sec = mock.sections.find((s) => s.sectionId === section.id);
      if (!sec) continue;
      const unstudied = neverStudiedByMockSec.get(`${mock.id}:${section.id}`) ?? 0;
      const effectiveQs = Math.max(0, sec.totalQuestions - unstudied);
      eligibleQs += effectiveQs;
      earned += sec.correct - sec.wrong * 0.25;
    }
    if (eligibleQs < 15) return null;
    return (earned / eligibleQs) * 100;
  };

  let bestDonor: { section: SubjectSection; surplusPct: number } | null = null;
  const stats = new Map<string, { w1: number | null; w2: number | null; targetPct: number }>();

  for (const sec of sections) {
    if (!sec.maxMarks || !sec.targetMarks) continue;
    const targetPct = (sec.targetMarks / sec.maxMarks) * 100;
    const w1 = evalWindow(sec, w1Start, addDays(w2Start, -1));
    const w2 = evalWindow(sec, w2Start, today);
    stats.set(sec.id, { w1, w2, targetPct });

    if (w2 !== null && w2 - targetPct >= 5 && sec.floorDailyMinutes >= 45) {
      const surplus = w2 - targetPct;
      if (!bestDonor || surplus > bestDonor.surplusPct) {
        bestDonor = { section: sec, surplusPct: surplus };
      }
    }
  }

  const out: ReallocationSuggestion[] = [];
  for (const sec of sections) {
    const st = stats.get(sec.id);
    if (!st || st.w1 === null || st.w2 === null) continue;
    if (st.w1 < st.targetPct - 8 && st.w2 < st.targetPct - 8) {
      const donor = bestDonor && bestDonor.section.id !== sec.id ? bestDonor.section : null;
      out.push({
        weakSectionId: sec.id,
        weakSectionName: sec.name,
        donorSectionId: donor?.id ?? null,
        donorSectionName: donor?.name ?? null,
        deltaMinutesPerDay: 30,
        week1Pct: Math.round(st.w1),
        week2Pct: Math.round(st.w2),
        targetPct: Math.round(st.targetPct),
        plainMessage: donor
          ? `${sec.shortName} is below target for 2 straight weeks (${Math.round(st.w1)}% then ${Math.round(st.w2)}%). Move 30 min/day from ${donor.shortName} to ${sec.shortName} for 7 days.`
          : `${sec.shortName} is below target for 2 straight weeks (${Math.round(st.w1)}% then ${Math.round(st.w2)}%). Add 30 min/day of focused practice.`,
      });
    }
  }
  return out;
}

export interface Month1GateStatus {
  needsSecondTypingSlot: boolean;
  medianRecentWpm: number | null;
  latestFullMockScore: number | null;
  plainSummary: string;
}

export function evaluateMonth1GateCheck(
  mocks: MockAttemptLog[],
  typingRuns: TypingRunLog[],
): Month1GateStatus {
  const fullMocks = mocks.filter((m) => m.kind === 'FULL_OMR');
  const latestFull = fullMocks.length > 0 ? fullMocks[fullMocks.length - 1].scaledNetScore : null;

  const recentTyping = typingRuns.slice(-5).map((r) => r.netWpm).sort((a, b) => a - b);
  const medianWpm =
    recentTyping.length > 0 ? recentTyping[Math.floor(recentTyping.length / 2)] : null;

  const needsSecondTypingSlot = medianWpm !== null && medianWpm < 35;
  const plainSummary = needsSecondTypingSlot
    ? `Recent typing speed (${medianWpm} WPM) is below the 35 WPM passing mark. Add a second 20-min evening typing slot.`
    : latestFull !== null && latestFull >= 45
    ? `Month-1 check looks healthy (${latestFull}/80 written${medianWpm !== null ? `, ${medianWpm} WPM` : ''}).`
    : 'Aim for 45–52 out of 80 on Mock #4 and 35+ WPM by 24 Jan.';

  return {
    needsSecondTypingSlot,
    medianRecentWpm: medianWpm,
    latestFullMockScore: latestFull,
    plainSummary,
  };
}
