import type {
  DbCanonicalTopicRow,
  DbCheatSheetRow,
  DbStudyBlockRow,
  DbWorkspaceRow,
  DbWorkspaceTopicRow,
  FullSqliteSnapshot,
} from '../db/repository';

export const TYPING_PASSAGES: Array<{ id: string; title: string; text: string }> = [
  {
    id: 'tp_jkssb_1',
    title: 'JKSSB Official Office Correspondence',
    text: 'The Jammu and Kashmir Services Selection Board conducts transparent recruitment across departments. Candidates appearing for the Junior Assistant skill test must maintain a minimum net speed of thirty five words per minute with ninety five percent accuracy on a wired USB membrane keyboard. Careful attention to punctuation, uppercase letters, and numerical figures ensures high relative marks without unnecessary errors.',
  },
  {
    id: 'tp_jkssb_2',
    title: 'E-Governance & Excel Automation',
    text: 'Modern public administration relies heavily on spreadsheet models, relational databases, and structured document workflows. Using conditional IF formulas, COUNTIF summaries, and Track Changes reviews allows clerks to audit financial statements rapidly. Consistent daily practice on physical keyboards builds steady muscle memory and prevents costly backspace penalties during timed evaluations.',
  },
];

export function buildV2SeedSnapshot(): FullSqliteSnapshot {
  const now = Date.now();

  const workspaces: DbWorkspaceRow[] = [
    {
      id: 'jkssb',
      name: 'JKSSB Junior Assistant',
      is_dated: 1,
      start_date: '2027-01-01',
      exam_date: '2027-03-03',
      pace_weeks: 9,
      emergency_mode: 0,
      taper_days: 10,
      total_questions: 80,
      max_marks: 80,
      pos_mark: 1,
      neg_mark: 0.25,
      target_cutoff: 68,
      typing_benchmark_wpm: 35,
      subjects_json: JSON.stringify(['Computers', 'Maths', 'GK & J&K', 'English']),
      ncc_bonus: 0,
      sectional_locks_json: null,
      section_weights_json: null,
      urdu_paper2_enabled: 0,
    },
    {
      id: 'jkssb_nt',
      name: 'JKSSB Naib Tehsildar',
      is_dated: 1,
      start_date: '2027-01-01',
      exam_date: '2027-03-31',
      pace_weeks: 13,
      emergency_mode: 0,
      taper_days: 10,
      total_questions: 120,
      max_marks: 120,
      pos_mark: 1,
      neg_mark: 0.25,
      target_cutoff: 93.5,
      typing_benchmark_wpm: 0,
      subjects_json: JSON.stringify(['GK & J&K', 'Computers', 'Maths', 'English']),
      ncc_bonus: 0,
      sectional_locks_json: null,
      section_weights_json: null,
      urdu_paper2_enabled: 0,
    },
    {
      id: 'jkbank',
      name: 'J&K Bank (BA & PO)',
      is_dated: 1,
      start_date: '2027-01-01',
      exam_date: '2027-03-31',
      pace_weeks: 13,
      emergency_mode: 0,
      taper_days: 10,
      total_questions: 100,
      max_marks: 100,
      pos_mark: 1,
      neg_mark: 0.25,
      target_cutoff: 76.75,
      typing_benchmark_wpm: 0,
      subjects_json: JSON.stringify(['English', 'Maths', 'Banking']),
      ncc_bonus: 0,
      sectional_locks_json: JSON.stringify({ English: 1200, Maths: 1200, Banking: 1200 }),
      section_weights_json: JSON.stringify({
        English: { pos: 1, neg: 0.25 },
        Maths: { pos: 0.857, neg: 0.25 },
        Banking: { pos: 1.143, neg: 0.25 },
      }),
      urdu_paper2_enabled: 0,
    },
    {
      id: 'jkpsi',
      name: 'JKP Sub-Inspector',
      is_dated: 1,
      start_date: '2027-01-01',
      exam_date: '2027-03-31',
      pace_weeks: 13,
      emergency_mode: 0,
      taper_days: 10,
      total_questions: 100,
      max_marks: 200,
      pos_mark: 2,
      neg_mark: 0.5,
      target_cutoff: 142,
      typing_benchmark_wpm: 0,
      subjects_json: JSON.stringify(['Computers', 'Maths', 'Adv Maths', 'GK & J&K', 'English']),
      ncc_bonus: 0,
      sectional_locks_json: null,
      section_weights_json: null,
      urdu_paper2_enabled: 0,
    },
    {
      id: 'rrb_ntpc',
      name: 'RRB NTPC (Jammu-Srinagar)',
      is_dated: 1,
      start_date: '2027-01-01',
      exam_date: '2027-04-15',
      pace_weeks: 15,
      emergency_mode: 0,
      taper_days: 10,
      total_questions: 100,
      max_marks: 100,
      pos_mark: 1,
      neg_mark: 0.333,
      target_cutoff: 83.5,
      typing_benchmark_wpm: 0,
      subjects_json: JSON.stringify(['GK & J&K', 'Maths', 'Adv Maths', 'Computers']),
      ncc_bonus: 0,
      sectional_locks_json: null,
      section_weights_json: null,
      urdu_paper2_enabled: 0,
    },
    {
      id: 'ssc',
      name: 'SSC CGL & CHSL',
      is_dated: 1,
      start_date: '2027-01-01',
      exam_date: '2027-04-30',
      pace_weeks: 17,
      emergency_mode: 0,
      taper_days: 10,
      total_questions: 100,
      max_marks: 200,
      pos_mark: 2,
      neg_mark: 0.5,
      target_cutoff: 152,
      typing_benchmark_wpm: 35,
      subjects_json: JSON.stringify(['Computers', 'Adv Maths', 'GK & J&K', 'English']),
      ncc_bonus: 0,
      sectional_locks_json: JSON.stringify({ Computers: 900, 'Adv Maths': 900, 'GK & J&K': 900, English: 900 }),
      section_weights_json: null,
      urdu_paper2_enabled: 0,
    },
    {
      id: 'general',
      name: 'General Study',
      is_dated: 0,
      start_date: null,
      exam_date: null,
      pace_weeks: 0,
      emergency_mode: 0,
      taper_days: 0,
      total_questions: 0,
      max_marks: 0,
      pos_mark: 1,
      neg_mark: 0,
      target_cutoff: 0,
      typing_benchmark_wpm: 0,
      subjects_json: JSON.stringify([
        'Computers',
        'Maths',
        'Adv Maths',
        'Banking',
        'GK & J&K',
        'English',
      ]),
      ncc_bonus: 0,
      sectional_locks_json: null,
      section_weights_json: null,
      urdu_paper2_enabled: 0,
    },
  ];

  const canonicalTopics: DbCanonicalTopicRow[] = [
    // Computers
    { id: 't_comp_office', title: 'MS Excel Formulas, IF/COUNTIF, Word & PPT', subject: 'Computers', yield_marks: 7.0, est_hours: 4.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_comp_fund', title: 'CPU Cycle, Memory Hierarchy & 2s Complement', subject: 'Computers', yield_marks: 5.0, est_hours: 3.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_comp_net', title: 'Email Protocols, Firewall, URL/IP & IaaS Cloud', subject: 'Computers', yield_marks: 4.5, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_comp_os', title: 'Operating Systems: Scheduling, Deadlock & Linux', subject: 'Computers', yield_marks: 3.5, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_comp_io', title: 'Hardware, Software & I/O Devices (Plotter/Haptic)', subject: 'Computers', yield_marks: 2.5, est_hours: 2.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    // Maths & Reasoning
    { id: 't_math_num', title: 'Number System: Divisibility & Trailing Zeros', subject: 'Maths', yield_marks: 3.0, est_hours: 2.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_math_pct', title: 'Percentage, Successive % & Venn Diagrams', subject: 'Maths', yield_marks: 3.5, est_hours: 2.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_math_avg', title: 'Average, Ratio, Proportion & Mixtures', subject: 'Maths', yield_marks: 4.0, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_math_pl', title: 'Profit, Loss, Marked Price & Discount Chains', subject: 'Maths', yield_marks: 3.0, est_hours: 2.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_math_tw_sdt', title: 'Time & Work + Speed, Distance & Time', subject: 'Maths', yield_marks: 3.0, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_math_reas', title: 'Series, Direction Angles, Blood Relations & Coding', subject: 'Maths', yield_marks: 5.5, est_hours: 3.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_math_syl', title: 'Syllogisms, Statements & Inequalities', subject: 'Maths', yield_marks: 2.5, est_hours: 2.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    // Adv Maths (SSC / NT delta)
    { id: 't_adv_mens', title: 'Mensuration 2D/3D & Land Measurement Units', subject: 'Adv Maths', yield_marks: 8.0, est_hours: 5.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_adv_trig', title: 'Algebra, Geometry & Trigonometry Identities', subject: 'Adv Maths', yield_marks: 12.0, est_hours: 8.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    // Banking (J&K Bank delta)
    { id: 't_bank_puzzles', title: 'Seating Arrangements, Floor/Box Puzzles & DI', subject: 'Banking', yield_marks: 18.0, est_hours: 8.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_bank_aware', title: 'RBI Monetary Policy, Basel Norms & Banking Ratios', subject: 'Banking', yield_marks: 8.0, est_hours: 4.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    // GK & J&K
    { id: 't_gk_jk_geo', title: 'J&K Geography: Rivers, Lakes, Passes & Dachigam', subject: 'GK & J&K', yield_marks: 5.0, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_gk_jk_hist', title: 'J&K History, Reorg Act 2019 & Heritage/Dances', subject: 'GK & J&K', yield_marks: 5.5, est_hours: 3.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_gk_india_geo', title: 'India Political/Physical Divisions, Rivers & Ramsar', subject: 'GK & J&K', yield_marks: 4.5, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_gk_freedom', title: 'Freedom Struggle Chronology, Climate & Census 2011', subject: 'GK & J&K', yield_marks: 4.0, est_hours: 3.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_gk_ca', title: 'National & J&K Current Events (Last 12 Months)', subject: 'GK & J&K', yield_marks: 3.0, est_hours: 2.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    // English
    { id: 't_eng_vocab', title: 'Editorial Synonyms/Antonyms & Idioms/Phrases', subject: 'English', yield_marks: 6.0, est_hours: 3.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_eng_grammar', title: 'Pronouns, Prepositions, Modals, Articles & Punctuation', subject: 'English', yield_marks: 6.0, est_hours: 3.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_eng_rc_voice', title: 'Reading Comprehension, Cloze, Voice & Narration', subject: 'English', yield_marks: 5.5, est_hours: 3.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_eng_jumbles', title: 'Para-Jumbles, Homonyms & Proofreading', subject: 'English', yield_marks: 3.0, est_hours: 2.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    // Naib Tehsildar & RRB NTPC specialized nodes
    { id: 't_nt_gis', title: 'Remote Sensing, GIS, GPS, DGPS & Electronic Total Station', subject: 'Computers', yield_marks: 5.0, est_hours: 2.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_nt_land', title: 'Field Book & J&K Land Measurement Units (Kanal/Marla)', subject: 'Maths', yield_marks: 4.5, est_hours: 2.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_nt_panchayat', title: 'J&K Panchayati Raj Act 1989 & 73rd/74th Amendments', subject: 'GK & J&K', yield_marks: 4.0, est_hours: 2.0, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_rrb_science', title: 'NCERT Class 9–10 Physics, Chemistry & Life Science', subject: 'GK & J&K', yield_marks: 8.0, est_hours: 4.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
    { id: 't_rrb_space', title: 'ISRO Space, Nuclear Programmes & UN/World Organisations', subject: 'GK & J&K', yield_marks: 5.0, est_hours: 2.5, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null },
  ];

  const workspaceTopics: DbWorkspaceTopicRow[] = [];
  const addLinks = (wsId: string, ids: string[], deltaIds: string[] = []) => {
    const deltaSet = new Set(deltaIds);
    for (const tid of ids) {
      workspaceTopics.push({
        workspace_id: wsId,
        topic_id: tid,
        is_delta: deltaSet.has(tid) ? 1 : 0,
        exam_weight: 1,
      });
    }
  };

  const sharedCore = [
    't_comp_office', 't_comp_fund', 't_comp_net', 't_comp_os', 't_comp_io',
    't_math_num', 't_math_pct', 't_math_avg', 't_math_pl', 't_math_tw_sdt', 't_math_reas', 't_math_syl',
    't_gk_jk_geo', 't_gk_jk_hist', 't_gk_india_geo', 't_gk_freedom', 't_gk_ca',
    't_eng_vocab', 't_eng_grammar', 't_eng_rc_voice', 't_eng_jumbles',
  ];

  addLinks('jkssb', sharedCore);
  addLinks('jkbank', [...sharedCore.filter((id) => !id.startsWith('t_gk_')), 't_bank_puzzles', 't_bank_aware'], ['t_bank_puzzles', 't_bank_aware']);
  addLinks('jkssb_nt', [...sharedCore, 't_adv_mens', 't_nt_gis', 't_nt_land', 't_nt_panchayat'], ['t_adv_mens', 't_nt_gis', 't_nt_land', 't_nt_panchayat']);
  addLinks('ssc', [...sharedCore, 't_adv_mens', 't_adv_trig'], ['t_adv_mens', 't_adv_trig']);
  addLinks('jkpsi', [...sharedCore, 't_adv_mens', 't_adv_trig'], ['t_adv_mens', 't_adv_trig']);
  addLinks('rrb_ntpc', [...sharedCore.filter((id) => !id.startsWith('t_gk_jk_')), 't_adv_mens', 't_rrb_science', 't_rrb_space'], ['t_rrb_science', 't_rrb_space']);
  addLinks('general', canonicalTopics.map((t) => t.id));

  // Build 62-day JKSSB sprint blocks starting 1 Jan 2027 (Day 1..62)
  const studyBlocks: DbStudyBlockRow[] = [];
  let seq = 0;
  const jkssbRotation: Array<{
    comp: [string, string];
    math: [string, string];
    gk: [string, string];
    eng: [string, string];
  }> = [
    {
      comp: ['t_comp_office', 'MS Excel: IF, nested IF, COUNTIF & AutoSum + 30m USB Typing'],
      math: ['t_math_num', 'Number System: Divisibility rules (2..11) & trailing zeros + 15Q quiz'],
      gk: ['t_gk_jk_geo', 'J&K Physical Divisions, Rivers (Chenab/Jhelum/Tawi) & Lakes'],
      eng: ['t_eng_vocab', 'Editorial Synonyms/Antonyms (15 words) + 5 Idioms & Phrases'],
    },
    {
      comp: ['t_comp_fund', 'CPU Instruction Cycle, Cache/RAM Hierarchy & 2s Complement + Typing'],
      math: ['t_math_pct', 'Percentage: Fraction table, successive % & Venn diagrams'],
      gk: ['t_gk_jk_hist', 'J&K History: Rajatarangini, Dogra rule & Reorganisation Act 2019'],
      eng: ['t_eng_grammar', 'Pronouns (unambiguous reference), Articles & Prepositions drill'],
    },
    {
      comp: ['t_comp_os', 'OS: Preemptive Priority, Deadlock Recovery & Linux Kernel + Typing'],
      math: ['t_math_avg', 'Average, Ratio & Mixtures + Direction Sense (45/90/135° angles)'],
      gk: ['t_gk_india_geo', 'India Physical Divisions, 10° Channel, Coasts & Ramsar Wetlands'],
      eng: ['t_eng_rc_voice', 'Active/Passive Voice, Narration & 1 timed Reading Comprehension'],
    },
    {
      comp: ['t_comp_net', 'TCP/IP, Email SMTP/IMAP, Firewall & IaaS Cloud + 30m USB Typing'],
      math: ['t_math_pl', 'Profit, Loss & Marked Price Discount Chains + Coding-Decoding'],
      gk: ['t_gk_freedom', 'Freedom Struggle Chronology, Köppen Climate & Census 2011'],
      eng: ['t_eng_jumbles', 'Para-Jumbles (15 sets), Modals, Homonyms & Punctuation'],
    },
    {
      comp: ['t_comp_io', 'MS Word Track Changes, PowerPoint Slide Master & Access (.accdb)'],
      math: ['t_math_tw_sdt', 'Time & Work (leaving early) + Speed-Distance-Time & Blood Relations'],
      gk: ['t_gk_ca', 'J&K Folk Dances, Bhand Pather, Hydro Dams & Last 12m CA'],
      eng: ['t_eng_vocab', 'Cloze Paragraph + Multi-statement Grammar & Editorial Vocab'],
    },
  ];

  for (let day = 1; day <= 62; day++) {
    const isTaper = day >= 53;
    const dow = (day - 1) % 7; // 0=Fri 1 Jan, 1=Sat, 2=Sun ...
    if (isTaper) {
      studyBlocks.push(
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: `Taper Day ${day}: Exam-Hour 2-Pass OMR Mock + Error Autopsy`,
          subject: 'Computers',
          mins: 90,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: 'FSRS Mistake Vault Recall + Formula & J&K Fact Sheet Sweep',
          subject: 'GK & J&K',
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: '10m Wired USB Typing Endurance (Target 46–50 WPM, ≥95% acc)',
          subject: 'Computers',
          mins: 30,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
      continue;
    }

    if (dow === 2) {
      // Sunday Mock Day
      studyBlocks.push(
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: `Sunday Full 80Q OMR Mock (Comp 15m → Eng 15m → GK 15m → Maths 30m → Check 5m)`,
          subject: 'Computers',
          mins: 80,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: '5-Bucket Error Autopsy + Log Wrong Qs to FSRS Vault',
          subject: 'GK & J&K',
          mins: 60,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: 'Wired USB Keyboard 10m Endurance Run',
          subject: 'Computers',
          mins: 30,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
    } else if (dow === 1) {
      // Saturday Mistake Practice + Speed
      studyBlocks.push(
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: null,
          title: 'Saturday FSRS Mistake Vault Blind Recall',
          subject: 'Computers',
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: 't_math_reas',
          title: '20Q Mixed Maths & Reasoning Speed Set (90s skip discipline)',
          subject: 'Maths',
          mins: 60,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: 't_gk_jk_hist',
          title: 'Weekly J&K + Current Affairs Consolidation + 30m Typing',
          subject: 'GK & J&K',
          mins: 60,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
    } else {
      const rot = jkssbRotation[(day - 1) % jkssbRotation.length];
      studyBlocks.push(
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: rot.comp[0],
          title: rot.comp[1],
          subject: 'Computers',
          mins: 75,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: rot.math[0],
          title: rot.math[1],
          subject: 'Maths',
          mins: 65,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: rot.gk[0],
          title: rot.gk[1],
          subject: 'GK & J&K',
          mins: 50,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `b_jk_${day}_${++seq}`,
          workspace_id: 'jkssb',
          day_index: day,
          topic_id: rot.eng[0],
          title: rot.eng[1],
          subject: 'English',
          mins: 40,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
    }
  }

  // Seed Day 1..14 starter blocks for other workspaces so switching is immediately rich
  const otherConfigs: Array<{ id: string; blocks: Array<[string, string, string, number]> }> = [
    {
      id: 'jkbank',
      blocks: [
        ['t_bank_puzzles', 'Seating Arrangements & Floor Puzzles (20m/set)', 'Banking', 75],
        ['t_math_pct', 'Percentage, Ratio & DI Speed Drills', 'Maths', 60],
        ['t_eng_rc_voice', 'Banking RC & Cloze Passage Practice', 'English', 45],
        ['t_bank_aware', 'RBI Monetary Policy & Banking Ratios', 'Banking', 45],
      ],
    },
    {
      id: 'jkssb_nt',
      blocks: [
        ['t_nt_gis', 'Remote Sensing, GIS, GPS, DGPS & Electronic Total Station (ETS)', 'Computers', 60],
        ['t_nt_land', 'Mensuration & J&K Field Book Land Units (Kanal/Marla)', 'Maths', 60],
        ['t_nt_panchayat', 'J&K Reorg Act 2019 & Panchayati Raj Act 1989', 'GK & J&K', 60],
        ['t_eng_grammar', 'Grammar, Pairs of Words & Voice/Narration', 'English', 40],
      ],
    },
    {
      id: 'ssc',
      blocks: [
        ['t_adv_trig', 'Algebra, Geometry & Trigonometry Identities', 'Adv Maths', 90],
        ['t_eng_vocab', 'SSC Editorial Vocab, Idioms & Cloze', 'English', 50],
        ['t_gk_freedom', 'Modern History, Polity & Static GK', 'GK & J&K', 45],
        ['t_comp_net', 'Computer Networks, Ports & CKT Gate (24/60 target)', 'Computers', 35],
      ],
    },
    {
      id: 'jkpsi',
      blocks: [
        ['t_adv_mens', 'Class-10 Adv Maths: Algebra, Geometry, Trig & Statistics (30M)', 'Adv Maths', 70],
        ['t_gk_jk_hist', 'General Policy (J&K Reorg Act 2019) & Science (40M)', 'GK & J&K', 60],
        ['t_comp_net', 'Computer Proficiency & Cyber Security Threats (30M)', 'Computers', 45],
        ['t_eng_rc_voice', '3-Para Comprehension & Grammar (30M)', 'English', 40],
      ],
    },
    {
      id: 'rrb_ntpc',
      blocks: [
        ['t_rrb_science', 'NCERT Class 9–10 Physics, Chemistry & Life Science', 'GK & J&K', 70],
        ['t_rrb_space', 'ISRO Space, Nuclear Programmes & Static GK', 'GK & J&K', 50],
        ['t_math_pct', 'Arithmetic + Elementary Statistics & DI (−⅓ discipline)', 'Maths', 60],
        ['t_comp_fund', 'Computer Basics & Abbreviations', 'Computers', 35],
      ],
    },
    {
      id: 'general',
      blocks: [
        ['t_comp_office', 'MS Excel Formulas & Shortcuts Mastery', 'Computers', 50],
        ['t_math_pct', 'Core Arithmetic: Percentage & Ratio', 'Maths', 50],
        ['t_gk_jk_geo', 'J&K & India Geography Essentials', 'GK & J&K', 45],
        ['t_eng_vocab', 'Editorial Vocabulary & Grammar Precision', 'English', 35],
      ],
    },
  ];

  for (const cfg of otherConfigs) {
    const days = cfg.id === 'general' ? 1 : 14;
    for (let d = 1; d <= days; d++) {
      for (const [tid, title, subject, mins] of cfg.blocks) {
        studyBlocks.push({
          id: `b_${cfg.id}_${d}_${++seq}`,
          workspace_id: cfg.id,
          day_index: d,
          topic_id: tid,
          title,
          subject,
          mins,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        });
      }
    }
  }

  const cheatSheets: DbCheatSheetRow[] = [
    {
      subject_id: 'Computers',
      updated_at: now,
      markdown_content:
        '• Excel: F2 edit, F4 toggle $A$1, F12 Save As, Ctrl+; date, Alt+= AutoSum, =IF(), =COUNTIF()\n• Ports: HTTP 80, HTTPS 443, FTP 20/21, SMTP 25, POP3 110, IMAP 143\n• OSI Layers: Hub (L1 Physical), Switch (L2 MAC), Router (L3 IP), Modem (Digital↔Analog)\n• Malware: Virus (needs host), Worm (self-replicates), Trojan (disguised), Ransomware (encrypts)\n• OS: Preemptive priority aging/inheritance; Deadlock = Mutual Exclusion + Hold&Wait + No Preemption + Circular Wait\n• NT GIS/Survey: GIS (spatial data), DGPS (differential GPS cm-accuracy), ETS (Electronic Total Station)',
    },
    {
      subject_id: 'Maths',
      updated_at: now,
      markdown_content:
        '• Fractions: 1/6=16.67%, 1/7=14.28%, 1/8=12.5%, 1/9=11.11%, 1/11=9.09%, 1/12=8.33%, 1/16=6.25%\n• Trailing zeros in n!: floor(n/5) + floor(n/25) + floor(n/125)...\n• Divisibility: 8 (last 3 digits), 11 (|odd − even| = 0 or 11k), 72 (8 & 9), 88 (8 & 11)\n• J&K Land Units (NT): 1 Kanal = 20 Marlas; Jammu 1 Marla = 272.25 sq ft (5,445 sq ft/Kanal); Kashmir 1 Marla = 225 sq ft; 1 Acre = 8 Kanals; 1 Karam = 5.5 ft\n• 90-Second Rule: Never stay stuck past 90s on one arithmetic sum.',
    },
    {
      subject_id: 'Adv Maths',
      updated_at: now,
      markdown_content:
        '• Mensuration: Cylinder TSA = 2πr(r+h), Cone CSA = πrl, Sphere V = 4/3πr³\n• Algebra: x + 1/x = k ⇒ x² + 1/x² = k² − 2, x³ + 1/x³ = k³ − 3k\n• Trig: sin²θ + cos²θ = 1, sec²θ − tan²θ = 1',
    },
    {
      subject_id: 'Banking',
      updated_at: now,
      markdown_content:
        '• CRR (cash with RBI, 0 interest) vs SLR (liquid assets with bank)\n• Repo (RBI lends short-term to banks) vs Reverse Repo / SDF\n• Basel III Capital Adequacy Ratio (CAR) India minimum: 9% (11.5% with CCB)',
    },
    {
      subject_id: 'GK & J&K',
      updated_at: now,
      markdown_content:
        '• J&K Reorg Act 2019 (Act 34, 9 Aug 2019; effective 31 Oct 2019): Sec 3 Ladakh UT, Sec 4 J&K UT, Sec 6/8 4 RS seats, Sec 10 5+1 LS seats, Sec 14 Assembly 114 (90 elected: 7 SC, 9 ST + 24 PoJK); Sec 15A/15B (2023 Amend): 2 Kashmiri migrants + 1 PoJK displaced\n• 4 J&K UT National Parks (Hemis is in Ladakh!): Dachigam (Hangul), Kishtwar (Snow Leopard), Kazinag (Markhor), City Forest/Salim Ali\n• Hydro: Chenab (Salal 690MW, Dul Hasti 390MW, Baglihar 900MW, Ratle 850MW); Jhelum (Uri 480MW)\n• Key GI Tags (count unverified): Kani Shawl (1st), Kashmir Saffron (2020), Basohli Painting (1st Jammu), Mushqbudji Rice, Bhaderwah Rajmash, Ramban Sulai Honey, Udhampur Kaladi\n• Treaty of Amritsar: 16 March 1846 (Gulab Singh, 75 lakh rupees)',
    },
    {
      subject_id: 'English',
      updated_at: now,
      markdown_content:
        '• 2026 Vocab: Perspicacious (sharp insight), Prolix (wordy), Cogent (convincing), Equanimous (calm)\n• Pronouns: Order 2-3-1 (positive), 1-2-3 (fault/confession). Each/Every/Neither take singular verb\n• Modals: Used to (past habit), Must (strong obligation), Ought to (moral duty)\n• Prepositions: Comprise (no "of" in active), Discuss/Describe (no "about"), Insist ON, Prevent FROM',
    },
  ];

  // Strict Zero Fake Defaults: history tables start completely empty
  return {
    workspaces,
    canonicalTopics,
    workspaceTopics,
    studyBlocks,
    vocabDaily: [],
    cheatSheets,
    fsrsCards: [],
    mockAttempts: [],
    typingSessions: [],
    telemetrySessions: [],
  };
}
