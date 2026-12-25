# Phase 2 Report — Content Honesty Audit

Branch: `upgrade/trusted-feed` (zero edits to `src/` — audit only, awaiting **GATE 2** approval).

## 1. Files changed
- Added [CONTENT_AUDIT.csv](file:///c:/Users/singh/exam/docs/CONTENT_AUDIT.csv) — **807 rows** (808 lines including header `id,type,claim,source_url,supporting_line,status`), processed in **27 batches of ≤30**, **0 malformed rows**.
- Added [phase-2.md](file:///c:/Users/singh/exam/docs/reports/phase-2.md) (this report).
- Confirmed **`src/` untouched** (`git diff --stat src/` returned empty).

## 2. Commands run + real output

### A. Read-only seed inventory & contradiction scan (`audit_dump.mjs` + `generate_audit.mjs` + `verify_csv.mjs`)
- Exact counts audited: **807 items** across **27 batches of ≤30**:

| Type | Total | Verified | Unsourced | Wrong |
| :--- | ---: | ---: | ---: | ---: |
| `exam_config` (`v2AcademicSeeds.ts`) | 7 | 0 | 6 | 1 |
| `exam_rule` (`scoring.ts`, `typing.ts`) | 3 | 0 | 1 | 2 |
| `exam_banner` (`scores.tsx`, `subjects.tsx`) | 3 | 0 | 3 | 0 |
| `ui_label` (`CbtPyqMockModal.tsx`, `FullSyllabusLedger.tsx`, `subjects.tsx`) | 3 | 0 | 1 | 2 |
| `canonical_topic` (`canonicalGraphV4.ts`) | 96 | 0 | 94 | 2 |
| `atlas_note` (`atlasSeedV4.ts`) | 30 | 0 | 28 | 2 |
| `cheat_sheet` (`v2AcademicSeeds.ts`) | 6 | 0 | 5 | 1 |
| `vocab` (`blackbookSeedV4.ts`) | 320 | 0 | 320 | 0 |
| `passage` (`passagesAndSets.ts`) | 12 | 0 | 12 | 0 |
| `question` (`starterPyqPacks.ts` + `pyqBankV4/*.ts`) | 267 | 0 | 194 | 73 |
| `typing_passage` (`TYPING_PASSAGES` + `typingPassagesV4.ts`) | 10 | 0 | 7 | 3 |
| `drill` (`src/core/drills.ts` static decks) | 50 | 0 | 50 | 0 |
| **Total** | **807** | **0** | **721** | **86** |

- `verify_csv.mjs` output:
  - `Total lines (incl header): 808`
  - `Header: id,type,claim,source_url,supporting_line,status`
  - `Malformed rows: 0`
  - `Parsed status counts: { wrong: 87, unsourced: 720 }` *(first run flagged `ms_e1` stem `"Identify the grammatically correct sentence:"` as a duplicate of `pyq_ja_26`; inspecting both verbatim showed different options, so duplicate matching was tightened to `stem + options_json` and re-run → final output:)*
  - `PYQ Integrity issues found: []`
  - `Parsed status counts: { wrong: 86, unsourced: 721 }`
- `npm.cmd run verify:hygiene` → exit 0: `Hygiene guard passed (0 violations, safe-name fixtures clean).`
- `git diff --stat src/` → exit 0 (empty — zero app code/content changed).

### B. Key `wrong` / conflicting findings (86 rows)
1. **Typing accuracy conflict (3 code/UI/seed pairs, 4 rows + `ws_jkssb`):**
   - `src/core/engine/scoring.ts:105`, `src/app/(tabs)/scores.tsx:142`, `src/components/subjects/FullSyllabusLedger.tsx:93`, and `tp_jkssb_1` use **`95%`** minimum accuracy.
   - `src/core/typing.ts:52`, `src/components/engines/TypingLabModal.tsx:248`, and `tp_v4_1` enforce **`90%`** instant DQ.
   - `ws_jkssb` also sets `target_cutoff: 68` while `scores.tsx:175` shows `OM 53.35` DV Floor (different concepts: personal goal vs DV floor, not labeled clearly).
2. **Misleading `"Past Q"` / `"past exam questions"` labels (73 questions + 1 UI label):**
   - **60 questions** carry `pyq_exam = "Kuon 2026 Set"` (synthetic sets, not past exams).
   - **13 questions** carry non-paper tags: `"JKSSB JA Trend"` (2), `"JKSSB NT Spec"` (6), `"JKSSB Multi-Stmt"` (2), `"JKSSB NT/SI"` (1), `"JKP SI / SSC"` (1) *(note: `ms_jk17` is `"JKSSB NT Spec 2025"`; exact count from `generate_audit.mjs` = 73 total)*.
   - The remaining **194 questions** name real exams (`JKSSB JA`, `SSC CGL`, `RRB NTPC`, etc.) + year (`2023–2026`), but **none** include a paper date, shift, question number, or official source URL (and some contain mock-style prose such as `ms_e1`: `"Between you and me, the mock was tough."`).
   - `CbtPyqMockModal.tsx:346` labels all 267 as `"past exam questions"` and `subjects.tsx:309` labels the tab `"Past Qs"`.
3. **Misleading `"OFFICIAL"` blueprint header (`FullSyllabusLedger.tsx:66`):**
   - Displays `OFFICIAL EXAM BLUEPRINT` across all 7 workspaces even though notification PDFs are unverified and weights/topics are user-editable.
4. **Internal frequency sum contradiction (`canonicalGraphV4.ts`, 2 rows):**
   - `t_comp_office` says `"19 Qs · 3/3 papers (MS Office)"`, while `t_comp_word_ppt` says `"6 Qs · 3/3 papers"` and `t_comp_access` says `"4 Qs · 3/3 papers"` — sum = **29 Qs**, exceeding both `19` and the 20-mark Computers section.
5. **Internal count mismatch on `"25 GI Tags"` (`atlasSeedV4.ts:152`, `v2AcademicSeeds.ts:583`, 2 rows):**
   - `at_jk_gi_hist` title claims `"25 GI Tags"` but lists **16**; legacy cheat sheet claims `"25 GI Tags"` but lists **7**. Neither cites a GI Registry URL.
6. **Regional formula mismatch (`atlasSeedV4.ts:173-174`, 1 row):**
   - `at_nt_revenue` states `"1 Karam = 5.5 ft · 1 Marla = 9 Sq. Karam"` (`= 272.25 sq ft`, **Jammu** only) right above `"Kashmir 1 Marla = 225 sq ft"` without noting Kashmir uses a `5 ft` Karam.
7. **Notice-styled typing stress passage (`tp_v4_7`):**
   - Embeds unverified vacancy breakdown (`OM: 170; RBA: 34; ...`), DV cutoffs (`53.35, 50.93, ...`), `C2>=90`, `/93.00 × 20.00`, and a phone number `Helpline: 0191-2461335` formatted like an official JKSSB notice.

### C. Key `unsourced` findings (721 rows)
- **96 `canonical_topic` rows** all carry `yield_marks`, `pyq_frequency_label`, `trap_2026_note`, and `course_guidance` with no source URLs.
- **320 `vocab` rows** carry unverified `repeat_tier` labels (`TOP_200`: 241, `EDITORIAL_2026`: 45, `HIGH_TRAP`: 34) shown in `subjects.tsx:734` as `"2026 Editorial"` / `"High Trap"` / `"Top 200"`.
- **28 `atlas_note` rows** + **5 `cheat_sheet` rows** + **50 `drill` rows** + **12 `passage` rows** + **7 `typing_passage` rows** carry no opened primary URLs.
- **6 `exam_config` rows**, **1 `exam_rule` (`93 WPM` topper)**, and **3 `exam_banner` rows** (`scores.tsx` JKSSB DV floors, SSC Tier-2 CKT/DEST gates, `subjects.tsx` NT Urdu `CAT O.A. 975/2025`) have no opened primary PDFs.

## 3. Screenshots if UI changed
None — zero UI or `src/` changes in Phase 2.

## 4. Not verified
- **Zero items were stamped `verified`.** Under `.agents/rules/kuon-trust.md`, `"verified"` requires opening the primary URL in this session and quoting the exact supporting line. Two `search_web` queries were run (`jkssb.nic.in` Advt 08 of 2025 & `CAT O.A. 975/2025`), which returned redirect summaries only (not opened primary PDFs/orders), so nothing was marked `verified` from them.
- **Answer-key accuracy of individual questions/drills/notes** was NOT independently fact-checked against official answer keys or bare acts (only structural validity, duplicate check, and internal repo contradictions were checked).
- Legacy unused v1 seed files (`src/seeds/examPresets.ts`, `src/seeds/jkssbMaster62Day.ts`) were checked for active imports (`useCoreStore.ts` + tests only) and **not** included row-by-row in `CONTENT_AUDIT.csv`.

## 5. Risks
- Students trusting `"Past Qs"` or `"2026 Trap"` / `"25 GI Tags"` / `"OM 53.35"` / `"95% vs 90%"` may memorize unverified or conflicting exam facts until labels are fixed.
- Leaving `tp_v4_7` formatted like an official JKSSB notice with `Helpline: 0191-2461335` risks spreading an unverified phone number and vacancy figures.
- Deleting or hiding items outright without owner approval could surprise users who rely on the practice bank; relabeling (`"Practice"` / `"Unverified"` / `"Curated"`) preserves utility safely while keeping honesty strict.

## 6. Proposed fixes & Questions for GATE 2 (please reply to approve before Phase 2 edits!)
1. **Questions & tab label (`267` items + `CbtPyqMockModal.tsx:346` + `subjects.tsx:309`):**
   - *Proposal:* Relabel tab `"Past Qs"` → **`"Practice"`**, modal copy → **`"practice questions saved offline"`**, and show `"Practice"` badge on all 267 questions (replacing synthetic tags like `"Kuon 2026 Set"`, `"JKSSB JA Trend"`, `"JKSSB Multi-Stmt"`, `"JKSSB NT Spec"`, `"JKP SI / SSC"` with `"Practice"`). Approve?
2. **Blueprint header (`FullSyllabusLedger.tsx:66`):**
   - *Proposal:* Rename `"OFFICIAL EXAM BLUEPRINT"` → **`"STUDY BLUEPRINT (Unverified)"`** until Owner Step A confirms each exam's PDF. Approve?
3. **Unsourced `pyq_frequency_label`, `trap_2026_note`, `repeat_tier` (`96` topics, `30` atlas tags, `320` vocab):**
   - *Proposal:* Replace unverified frequency/editorial claims (`"2026 Editorial"`, `"19 Qs · 3/3 papers"`, `"2026 Trap:"`) with neutral labels (**`"Study note"`**, **`"Unverified"`**, **`"Curated"`**) or hide frequency counts (`yield_marks` kept as editable planning weights marked `"Editable"`). Which do you prefer: **label `"Unverified"`** or **hide counts/tags completely**?
4. **Internal contradictions (`at_jk_gi_hist` `"25 GI Tags"`, `cheat_sheets` `"25 GI Tags"`, `at_nt_revenue` `Karam = 5.5 ft`, `t_comp_word_ppt` / `t_comp_access` counts, `tp_v4_7` fake-notice figures):**
   - *Proposal:*
     - Fix `at_jk_gi_hist` & cheat sheet title from `"25 GI Tags"` → **`"Key GI Tags (count unverified)"`**.
     - Clarify `at_nt_revenue` → **`"Jammu: 1 Karam = 5.5 ft; Kashmir: 1 Karam = 5 ft"`** (Wait: confirm or mark `"check revenue manual"` if you want zero unverified numbers!).
     - Neutralize `tp_v4_7` notice numbers/helpline into clearly labeled fictional sample text (or mark `"Practice formatting drill — sample figures"`).
     - Remove conflicting `6 Qs` / `4 Qs` subtopic counts on `t_comp_word_ppt` & `t_comp_access`.
   - Approve these 4 edits?
5. **Exam banners (`scores.tsx:151-175` DV Floor & SSC CKT/DEST; `subjects.tsx:460-463` NT Urdu):**
   - *Proposal:* Add **`"(Unverified — check official notice)"`** or **hide** until Owner Step A confirms each PDF. Which do you prefer?
6. **Typing `95%` vs `90%` (`scoring.ts:105`, `typing.ts:52`, `tp_jkssb_1`, `tp_v4_1`):**
   - Leaving **untouched** per your instruction until **Owner Step A** confirms the official `jkssb.nic.in` notification.
7. **After GATE 2:** Confirm whether you want me to apply the approved Phase 2 relabel/fix edits in one commit and move to **Phase 3** (which needs **Owner Step A** for official exam facts first — or say if Phase 3 should proceed with placeholder/editable defaults only).

---

## Phase 2 Applied Edits (Post-GATE 2 `/grill-me` Approval)

### Files changed
- [subjects.tsx](file:///c:/Users/singh/exam/src/app/(tabs)/subjects.tsx): `"Past Qs"` → `"Practice"`, Blackbook tier → `"Curated"`, `"2026 Trap:"` → `"Study note (unverified):"`, NT Urdu banner tagged `Unverified — check official notice`, all question cards show `PRACTICE · <format> · <difficulty>`.
- [CbtPyqMockModal.tsx](file:///c:/Users/singh/exam/src/components/engines/CbtPyqMockModal.tsx): `"past exam questions"` → `"practice questions"`.
- [FullSyllabusLedger.tsx](file:///c:/Users/singh/exam/src/components/subjects/FullSyllabusLedger.tsx): `"OFFICIAL EXAM BLUEPRINT"` → `"STUDY BLUEPRINT (UNVERIFIED)"`, typing note → `Typing: ${wpm} WPM (accuracy rule unverified)`.
- [scores.tsx](file:///c:/Users/singh/exam/src/app/(tabs)/scores.tsx): removed `95%`/`90%` pass/fail color/badge and unused `computeTypingScore` import (shows raw WPM, accuracy %, and source site only); tagged SSC Tier-2 CKT/DEST and JKSSB 2026 DV Floor banners `(Unverified — check official notice)`.
- [TypingLabModal.tsx](file:///c:/Users/singh/exam/src/components/engines/TypingLabModal.tsx): fixed Midnight Dark contrast on active `t.ink` pills and `Save Typing Score` button (`color: t.paper`).
- [atlasSeedV4.ts](file:///c:/Users/singh/exam/src/seeds/v4/atlasSeedV4.ts): `at_jk_gi_hist` → `Key GI Tags (count unverified)` / `Study note`; `at_nt_revenue` clarified `1 Karam = 5.5 ft (Jammu) / 5 ft (Kashmir)`.
- [v2AcademicSeeds.ts](file:///c:/Users/singh/exam/src/seeds/v2AcademicSeeds.ts): `GK & J&K` cheat sheet → `Key GI Tags (count unverified):`.
- [canonicalGraphV4.ts](file:///c:/Users/singh/exam/src/seeds/v4/canonicalGraphV4.ts): `t_comp_office` → `Unverified (MS Office combined)`; all 12 occurrences of `'6 Qs · 3/3 papers'` / `'4 Qs · 3/3 papers'` → `'Unverified'`.
- [typingPassagesV4.ts](file:///c:/Users/singh/exam/src/seeds/v4/typingPassagesV4.ts): neutralized `tp_v4_7` into clearly fictional sample formatting text (`DEMO/2026/001`, `0000-0000000`, `sample@example.invalid`).
- [passagesAndSets.ts](file:///c:/Users/singh/exam/src/seeds/v4/pyqBankV4/passagesAndSets.ts), [multiStatementPack.ts](file:///c:/Users/singh/exam/src/seeds/v4/pyqBankV4/multiStatementPack.ts), [quantReasPack.ts](file:///c:/Users/singh/exam/src/seeds/v4/pyqBankV4/quantReasPack.ts): replaced synthetic `pyq_exam` tags (`Kuon 2026 Set`, `JKSSB JA Trend`, `JKSSB Multi-Stmt`, `JKSSB NT Spec`, `JKSSB NT/SI`, `JKP SI / SSC`) with `'Practice'`.
- [repository.ts](file:///c:/Users/singh/exam/src/db/repository.ts) & [useExamStore.ts](file:///c:/Users/singh/exam/src/stores/useExamStore.ts): added one-time idempotent `applyPhase2HonestySync()` guarded by internal pref `phase2_honesty_sync_v1` (preserves user progress & `is_customized = 1` rows).

### Checks & Live Verification
- `npx.cmd vitest run` → exit 0: **11 passed (11), 65 passed (65)** in `1.40s`.
- `npm.cmd run verify:hygiene` → exit 0: `Hygiene guard passed (0 violations, safe-name fixtures clean).`
- `npx.cmd tsc --noEmit` → exit 0 (0 errors).
- Live screenshots inspected on **`kuon_phone`** (`com.personal.kuon.debug`, Midnight Dark):
  - **Today:** `Quick Grind` label clean, 4/4 completed blocks preserved.
  - **Quick Grind:** `Speed Maths & Fast Reasoning · 120s left`, Speed/Reas decks only (`Mixed Maths`, `Tables 12–40`, `Squares 1–40`, `Cubes 1–31`, ...).
  - **Subjects > Practice:** Tab reads `Practice`, cards show `PRACTICE · SINGLE · MEDIUM` / `PRACTICE · SINGLE · EASY`.
  - **Subjects > Full Syllabus:** Header reads `STUDY BLUEPRINT (UNVERIFIED) · JKSSB JUNIOR ASSISTANT`, `Typing: 35 WPM (accuracy rule unverified)`.
  - **Scores:** Raw `11` WPM / `31.3% accuracy` (no pass/fail rule), `2026 DV Floor (Unverified — check official notice)`, `Log Typing Score`.
  - **Typing Score Log:** Pre-upgrade typing row (`11 WPM · 31.3%`) survived migration v5 untouched; contrast fix applied (`t.paper` on `t.ink` active fills).

### Pre-existing polish note observed in screenshots (not changed in Phase 2)
- In **Midnight Dark**, `#FFFFFF` text on `t.ink` (`#B7C3FF`) pills/buttons in `subjects.tsx` (`Progress`, `All Types`), `scores.tsx` (`OMR Sheet`), `MicroDrillsModal.tsx` (`Tables 12–40`), and `plan.tsx` (`2 mos`) has low contrast. Recommend fixing those to `t.paper` in a small UI polish pass.
- Gallery picker screenshot attachment + full-screen preview on `Typing Score Log` was not interactively tested end-to-end (requires selecting a photo on device).
- Light and AMOLED Black themes were not re-captured in this pass.

### Locked Phase 3 Direction (ready to start on your approval)
- **Fixed Core Prep Sprint** (`6 wks / 2 mos / 3 mos / 4 mos` — NO 311-day syllabus stretch)
- **Repeatable Weekly Mocks & Revision Loop** after Core Prep finishes (Mon–Fri weak-area practice + Mistake review + Quick Grind + Typing log; Sat blind retest; Sun full mock + error autopsy)
- **Optional Exam Date** strictly as a countdown / optional 10-day Taper switch
- **Shared Subject/Topic Mastery** across overlapping exams (finishing a topic once counts everywhere; switching exams highlights extra/delta topics)
