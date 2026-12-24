# ExamOS Engineering & Design Guardrails

- Always read `DESIGN.md` before changing any UI component or screen.
- Plain everyday English only in UI copy (`Today · Plan · Subjects · Scores`). Zero ALL-CAPS tracked eyebrows, zero `01/02` tab numbers, zero emojis as icons.
- Use `lucide-react-native` (`1.5px` stroke) for all icons and `fontVariant: ['tabular-nums']` (`IBM Plex Mono`) strictly on clocks, durations, scores, and chart axes.
- Pure TypeScript engines in `src/core/` must remain free of React Native imports so `npm test` runs deterministically in Vitest.
- Use local `StudyDate` (`YYYY-MM-DD`, `04:00 AM` local rollover) via `src/core/time/studyDate.ts`—never `new Date().toISOString().slice(0, 10)`.
- Never commit APKs, keystores, local SQLite databases, or `examos-backup-*.json` files.
