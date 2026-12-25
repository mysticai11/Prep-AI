# Kuon Engineering & Design Guardrails

- Always read `DESIGN.md` before changing any UI component or screen.
- **Flat Swiss-Editorial Timetable:** Use solid tonal planes (`#FFFFFF` Light / `#0B0F2A` Midnight Dark / `#000000` AMOLED Black), `1.5dp` structural rules, `Anek Latin` typography, Cobalt `#2B3FCB` done fill, and Rose `#B4265A` next active block. Zero cards, drop shadows, gradients, glassmorphism, or neon glow.
- **Zero Title Truncation:** Study block titles must wrap cleanly and never clip with ellipses (`numberOfLines` must NOT truncate study block titles).
- **Sakuga 2D Cel-Ink VFX:** Render all 2D cel-ink effects on a single `pointerEvents="none"` `@shopify/react-native-skia` overlay driven by Reanimated shared values, paired with `expo-haptics` and optional offline `.wav` SFX (OFF by default). Always honor `Reduced Motion` and `Zen` dim mode overrides.
- **Strict Zero Fake Defaults:** Never compute or display synthetic user history (`mock_attempts`, `typing_sessions`, `fsrs_cards` mistakes, `telemetry_sessions`); show `—` until real user attempts exist, while seeding Today, Subjects, Cheat Sheets, and Micro-Drills richly from `src/seeds/`.
- **Official Exam-Rule Precision & Idempotent Migrations:** Keep exams with distinct negative-marking schemes (`−¼` vs `−⅓`) or non-uniform section weights in separate workspaces, and evolve `expo-sqlite` strictly through versioned idempotent migrations that preserve existing user logs.
- **Zustand v5 Selector Rule:** Never return inline fallback literals (`?? {}`, `?? []`) or newly allocated arrays/objects inside `use*Store((s) => ...)` selectors — always reference a module-level constant.
- **Pure Core Engines:** Pure TypeScript engines in `src/core/` must remain free of React Native / Expo imports so `npm test` runs deterministically in Vitest.
- **Local StudyDate:** Use local `StudyDate` (`YYYY-MM-DD`, `04:00 AM` local rollover) via `src/core/time/studyDate.ts` — never `new Date().toISOString().slice(0, 10)`.
- **Git & Secret Hygiene:** Never commit APKs, keystores, local SQLite databases, or `kuon-backup-*.json` files.
