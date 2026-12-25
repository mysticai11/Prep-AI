# Kuon Engineering & Design Guardrails

- Always read `DESIGN.md` before changing any UI component or screen.
- **Calm Editorial Minimalism (3 Tabs):** Keep the primary shell focused on `Today`, `Syllabus`, and `Drills`. Use solid tonal planes (`#FFFFFF` Light / `#0B0F2A` Midnight Dark / `#000000` AMOLED Black), `1.5dp` structural rules, `20dp` outer horizontal padding, `4dp` left accent rails, and `Anek Latin` typography. Zero drop shadows, gradients, glassmorphism, or neon glow.
- **Mandatory Semantic Contrast Tokens:** Never hardcode `'#FFFFFF'` on dynamic `t.ink`, `t.rose`, `t.donebg`, or `t.text` fills — always use `t.onInk`, `t.onRose`, `t.onDone`, and `t.onText`. Zen Dim mode must use full `AMOLED_SWISS` tokens.
- **Zero Title Truncation:** Study block and topic titles must wrap cleanly and never clip with ellipses (`numberOfLines` must NOT truncate study block or topic titles).
- **Optional VFX & SFX:** Subtle `expo-haptics` stay crisp; optional Skia 2D cel-ink VFX (`sakuga_enabled`) and offline `.wav` SFX (`sfx_enabled`) live in Settings and are **OFF by default**. Always honor `Reduced Motion` and `Zen` dim mode overrides.
- **Strict Zero Fake Defaults & User Data Safety:** Never compute or display synthetic user history (`drill_sessions`, `typing_sessions`, `telemetry_sessions`, `mock_attempts`, `fsrs_cards`); show `—` until real user attempts exist. Evolve `expo-sqlite` strictly through additive idempotent migrations that preserve existing user logs.
- **Zustand v5 Selector Rule:** Never return inline fallback literals (`?? {}`, `?? []`) or newly allocated arrays/objects inside `use*Store((s) => ...)` selectors — always reference a module-level constant.
- **Pure Core Engines:** Pure TypeScript engines in `src/core/` (including `syllabusImport/`, `drills.ts`, `backup/`, `time/`) must remain free of React Native / Expo imports so `npm test` runs deterministically in Vitest.
- **Local StudyDate:** Use local `StudyDate` (`YYYY-MM-DD`, `04:00 AM` local rollover) via `src/core/time/studyDate.ts` (`getLogicalStudyDate`) — never `new Date().toISOString().slice(0, 10)`.
- **Git & Secret Hygiene:** Never commit APKs, keystores, local SQLite databases, or `kuon-backup-*.json` files.
