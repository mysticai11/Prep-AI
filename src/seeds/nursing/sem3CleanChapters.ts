import { INC_BSC_NURSING_SEMESTERS } from './incBscNursingCurriculum';

// Clean concise B.Sc. Nursing Sem 3 chapter catalogue + verified exam-stake labels.
// Maps 1:1 to all 37 official verbatim INC Gazette units in `incBscNursingCurriculum.ts`
// (AHN-I 1–11, Micro & IC 1–15, Pharm-I 1–8, Path-I 1–3) without modifying the verbatim file.

export interface Sem3ExamStake {
  courseCode: string;
  shortName: string;
  subjectName: string;
  hoursLabel: string;
  stakePill: string;
  stakeDetail: string;
  unitsCount: number;
}

export const SEM3_EXAM_STAKES: ReadonlyArray<Sem3ExamStake> = [
  {
    courseCode: 'N-AHN (I) 215',
    shortName: 'AHN-I',
    subjectName: 'Adult Health Nursing I',
    hoursLabel: '140h',
    stakePill: '75M Univ',
    stakeDetail: '75M Univ Theory + 100M Practical',
    unitsCount: 11,
  },
  {
    courseCode: 'MICR 201',
    shortName: 'Micro & IC',
    subjectName: 'Microbiology & Infection Control',
    hoursLabel: '40h',
    stakePill: '75M Univ',
    stakeDetail: '75M Univ Theory',
    unitsCount: 15,
  },
  {
    courseCode: 'PHAR (I) 205',
    shortName: 'Pharm-I',
    subjectName: 'Pharmacology I',
    hoursLabel: '20h',
    stakePill: 'Sem 3 Internal',
    stakeDetail: 'Sem 3 Internal (Sem 4 Combined Univ)',
    unitsCount: 8,
  },
  {
    courseCode: 'PATH (I) 210',
    shortName: 'Path-I',
    subjectName: 'Pathology I',
    hoursLabel: '20h',
    stakePill: 'Sem 3 Internal',
    stakeDetail: 'Sem 3 Internal (Sem 4 Combined Univ)',
    unitsCount: 3,
  },
];

export interface Sem3CleanChapter {
  id: string;
  courseCode: string;
  subjectShort: 'AHN-I' | 'Micro & IC' | 'Pharm-I' | 'Path-I';
  incUnitNumber: number;
  unitLabel: string;
  title: string;
  defaultMins: number;
}

export const SEM3_CLEAN_CHAPTERS: ReadonlyArray<Sem3CleanChapter> = [
  // Adult Health Nursing I (N-AHN (I) 215 — Official INC Units 1–11)
  { id: 's3c_ahn_u1_icd', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 1, unitLabel: 'Unit 1 · Med-Surg Basics', title: 'ICD & Nurse Roles (OPD/ICU)', defaultMins: 45 },
  { id: 's3c_ahn_u2_anesthesia', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 2, unitLabel: 'Unit 2 · Intraoperative Care', title: 'Pre-Op & Anesthesia Basics', defaultMins: 45 },
  { id: 's3c_ahn_u2_postop', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 2, unitLabel: 'Unit 2 · Intraoperative Care', title: 'Intra-Op & Post-Op Recovery', defaultMins: 45 },
  { id: 's3c_ahn_u3_shock', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 3, unitLabel: 'Unit 3 · Shock, Pain & Fluids', title: 'Fluid Balance, Shock & Pain', defaultMins: 45 },
  { id: 's3c_ahn_u3_resp_ax', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 4, unitLabel: 'Unit 4 · Respiratory', title: 'Respiratory: Anatomy & Assessment', defaultMins: 45 },
  { id: 's3c_ahn_u3_copd', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 4, unitLabel: 'Unit 4 · Respiratory', title: 'COPD & Asthma', defaultMins: 45 },
  { id: 's3c_ahn_u3_pneumonia', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 4, unitLabel: 'Unit 4 · Respiratory', title: 'Pneumonia & URTI', defaultMins: 45 },
  { id: 's3c_ahn_u3_tb', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 4, unitLabel: 'Unit 4 · Respiratory', title: 'Pulmonary TB & Pleural Effusion', defaultMins: 45 },
  { id: 's3c_ahn_u4_gi_ax', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 5, unitLabel: 'Unit 5 · Digestive System', title: 'GI: Anatomy & Assessment', defaultMins: 45 },
  { id: 's3c_ahn_u4_pud', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 5, unitLabel: 'Unit 5 · Digestive System', title: 'Peptic Ulcer & GERD', defaultMins: 45 },
  { id: 's3c_ahn_u4_liver', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 5, unitLabel: 'Unit 5 · Digestive System', title: 'Cirrhosis, Hepatitis & Pancreatitis', defaultMins: 45 },
  { id: 's3c_ahn_u5_cv_ax', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 6, unitLabel: 'Unit 6 · Cardiovascular & BCLS', title: 'Heart: Anatomy & ECG Basics', defaultMins: 45 },
  { id: 's3c_ahn_u5_hf', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 6, unitLabel: 'Unit 6 · Cardiovascular & BCLS', title: 'Heart Failure & Pulmonary Oedema', defaultMins: 45 },
  { id: 's3c_ahn_u5_cad', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 6, unitLabel: 'Unit 6 · Cardiovascular & BCLS', title: 'Hypertension, Angina & MI', defaultMins: 45 },
  { id: 's3c_ahn_u5_bcls', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 6, unitLabel: 'Unit 6 · Cardiovascular & BCLS', title: 'BCLS & CPR Protocol', defaultMins: 45 },
  { id: 's3c_ahn_u6_blood', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 7, unitLabel: 'Unit 7 · Blood Disorders', title: 'Anemias & Blood Transfusion', defaultMins: 45 },
  { id: 's3c_ahn_u7_endo', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 8, unitLabel: 'Unit 8 · Endocrine System', title: 'Diabetes, Thyroid & Adrenal', defaultMins: 45 },
  { id: 's3c_ahn_u8_derm', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 9, unitLabel: 'Unit 9 · Skin & Burns', title: 'Skin Disorders & Burns Care', defaultMins: 45 },
  { id: 's3c_ahn_u9_ortho', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 10, unitLabel: 'Unit 10 · Musculoskeletal & Rehab', title: 'Fractures, Traction & Arthritis', defaultMins: 45 },
  { id: 's3c_ahn_u11_care', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 10, unitLabel: 'Unit 10 · Musculoskeletal & Rehab', title: 'Rehabilitation & Prosthesis', defaultMins: 30 },
  { id: 's3c_ahn_u10_comm', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', incUnitNumber: 11, unitLabel: 'Unit 11 · Communicable Diseases', title: 'Dengue, Malaria, HIV & Isolation', defaultMins: 45 },

  // Microbiology & Infection Control (MICR 201 — Official INC Units 1–15)
  { id: 's3c_micr_u1_intro', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 1, unitLabel: 'Unit 1 · Introduction', title: 'Microbiology Basics & Microscopy', defaultMins: 45 },
  { id: 's3c_micr_u2_bact', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 2, unitLabel: 'Unit 2 · General Bacteriology', title: 'Bacterial Structure & Staining', defaultMins: 45 },
  { id: 's3c_micr_u3_path', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 3, unitLabel: 'Unit 3 · Pathogenic Microbes', title: 'Cocci, Bacilli & Viruses', defaultMins: 45 },
  { id: 's3c_micr_u4_immun', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 4, unitLabel: 'Unit 4 · Immunity', title: 'Immunity, Vaccines & Cold Chain', defaultMins: 45 },
  { id: 's3c_micr_u5_hai', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 5, unitLabel: 'Unit 5 · Hospital Infections (HAI)', title: 'Hospital Infection Bundles', defaultMins: 45 },
  { id: 's3c_micr_u6_iso', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 6, unitLabel: 'Unit 6 · Isolation & PPE', title: 'Isolation Precautions & PPE', defaultMins: 45 },
  { id: 's3c_micr_u7_hand', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 7, unitLabel: 'Unit 7 · Hand Hygiene', title: 'WHO 5 Moments & Hand Hygiene', defaultMins: 30 },
  { id: 's3c_micr_u6_steril', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 8, unitLabel: 'Unit 8 · Disinfection & Sterilization', title: 'Disinfection, Autoclaving & Spaulding', defaultMins: 45 },
  { id: 's3c_micr_u9_spec', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 9, unitLabel: 'Unit 9 · Specimen Collection', title: 'Specimen Collection & Transport', defaultMins: 30 },
  { id: 's3c_micr_u8_bmw', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 10, unitLabel: 'Unit 10 · Biomedical Waste', title: 'BMW 2017 Rules & Laundry', defaultMins: 45 },
  { id: 's3c_micr_u11_amr', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 11, unitLabel: 'Unit 11 · Antibiotic Stewardship', title: 'AMR, MRSA & Stewardship', defaultMins: 45 },
  { id: 's3c_micr_u12_safety', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 12, unitLabel: 'Unit 12 · Patient Safety & RCA', title: 'Patient Safety Indicators, RCA & CAPA', defaultMins: 45 },
  { id: 's3c_micr_u13_ipsg', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 13, unitLabel: 'Unit 13 · Safety Goals (IPSG)', title: 'International Patient Safety Goals', defaultMins: 30 },
  { id: 's3c_micr_u14_protocols', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 14, unitLabel: 'Unit 14 · Safety Protocols', title: '5S, Fire, Radiation & HAZMAT Safety', defaultMins: 45 },
  { id: 's3c_micr_u15_employee', courseCode: 'MICR 201', subjectShort: 'Micro & IC', incUnitNumber: 15, unitLabel: 'Unit 15 · Staff Safety & NSI', title: 'Needle Stick Injury (NSI) & PEP', defaultMins: 30 },

  // Pharmacology I (PHAR (I) 205 — Official INC Units 1–8)
  { id: 's3c_phar_u1_gen', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 1, unitLabel: 'Unit 1 · General Pharm', title: 'Pharmacokinetics & Dynamics', defaultMins: 45 },
  { id: 's3c_phar_u3_anti', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 2, unitLabel: 'Unit 2 · Antiseptics', title: 'Antiseptics & Disinfectants', defaultMins: 30 },
  { id: 's3c_phar_u4_gi', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 3, unitLabel: 'Unit 3 · GI Drugs', title: 'Antacids, PPIs & Antiemetics', defaultMins: 45 },
  { id: 's3c_phar_u5_resp', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 4, unitLabel: 'Unit 4 · Respiratory Drugs', title: 'Bronchodilators & Cough Drugs', defaultMins: 45 },
  { id: 's3c_phar_u6_cv', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 5, unitLabel: 'Unit 5 · CV & Blood Drugs', title: 'Antihypertensives & Diuretics', defaultMins: 45 },
  { id: 's3c_phar_u7_endo', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 6, unitLabel: 'Unit 6 · Endocrine Drugs', title: 'Insulin & Oral Hypoglycemics', defaultMins: 45 },
  { id: 's3c_phar_u7_derm', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 7, unitLabel: 'Unit 7 · Skin & Burns Drugs', title: 'Antihistaminics, Antifungals & Burns', defaultMins: 30 },
  { id: 's3c_phar_u2_abx', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', incUnitNumber: 8, unitLabel: 'Unit 8 · Antimicrobials', title: 'Antimicrobial & Communicable Drugs', defaultMins: 45 },

  // Pathology I (PATH (I) 210 — Official INC Units 1–3)
  { id: 's3c_path_u1_cell', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', incUnitNumber: 1, unitLabel: 'Unit 1 · General Pathology', title: 'Cell Injury & Necrosis', defaultMins: 45 },
  { id: 's3c_path_u2_inflam', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', incUnitNumber: 1, unitLabel: 'Unit 1 · General Pathology', title: 'Inflammation & Wound Healing', defaultMins: 45 },
  { id: 's3c_path_u3_neo', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', incUnitNumber: 1, unitLabel: 'Unit 1 · General Pathology', title: 'Benign vs Malignant & Edema', defaultMins: 45 },
  { id: 's3c_path_u2_systems', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', incUnitNumber: 2, unitLabel: 'Unit 2 · Special Pathology', title: 'Systemic Pathology (Resp, CV, GI, Liver)', defaultMins: 45 },
  { id: 's3c_path_u3_hema', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', incUnitNumber: 3, unitLabel: 'Unit 3 · Hematology & Blood Bank', title: 'Blood Tests, Coagulation & Blood Bank', defaultMins: 45 },
];

const SEM3_COURSES_INDEX = new Map(
  (INC_BSC_NURSING_SEMESTERS.find((s) => s.semester === 3)?.courses ?? []).map((c) => [
    c.courseCode,
    new Map(c.units.map((u) => [u.unitNumber, u.topics])),
  ]),
);

export function getIncTopicsForCleanChapter(chapter: Sem3CleanChapter): readonly string[] {
  return SEM3_COURSES_INDEX.get(chapter.courseCode)?.get(chapter.incUnitNumber) ?? [];
}

export function getIncTopicsByCourseAndUnit(
  courseCode: string | null | undefined,
  unitLabel: string | null | undefined,
): readonly string[] {
  if (!courseCode || !unitLabel) return [];
  const m = /Unit\s+(\d+)/i.exec(unitLabel);
  if (!m) return [];
  return SEM3_COURSES_INDEX.get(courseCode)?.get(Number(m[1])) ?? [];
}

export function getSem3ExamStakeBySubject(subject: string): Sem3ExamStake | null {
  const s = subject.toLowerCase();
  if (s.includes('ahn') || s.includes('adult')) return SEM3_EXAM_STAKES[0];
  if (s.includes('micro')) return SEM3_EXAM_STAKES[1];
  if (s.includes('pharm')) return SEM3_EXAM_STAKES[2];
  if (s.includes('path')) return SEM3_EXAM_STAKES[3];
  return null;
}

export function formatCleanNursingTitle(raw: string): string {
  return raw
    .replace(/^Unit\s+\d+\s*[·\-–:]\s*/i, '')
    .replace(/^Sec\s+[AB]\s*[·\-–:]\s*/i, '')
    .replace(/\(\+?\s*BCLS\s+Module\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}
