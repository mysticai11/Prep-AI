import type { DbPyqPackRow, DbPyqPassageRow, DbPyqQuestionRow } from '../../../db/repository';
import { PYQ_MULTI_STATEMENT_V4 } from './multiStatementPack';
import { PYQ_PASSAGE_QUESTIONS_V4, PYQ_PASSAGES_V4 } from './passagesAndSets';
import { PYQ_QUANT_REAS_V4 } from './quantReasPack';

export function buildV4PyqBundle(): {
  packs: DbPyqPackRow[];
  passages: DbPyqPassageRow[];
  questions: DbPyqQuestionRow[];
} {
  const now = Date.now();
  const packs: DbPyqPackRow[] = [
    {
      id: 'pack_v4_passages',
      name: 'Kuon 2026 Shared-Stimulus Sets (RC, Cloze, Puzzles, DI)',
      workspace_id: 'all',
      source_note: '8 × 5Q CBT split-pane sets calibrated to 2024–2026 difficulty.',
      imported_at: now,
    },
    {
      id: 'pack_v4_multistatement',
      name: 'Kuon 2026 Multi-Statement, Assertion–Reason & Match-List Pack',
      workspace_id: 'all',
      source_note: 'JKSSB, SSC CKT, NT, JKP SI, RRB NCERT & J&K Bank high-trap sets.',
      imported_at: now,
    },
    {
      id: 'pack_v4_quant_reas',
      name: 'Kuon 2026 Quant, Adv Maths & Reasoning Shortcut Bank',
      workspace_id: 'all',
      source_note: 'Exact 30-second topper shortcuts + NT Jammu/Kashmir land units.',
      imported_at: now,
    },
  ];
  return {
    packs,
    passages: PYQ_PASSAGES_V4,
    questions: [...PYQ_PASSAGE_QUESTIONS_V4, ...PYQ_MULTI_STATEMENT_V4, ...PYQ_QUANT_REAS_V4],
  };
}
