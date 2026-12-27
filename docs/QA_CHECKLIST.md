# Kuon Physical-Device QA Checklist (v14)

Use this checklist on Android hardware (the Windows `kuon_phone` emulator currently crashes under SwiftShader/D3D11 `StateManager11.cpp:1197`).

## 1. Fresh Start & Locked Profile
- [ ] Cold start shows Midnight `#0B0F2A` splash with no grey flash or fallback font swap.
- [ ] 4-Step Setup Wizard: pick 2–3 exams, test `+30d/+60d/+90d`, `Pick Date`, `TBA`, and `SWAP ORDER`.
- [ ] Step 2 shows Maths Hero 83-class toggle + editable batch days + conditional JA Typing / JKP SI PST-PET toggles.
- [ ] Step 4 shows editable Start Date (`Today / Tomorrow / Next Mon / Pick Date`), live Zero-Drop trust box (`All X of Y topics fit` or `N topics won't fit` + 1-tap fix), and `Lock Profile & Start`.
- [ ] After locking, Switcher hides unselected exams and Nursing; `Settings → Edit My Exam Profile` restores saved choices and keeps all `DONE` logs.

## 2. Timer Numerals (`MM:SS` and `HH:MM:SS`)
- [ ] Start a `25m` block — verify `FILL`, `DIAL`, and `FOCUS` (Zen) all fit cleanly.
- [ ] Start a `65m+` block (`01:05:00`) — verify zero left/right clipping in `FILL`, `DIAL`, `FOCUS` (Zen), and non-draining `PinnedClock`.
- [ ] In `FOCUS` (Zen), verify the draining bar sits cleanly below the clock (not across the top edge).

## 3. Today, Partial Split & Disruptions
- [ ] Verify `Today` `QUEUE` caps at 3 rows with `Show X more` / `Show less`.
- [ ] Tap `⋯` on `NEXT` (or any queued row) → test `Finished part` on:
  - Multi-concept topic (e.g., Syllogism): tick 2 concepts → `Tomorrow` → confirm Syllabus stays In Progress (`2/4`) and tomorrow has `Continue: ... (2 left)`.
  - Custom task with no subtopics: enter `"page 22"`, `50%`, `Tomorrow` → confirm minutes and note split cleanly.
- [ ] Test `Make Next` (survives app restart), `Tomorrow`, `Pick day`, and `Settings → Take rest day (+1 day)` (+ `Undo`).

## 4. Log Studied & Daily Notes (Offline Typo-Tolerant Sync)
- [ ] `Today → Log studied`: search a syllabus topic to mark done, then add an unlisted **Extra** topic and verify it appears under `Extra studied` in Syllabus without changing official totals.
- [ ] `Today → Notes`: paste `"did 2 hrs sylogism watched mh14 1h strugld with mail merge read new banking act 2026 20 min"`.
  - Confirm `sylogism` matches Syllogism, `mh14` matches Class 14, contradictions surface, extra topic defaults unchecked.
  - Tap `Apply selected`, then tap `Undo` on toast and confirm full rollback.
- [ ] Re-open `Notes` and step `<` / `>` across days to verify SQLite history persists after app restart.

## 5. Weekly Plan Mode & Truth Review
- [ ] `Plan` opens on `This week` (hides long `W1–Wn` strip behind `All weeks`).
- [ ] Verify `WeeklyReviewCard` shows real completion %, actual vs planned mins, real streak (or `—`), and note/diagnostic weak topics.
- [ ] Verify `MY PLANS → Edit start & finish dates` updates both start and finish dates.
- [ ] Verify carryover card appears when previous week has pending blocks (`Carry forward` + `Undo`, `Dismiss`).

## 6. Data Safety, Backup v14 Parity & Reminders
- [ ] Export backup containing a daily note, custom plan start date, `Make Next` order, and PST/PET ticks → `Erase everything` → `Restore from file` → confirm every field restores identically.
- [ ] `Settings → Reset progress` succeeds without crashing and leaves secondary workspaces + shared drills intact.
- [ ] `Settings → Daily reminders`: toggle ON (accept permission → 8:30 AM & 9:00 PM scheduled) and OFF.
- [ ] Light, Midnight, and AMOLED themes: check contrast and `1.3×` Android font scaling across `CBT`, `OMR`, `FSRS`, `Today`, `Plan`, `Syllabus`, and `Drills`.
