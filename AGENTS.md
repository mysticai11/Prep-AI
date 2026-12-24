# ExamOS Engineering & Design Guardrails

- Always read `DESIGN.md` before changing any UI component or screen.
- Plain everyday English only in UI copy (`Today · Plan · Subjects · Scores`). Use quiet `12px` uppercase tracked labels (`letterSpacing: 0.8`, `#71717A`) strictly for section headers; zero `01/02` tab numbers and zero emojis as icons.
- Anti-box-in-box rule: use borderless lists with `StyleSheet.hairlineWidth` dividers on matte canvas (`#090B0C` dark / `#F7F8F7` light); reserve elevated surfaces strictly for one focal hero instrument per screen and bottom sheets.
- Zero fake defaults: never compute headline scores or charts from unsaved default input values; show `—` and a clean empty callout until real data is saved.
- Use `lucide-react-native` (`1.5px` stroke) for all icons and `fontVariant: ['tabular-nums']` (`IBM Plex Mono`) strictly on clocks, durations, scores, and chart axes.
- Zustand v5 selector rule: never return inline fallback literals (`?? {}`, `?? []`) or newly allocated arrays/objects inside `use*Store((s) => ...)` selectors — always reference a module-level constant.
- Pure TypeScript engines in `src/core/` must remain free of React Native imports so `npm test` runs deterministically in Vitest.
- Use local `StudyDate` (`YYYY-MM-DD`, `04:00 AM` local rollover) via `src/core/time/studyDate.ts`—never `new Date().toISOString().slice(0, 10)`.
- Never commit APKs, keystores, local SQLite databases, or `examos-backup-*.json` files.
