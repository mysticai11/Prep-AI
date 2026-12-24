export const EXAMOS_LLM_EXTRACTION_PROMPT = `You are a competitive exam strategist. Convert the exam syllabus I paste below into valid JSON strictly matching this ExamOS schema (return JSON only, no markdown commentary):

{
  "name": "Exam Name",
  "shortLabel": "Short Name",
  "horizonDays": 60,
  "dailyFloorMinutes": 240,
  "dailyPeakMinutes": 360,
  "writtenMaxMarks": 100,
  "totalQuestions": 100,
  "durationMinutes": 90,
  "negativePerWrong": 0.25,
  "wrongAnswerCap": 15,
  "sections": [
    {
      "shortName": "Maths",
      "name": "Quantitative Aptitude",
      "maxMarks": 25,
      "targetMarks": 20,
      "floorDailyMinutes": 60,
      "peakDailyMinutes": 90,
      "topics": [
        {
          "canonicalKey": "math_percentage",
          "title": "Percentage & Venn Diagrams",
          "tier": "T1",
          "subtopics": ["Base change", "Successive %", "Venn diagrams"],
          "estimatedMinutes": 60,
          "courseFilter": "KEEP",
          "pyqQuestions": 4
        }
      ]
    }
  ]
}

Here is my syllabus:
[PASTE SYLLABUS OR NOTIFICATION HERE]`;

export interface ImportedExamDraft {
  name: string;
  shortLabel?: string;
  horizonDays?: number;
  dailyFloorMinutes?: number;
  dailyPeakMinutes?: number;
  writtenMaxMarks?: number;
  totalQuestions?: number;
  durationMinutes?: number;
  negativePerWrong?: number;
  wrongAnswerCap?: number;
  sections: Array<{
    shortName: string;
    name: string;
    maxMarks?: number;
    targetMarks?: number;
    floorDailyMinutes?: number;
    peakDailyMinutes?: number;
    topics: Array<{
      canonicalKey?: string;
      title: string;
      tier?: 'T1' | 'T2' | 'T3';
      subtopics?: string[];
      estimatedMinutes?: number;
      courseFilter?: 'KEEP' | 'SKIP' | 'SUPPLEMENT';
      pyqQuestions?: number;
    }>;
  }>;
}
