// Clean concise B.Sc. Nursing Sem 3 chapter catalogue + verified exam-stake labels.
// Complements `incBscNursingCurriculum.ts` (which keeps all 37 official verbatim INC Gazette units intact).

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
  unitLabel: string;
  title: string;
  defaultMins: number;
}

export const SEM3_CLEAN_CHAPTERS: ReadonlyArray<Sem3CleanChapter> = [
  // Adult Health Nursing I (N-AHN (I) 215)
  { id: 's3c_ahn_u1_icd', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 1 · Introduction', title: 'ICD & Nurse Roles (OPD/ICU)', defaultMins: 45 },
  { id: 's3c_ahn_u2_anesthesia', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 2 · Perioperative Care', title: 'Pre-Op & Anesthesia Basics', defaultMins: 45 },
  { id: 's3c_ahn_u2_postop', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 2 · Perioperative Care', title: 'Intra-Op & Post-Op Recovery', defaultMins: 45 },
  { id: 's3c_ahn_u3_resp_ax', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 3 · Respiratory System', title: 'Respiratory: Anatomy & Assessment', defaultMins: 45 },
  { id: 's3c_ahn_u3_copd', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 3 · Respiratory System', title: 'COPD & Asthma', defaultMins: 45 },
  { id: 's3c_ahn_u3_pneumonia', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 3 · Respiratory System', title: 'Pneumonia & URTI', defaultMins: 45 },
  { id: 's3c_ahn_u3_tb', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 3 · Respiratory System', title: 'Pulmonary TB & Pleural Effusion', defaultMins: 45 },
  { id: 's3c_ahn_u4_gi_ax', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 4 · Digestive System', title: 'GI: Anatomy & Assessment', defaultMins: 45 },
  { id: 's3c_ahn_u4_pud', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 4 · Digestive System', title: 'Peptic Ulcer & GERD', defaultMins: 45 },
  { id: 's3c_ahn_u4_liver', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 4 · Digestive System', title: 'Cirrhosis, Hepatitis & Pancreatitis', defaultMins: 45 },
  { id: 's3c_ahn_u5_cv_ax', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 5 · Cardiovascular', title: 'Heart: Anatomy & ECG Basics', defaultMins: 45 },
  { id: 's3c_ahn_u5_hf', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 5 · Cardiovascular', title: 'Heart Failure & Pulmonary Oedema', defaultMins: 45 },
  { id: 's3c_ahn_u5_cad', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 5 · Cardiovascular', title: 'Hypertension, Angina & MI', defaultMins: 45 },
  { id: 's3c_ahn_u5_bcls', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 5 · Cardiovascular', title: 'BCLS & CPR Protocol', defaultMins: 45 },
  { id: 's3c_ahn_u6_blood', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 6 · Hematology', title: 'Anemias & Blood Transfusion', defaultMins: 45 },
  { id: 's3c_ahn_u7_endo', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 7 · Endocrine', title: 'Diabetes, Thyroid & Adrenal', defaultMins: 45 },
  { id: 's3c_ahn_u8_derm', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 8 · Integumentary', title: 'Skin Disorders & Burns Care', defaultMins: 45 },
  { id: 's3c_ahn_u9_ortho', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 9 · Musculoskeletal', title: 'Fractures, Traction & Arthritis', defaultMins: 45 },
  { id: 's3c_ahn_u10_comm', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 10 · Communicable', title: 'Dengue, Malaria, HIV & Isolation', defaultMins: 45 },
  { id: 's3c_ahn_u11_care', courseCode: 'N-AHN (I) 215', subjectShort: 'AHN-I', unitLabel: 'Unit 11 · Rehabilitation', title: 'Rehab & Palliative Care', defaultMins: 30 },

  // Microbiology & Infection Control (MICR 201)
  { id: 's3c_micr_u1_intro', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 1 · Introduction', title: 'Microbiology Basics & Microscopy', defaultMins: 45 },
  { id: 's3c_micr_u2_bact', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 2 · General Bacteriology', title: 'Bacterial Structure & Staining', defaultMins: 45 },
  { id: 's3c_micr_u3_path', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 3 · Pathogenic Microbes', title: 'Cocci, Bacilli & Viruses', defaultMins: 45 },
  { id: 's3c_micr_u4_immun', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 4 · Immunity', title: 'Immunity, Vaccines & Cold Chain', defaultMins: 45 },
  { id: 's3c_micr_u5_hai', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 5 · Infection Control', title: 'Hospital Infection Bundles', defaultMins: 45 },
  { id: 's3c_micr_u6_steril', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 6 · Sterilization', title: 'Disinfection & Autoclaving', defaultMins: 45 },
  { id: 's3c_micr_u7_hand', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 7 · Hand Hygiene & PPE', title: 'WHO 5 Moments & PPE', defaultMins: 30 },
  { id: 's3c_micr_u8_bmw', courseCode: 'MICR 201', subjectShort: 'Micro & IC', unitLabel: 'Unit 8 · Biomedical Waste', title: 'Biomedical Waste Rules', defaultMins: 45 },

  // Pharmacology I (PHAR (I) 205)
  { id: 's3c_phar_u1_gen', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 1 · General Pharm', title: 'Pharmacokinetics & Dynamics', defaultMins: 45 },
  { id: 's3c_phar_u2_abx', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 2 · Chemotherapy', title: 'Antimicrobial Drug Classes', defaultMins: 45 },
  { id: 's3c_phar_u3_anti', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 3 · Antiseptics', title: 'Antiseptics & Disinfectants', defaultMins: 30 },
  { id: 's3c_phar_u4_gi', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 4 · GI Drugs', title: 'Antacids, PPIs & Antiemetics', defaultMins: 45 },
  { id: 's3c_phar_u5_resp', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 5 · Respiratory Drugs', title: 'Bronchodilators & Cough Drugs', defaultMins: 45 },
  { id: 's3c_phar_u6_cv', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 6 · CV Drugs', title: 'Antihypertensives & Diuretics', defaultMins: 45 },
  { id: 's3c_phar_u7_endo', courseCode: 'PHAR (I) 205', subjectShort: 'Pharm-I', unitLabel: 'Unit 7 · Endocrine Drugs', title: 'Insulin & Oral Hypoglycemics', defaultMins: 45 },

  // Pathology I (PATH (I) 210)
  { id: 's3c_path_u1_cell', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', unitLabel: 'Unit 1 · Cell Injury', title: 'Cell Injury & Necrosis', defaultMins: 45 },
  { id: 's3c_path_u2_inflam', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', unitLabel: 'Unit 2 · Inflammation', title: 'Inflammation & Wound Healing', defaultMins: 45 },
  { id: 's3c_path_u3_neo', courseCode: 'PATH (I) 210', subjectShort: 'Path-I', unitLabel: 'Unit 3 · Neoplasia & Immunity', title: 'Benign vs Malignant & Edema', defaultMins: 45 },
];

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
