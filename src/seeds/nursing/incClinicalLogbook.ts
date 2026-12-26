// Official INC B.Sc. Nursing Clinical Logbook (Procedural Competencies)
// Extracted from INC Gazette F.No. 11-1/2019-INC (July 5, 2021), pp. 418–451.

import type { NursingSemesterNumber } from './incBscNursingCurriculum';

export interface IncClinicalProcedureSeed {
  id: string;
  semester: NursingSemesterNumber;
  category: string;
  title: string;
}

export const INC_CLINICAL_PROCEDURES: readonly IncClinicalProcedureSeed[] = [
  // Semester I
  { id: 'proc_s1_1', semester: 1, category: 'Communication & Documentation', title: 'Maintaining IPR & therapeutic communication' },
  { id: 'proc_s1_2', semester: 1, category: 'Communication & Documentation', title: 'Verbal & written shift report / charting' },
  { id: 'proc_s1_3', semester: 1, category: 'Monitoring Vital Signs', title: 'Temperature (oral, axillary, rectal, tympanic)' },
  { id: 'proc_s1_4', semester: 1, category: 'Monitoring Vital Signs', title: 'Pulse (radial & apical), respiration & blood pressure' },
  { id: 'proc_s1_5', semester: 1, category: 'Hot & Cold Application', title: 'Cold compress, hot compress, ice cap & tepid sponge' },
  { id: 'proc_s1_6', semester: 1, category: 'Infection Control', title: 'Hand hygiene (medical & surgical) and PPE donning/doffing' },
  { id: 'proc_s1_7', semester: 1, category: 'Comfort & Mobility', title: 'Bed making (open/occupied), positions & ROM exercises' },
  { id: 'proc_s1_8', semester: 1, category: 'Admission & Discharge', title: 'Admission, intra-hospital transfer & discharge teaching' },

  // Semester II
  { id: 'proc_s2_1', semester: 2, category: 'Hygiene', title: 'Sponge/bed bath, oral, hair & perineal/catheter care' },
  { id: 'proc_s2_2', semester: 2, category: 'Hygiene', title: 'Pressure injury risk assessment (Braden scale) & skin care' },
  { id: 'proc_s2_3', semester: 2, category: 'Nursing Process', title: 'Assessment, NANDA diagnosis, care plan & evaluation' },
  { id: 'proc_s2_4', semester: 2, category: 'Nutrition & Fluid', title: 'NG tube feed preparation, insertion assist & I/O chart' },
  { id: 'proc_s2_5', semester: 2, category: 'Elimination & Specimens', title: 'Enema, bowel wash & urine/stool/sputum collection' },
  { id: 'proc_s2_6', semester: 2, category: 'Oxygenation & Meds', title: 'O2 via mask/prongs, oral/IM/SC/rectal medication admin' },
  { id: 'proc_s2_7', semester: 2, category: 'First Aid & Emergencies', title: 'Bandages/binders & Basic CPR (First Aid module)' },

  // Semester III (Adult Health Nursing I — Gazette pp. 422–425)
  { id: 'proc_s3_iv1', semester: 3, category: 'Medical · IV Therapy', title: 'IV cannulation & site selection' },
  { id: 'proc_s3_iv2', semester: 3, category: 'Medical · IV Therapy', title: 'IV maintenance, flow-rate monitoring & flushing' },
  { id: 'proc_s3_iv3', semester: 3, category: 'Medical · IV Therapy', title: 'Administration of IV medication (push / infusion)' },
  { id: 'proc_s3_iv4', semester: 3, category: 'Medical · IV Therapy', title: 'Care of patient with Central Line' },
  { id: 'proc_s3_dx1', semester: 3, category: 'Medical · Diagnostics', title: 'Assist & post-care: Thoracentesis' },
  { id: 'proc_s3_dx2', semester: 3, category: 'Medical · Diagnostics', title: 'Assist & post-care: Abdominal paracentesis' },
  { id: 'proc_s3_resp1', semester: 3, category: 'Medical · Respiratory', title: 'Oxygen administration via Venturi mask' },
  { id: 'proc_s3_resp2', semester: 3, category: 'Medical · Respiratory', title: 'Nebulization therapy & post-monitoring' },
  { id: 'proc_s3_resp3', semester: 3, category: 'Medical · Respiratory', title: 'Chest tube / water-seal drainage care' },
  { id: 'proc_s3_surg1', semester: 3, category: 'Surgical Care', title: 'Pre-operative checklist & surgical site preparation' },
  { id: 'proc_s3_surg2', semester: 3, category: 'Surgical Care', title: 'Sterile surgical dressing & suture removal assist' },
  { id: 'proc_s3_surg3', semester: 3, category: 'Surgical Care', title: 'Ostomy / colostomy pouch care & education' },
  { id: 'proc_s3_card1', semester: 3, category: 'Cardiology & BCLS', title: '12-lead ECG recording & basic rhythm recognition' },
  { id: 'proc_s3_card2', semester: 3, category: 'Cardiology & BCLS', title: 'Blood transfusion setup & reaction monitoring' },
  { id: 'proc_s3_card3', semester: 3, category: 'Cardiology & BCLS', title: 'BCLS: adult CPR & AED sequence' },
  { id: 'proc_s3_msk1', semester: 3, category: 'Musculoskeletal', title: 'POP cast care & neurovascular (6 Ps) check' },
  { id: 'proc_s3_msk2', semester: 3, category: 'Musculoskeletal', title: 'Skin/skeletal traction & pin-site care' },
  { id: 'proc_s3_or1', semester: 3, category: 'Operating Room (OT)', title: 'WHO Surgical Safety Checklist & scrubbing/gowning' },

  // Semester IV (Adult Health Nursing II — Gazette pp. 425–429)
  { id: 'proc_s4_1', semester: 4, category: 'ENT & Eye', title: 'Ear irrigation, eye instillation & tracheostomy care' },
  { id: 'proc_s4_2', semester: 4, category: 'Nephrology & Urology', title: 'Dialysis patient care & AV fistula assessment' },
  { id: 'proc_s4_3', semester: 4, category: 'Burns & Oncology', title: 'Burns TBSA charting, sterile dressing & chemo safety' },
  { id: 'proc_s4_4', semester: 4, category: 'Neurology & ICU', title: 'GCS neuro exam, suctioning & ventilator checks' },
  { id: 'proc_s4_5', semester: 4, category: 'Geriatric & Palliative', title: 'Comprehensive geriatric & pain/symptom assessment' },

  // Semester V
  { id: 'proc_s5_1', semester: 5, category: 'Child Health I', title: 'Newborn anthropometry, Apgar & KMC teaching' },
  { id: 'proc_s5_2', semester: 5, category: 'Child Health I', title: 'IMNCI sick-child assessment & immunization schedule' },
  { id: 'proc_s5_3', semester: 5, category: 'Mental Health I', title: 'Mental Status Examination (MSE) & process recording' },
  { id: 'proc_s5_4', semester: 5, category: 'Community Health I', title: 'Home visit bag technique & family health survey' },

  // Semester VI
  { id: 'proc_s6_1', semester: 6, category: 'Child Health II', title: 'Pediatric IV dose calculation & fluid monitoring' },
  { id: 'proc_s6_2', semester: 6, category: 'Mental Health II', title: 'Crisis intervention & ECT pre/post nursing care' },
  { id: 'proc_s6_3', semester: 6, category: 'OBG I (SBA)', title: 'Antenatal Leopold maneuvers & FHR monitoring' },
  { id: 'proc_s6_4', semester: 6, category: 'OBG I (SBA)', title: 'Partograph plotting & AMTSL delivery assist' },

  // Semester VII
  { id: 'proc_s7_1', semester: 7, category: 'Community Health II', title: 'Outbreak line-listing & HWC screening camp' },
  { id: 'proc_s7_2', semester: 7, category: 'Research & Stats', title: 'Research proposal, tool validation & data analysis' },
  { id: 'proc_s7_3', semester: 7, category: 'OBG II', title: 'PPH emergency protocol & Safe Delivery App drills' },

  // Semester VIII (Internship)
  { id: 'proc_s8_1', semester: 8, category: 'Internship Competency', title: 'Independent AHN ward shift & OSCE station' },
  { id: 'proc_s8_2', semester: 8, category: 'Internship Competency', title: 'Independent OBG normal delivery & OSCE station' },
  { id: 'proc_s8_3', semester: 8, category: 'Internship Competency', title: 'Independent CHN, Pediatric & Psych OSCE stations' },
];

export function getClinicalProceduresForSemester(
  semester: NursingSemesterNumber,
): readonly IncClinicalProcedureSeed[] {
  return INC_CLINICAL_PROCEDURES.filter((p) => p.semester === semester);
}
