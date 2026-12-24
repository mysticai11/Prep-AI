import type {
  CanonicalTopic,
  ExamTopicBinding,
  SubjectSection,
  WorkspaceProfile,
} from '../types/schema';
import {
  buildJkssbFullSchedule,
  buildJkssbTopicsAndBindings,
  JKSSB_PROFILE,
  JKSSB_PROFILE_ID,
  JKSSB_SECTIONS,
} from './jkssbMaster62Day';

/**
 * Seeds all 6 workspaces from Part 2 of the user's Master Plan:
 * 1. JKSSB Junior Assistant (Default, full 62-day schedule)
 * 2. J&K Bank Banking Associate (T1 + T2 Puzzles/DI)
 * 3. JKSSB Naib Tehsildar (T1 + T3 Mensuration + J&K + Revenue)
 * 4. SSC CGL / CHSL (T1 + T2 + T3 Advance Maths & Non-Verbal)
 * 5. JKP SI / Railways NTPC (Full Science + Non-Verbal + J&K)
 * 6. General Study / Open Subject Mastery (Exam-Free adaptive queue)
 */
export function buildInitialSeedState() {
  const { canonicalTopics, bindings: jkssbBindings } = buildJkssbTopicsAndBindings();
  const { daySlots: jkssbSlots, tasks: jkssbTasks } = buildJkssbFullSchedule();

  const extraCanonical: CanonicalTopic[] = [
    {
      id: 'ct_math_mensuration',
      canonicalKey: 'math_mensuration',
      subjectCategory: 'MATH',
      tier: 'T3',
      title: 'Mensuration 2D & 3D + Land Units',
      subtopics: ['Area & perimeter', 'Volume & surface area', 'Land measurement units'],
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    },
    {
      id: 'ct_math_advance_ssc',
      canonicalKey: 'math_advance_ssc',
      subjectCategory: 'MATH',
      tier: 'T3',
      title: 'Algebra, Geometry, Trigonometry & Co-ordinate',
      subtopics: ['Identities', 'Triangles & circles', 'Heights & distances'],
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    },
    {
      id: 'ct_reas_nonverbal',
      canonicalKey: 'reas_nonverbal',
      subjectCategory: 'REAS',
      tier: 'T3',
      title: 'Non-Verbal: Mirror, Paper Fold, Dice & Figures',
      subtopics: ['Mirror/water images', 'Dice & cubes', 'Counting figures', 'Calendar & clock'],
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    },
    {
      id: 'ct_gk_polity',
      canonicalKey: 'gk_polity',
      subjectCategory: 'GK',
      tier: 'T1',
      title: 'Indian Polity & Constitution',
      subtopics: ['Fundamental Rights & DPSP', 'Parliament & Judiciary', 'Panchayati Raj & Amendments'],
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    },
    {
      id: 'ct_gk_science',
      canonicalKey: 'gk_science',
      subjectCategory: 'GK',
      tier: 'T1',
      title: 'General Science (Physics, Chemistry & Biology)',
      subtopics: ['Optics & electricity', 'Acids/bases/alloys', 'Vitamins, diseases & ecology'],
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    },
    {
      id: 'ct_gk_jk_revenue',
      canonicalKey: 'gk_jk_revenue',
      subjectCategory: 'GK',
      tier: 'T3',
      title: 'J&K Revenue, Land Records & Qualifying Urdu',
      subtopics: ['Jamabandi & Girdawari', 'Qualifying Urdu reading/writing'],
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    },
  ];
  for (const c of extraCanonical) canonicalTopics[c.id] = c;

  const baseModules = {
    TYPING_SKILL: false,
    MOCK_ANALYTICS: true,
    MISTAKE_NOTEBOOK: true,
    VOCAB_COUNTER: true,
    SPACED_137: true,
    EXAM_TIMER_80M: true,
    MAINTENANCE_MODE: true,
  };

  const extraProfiles: WorkspaceProfile[] = [
    {
      id: 'profile_jk_bank',
      name: 'J&K Bank Banking Associate',
      shortLabel: 'J&K Bank BA',
      mode: 'EXAM_TARGET',
      templateId: 'JK_BANK_BA',
      createdAtMs: Date.UTC(2026, 11, 24),
      dayRolloverHour: 4,
      startDate: '2026-12-25',
      targetDate: '2027-03-25',
      horizonDays: 90,
      isMaintenanceMode: false,
      dailyMinutes: { floor: 240, peak: 360, maintenance: 90, maxCatchUpExtra: 45 },
      activeTiers: { COMP: [], MATH: ['T1', 'T2'], REAS: ['T1', 'T2'], ENG: ['T1', 'T2', 'T3'], GK: [] },
      examSpec: {
        totalSelectionMarks: 100,
        writtenMaxMarks: 100,
        totalQuestions: 100,
        durationMinutes: 60,
        marksPerCorrect: 1,
        negativePerWrong: 0.25,
        wrongAnswerCap: 15,
        discardedQuestionRule: 'PRO_RATA',
        categoryCutoffs: { OM: 68 },
        selectedCategory: 'OM',
        attemptOrder: [
          { sectionId: 'sec_bank_eng', minutes: 20, label: 'English' },
          { sectionId: 'sec_bank_math', minutes: 20, label: 'Quant' },
          { sectionId: 'sec_bank_reas', minutes: 20, label: 'Reasoning' },
        ],
        mockPlatforms: ['PracticeMock', 'Testbook', 'Adda247'],
      },
      enabledModules: baseModules,
    },
    {
      id: 'profile_jkssb_nt',
      name: 'JKSSB Naib Tehsildar',
      shortLabel: 'Naib Tehsildar',
      mode: 'EXAM_TARGET',
      templateId: 'JKSSB_NT',
      createdAtMs: Date.UTC(2026, 11, 24),
      dayRolloverHour: 4,
      startDate: '2026-12-25',
      targetDate: '2027-04-24',
      horizonDays: 120,
      isMaintenanceMode: false,
      dailyMinutes: { floor: 240, peak: 360, maintenance: 90, maxCatchUpExtra: 45 },
      activeTiers: { COMP: ['T1', 'T2'], MATH: ['T1', 'T3'], REAS: ['T1'], ENG: ['T1', 'T2', 'T3'], GK: ['T1', 'T2', 'T3'] },
      examSpec: {
        totalSelectionMarks: 120,
        writtenMaxMarks: 120,
        totalQuestions: 120,
        durationMinutes: 120,
        marksPerCorrect: 1,
        negativePerWrong: 0.25,
        wrongAnswerCap: 18,
        discardedQuestionRule: 'PRO_RATA',
        categoryCutoffs: { OM: 78 },
        selectedCategory: 'OM',
        attemptOrder: [],
        mockPlatforms: ['Testbook', 'Adda247'],
      },
      enabledModules: baseModules,
    },
    {
      id: 'profile_ssc_cgl',
      name: 'SSC CGL / CHSL',
      shortLabel: 'SSC CGL',
      mode: 'EXAM_TARGET',
      templateId: 'SSC_CGL',
      createdAtMs: Date.UTC(2026, 11, 24),
      dayRolloverHour: 4,
      startDate: '2026-12-25',
      targetDate: '2027-04-24',
      horizonDays: 120,
      isMaintenanceMode: false,
      dailyMinutes: { floor: 240, peak: 360, maintenance: 90, maxCatchUpExtra: 45 },
      activeTiers: { COMP: ['T1', 'T2', 'T3'], MATH: ['T1', 'T2', 'T3'], REAS: ['T1', 'T3'], ENG: ['T1', 'T2', 'T3'], GK: ['T1', 'T2'] },
      enabledModules: { ...baseModules, TYPING_SKILL: true },
    },
    {
      id: 'profile_jkp_si',
      name: 'JKP SI / Railways NTPC',
      shortLabel: 'JKP SI',
      mode: 'EXAM_TARGET',
      templateId: 'JKP_SI',
      createdAtMs: Date.UTC(2026, 11, 24),
      dayRolloverHour: 4,
      startDate: '2026-12-25',
      targetDate: '2027-04-24',
      horizonDays: 120,
      isMaintenanceMode: false,
      dailyMinutes: { floor: 240, peak: 360, maintenance: 90, maxCatchUpExtra: 45 },
      activeTiers: { COMP: ['T1', 'T2'], MATH: ['T1', 'T3'], REAS: ['T1', 'T3'], ENG: ['T1', 'T2'], GK: ['T1', 'T2', 'T3'] },
      enabledModules: baseModules,
    },
    {
      id: 'profile_open_mastery',
      name: 'General Study (No Exam)',
      shortLabel: 'Open Study',
      mode: 'OPEN_MASTERY',
      templateId: 'OPEN_MASTERY',
      createdAtMs: Date.UTC(2026, 11, 24),
      dayRolloverHour: 4,
      startDate: '2026-12-25',
      isMaintenanceMode: false,
      dailyMinutes: { floor: 150, peak: 240, maintenance: 90, maxCatchUpExtra: 30 },
      activeTiers: { COMP: ['T1', 'T2', 'T3'], MATH: ['T1', 'T2', 'T3'], REAS: ['T1', 'T2', 'T3'], ENG: ['T1', 'T2', 'T3'], GK: ['T1', 'T2', 'T3'] },
      enabledModules: {
        TYPING_SKILL: false,
        MOCK_ANALYTICS: false,
        MISTAKE_NOTEBOOK: true,
        VOCAB_COUNTER: true,
        SPACED_137: true,
        EXAM_TIMER_80M: false,
        MAINTENANCE_MODE: false,
      },
    },
  ];

  // Bind shared CanonicalTopics into each extra exam preset so Cross-Exam Carryover works immediately
  const extraBindings: ExamTopicBinding[] = [];
  const extraSections: SubjectSection[] = [];
  const sharedByCat = (cat: CanonicalTopic['subjectCategory']) =>
    Object.values(canonicalTopics).filter((c) => c.subjectCategory === cat);

  for (const p of extraProfiles) {
    const cats: Array<{ cat: CanonicalTopic['subjectCategory']; name: string; short: string; hex: string }> = [
      { cat: 'COMP', name: 'Computers', short: 'Computers', hex: '#0F766E' },
      { cat: 'MATH', name: 'Maths', short: 'Maths', hex: '#2563EB' },
      { cat: 'REAS', name: 'Reasoning', short: 'Reasoning', hex: '#0891B2' },
      { cat: 'ENG', name: 'English', short: 'English', hex: '#6366F1' },
      { cat: 'GK', name: 'GK & Awareness', short: 'GK', hex: '#D97706' },
    ];
    cats.forEach((entry, idx) => {
      const tiers = p.activeTiers[entry.cat];
      if (tiers.length === 0) return;
      const secId = `sec_${p.id}_${entry.cat.toLowerCase()}`;
      extraSections.push({
        id: secId,
        profileId: p.id,
        name: entry.name,
        shortName: entry.short,
        accentHex: entry.hex,
        floorDailyMinutes: 45,
        peakDailyMinutes: 75,
        weeklyTargetMinutes: 240,
        order: idx + 1,
      });
      for (const topic of sharedByCat(entry.cat)) {
        extraBindings.push({
          id: `bind_${p.id}_${topic.canonicalKey}`,
          profileId: p.id,
          canonicalTopicId: topic.id,
          sectionId: secId,
          unitTitle: entry.name,
          courseFilter: tiers.includes(topic.tier) ? 'KEEP' : 'SKIP',
          tier: topic.tier,
          estimatedMinutes: 60,
          resources: [],
        });
      }
    });
  }

  return {
    activeProfileId: JKSSB_PROFILE_ID,
    theme: 'LIGHT' as const,
    profiles: [JKSSB_PROFILE, ...extraProfiles],
    sections: [...JKSSB_SECTIONS, ...extraSections],
    canonicalTopics,
    bindings: [...jkssbBindings, ...extraBindings],
    daySlots: jkssbSlots,
    tasks: jkssbTasks,
    revisions: [],
  };
}
