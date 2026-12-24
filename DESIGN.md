---
format: design-md
version: 1.0
target: mobile-ui
platforms: ["android", "ios", "react-native"]
---

# ExamOS — Design System Specification (`DESIGN.md`)

## 1. Product Direction (`unslop` 5-Line Anchor)
- **Product:** A daily offline exam coach that schedules modular 3-tier syllabus study, paces 80-minute OMR sessions, and turns mock mistakes into spaced blind retests.
- **Character:** Quiet, exact, encouraging without hype.
- **World:** Crisp printed examination paper, clean slate ink, and an uncluttered morning study desk (zero warm beige/terracotta, zero sci-fi terminal codes).
- **Moments:**
  1. **Today — Studio Ink Focus Stage (`#0C2320 → #13342F`)** with a live SVG radial goal ring, next study block, and high-contrast `Start Studying` button.
  2. **Scores — Studio Ink Selection Score Card + Smooth Curved Score Progress Chart** (rising `/100` score against the `53.35` passing line) + **Physical Stacked Flashcard Deck** for mistake practice.
- **Signature:** **OMR Bubble Checkmarks** — task and blind-retest circles use a subtle double-ring OMR bubble that fills solidly (`●`) with a slight spring overshoot (`{ duration: 320, dampingRatio: 0.74 }`) and a crisp haptic tap.

---

## 2. Color Tokens (Cool Neutral Paper + Single Chrome Accent)

### Light Mode (Default — Printed Paper & Morning Desk)
| Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `canvas` | `#F7F9FA` | Screen background |
| `surface` | `#FFFFFF` | Primary cards, bottom sheets, active controls |
| `subtle` | `#EEF2F5` | Recessed pills, period selectors, secondary buttons |
| `hairline` | `#E4E9ED` | `1px` dividers and card borders (`rgba(17,24,28,0.08)`) |
| `textPrimary` | `#11181C` | Headlines, task titles, primary metrics (`16.4:1` AAA) |
| `textSecondary` | `#4C5862` | Subtitles, supporting labels (`7.1:1` AAA) |
| `textMuted` | `#7A8793` | Secondary durations, inactive tab icons |
| `accent` | `#0F766E` | Deep Spruce-Teal: active tabs, primary light CTA (`5.4:1` with white), lead chart line |
| `accentSoft` | `#E6F4F1` | Soft selection tint |
| `success` | `#15803D` | Target met / blind-solve cleared |
| `warning` | `#B45309` | Missed work recovery / pacing alert |
| `danger` | `#BE123C` | `>12` wrong-answer cap / `<35 WPM` disqualification gate |

### Dark Mode (Night Study)
| Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `canvas` | `#0E1113` | Screen background |
| `surface` | `#161A1E` | Elevated cards and sheets |
| `subtle` | `#1E242A` | Recessed controls and secondary pills |
| `hairline` | `#262D34` | `1px` dividers (`rgba(255,255,255,0.08)`) |
| `textPrimary` | `#ECEFF2` | Primary text |
| `textSecondary` | `#9BA6B0` | Supporting text |
| `textMuted` | `#697580` | Muted captions |
| `accent` | `#2DD4BF` | Crisp Spruce-Mint: active indicators and lead chart curve |
| `accentSoft` | `#112A28` | Active selection wash |
| `primaryButtonBg` | `#ECEFF2` | Off-white primary CTA background (`#0E1113` ink) — never glowing neon buttons |
| `danger` | `#FB7185` | Threshold alerts |

### Chart Series Palette (Restricted Exclusively to Charts & 4-Subject Progress Bar)
- `Computers`: `#0F766E` (Light) / `#2DD4BF` (Dark)
- `Maths & Reasoning`: `#2563EB` (Light) / `#60A5FA` (Dark)
- `English`: `#6366F1` (Light) / `#818CF8` (Dark)
- `GK & J&K`: `#D97706` (Light) / `#FBBF24` (Dark)

---

## 3. Typography & Copy Rules
- **Interface Family:** `@expo-google-fonts/plus-jakarta-sans` (`400 Regular`, `500 Medium`, `600 SemiBold` **only** — no `700/800/900` weights).
- **Figures & Timers Family:** `@expo-google-fonts/ibm-plex-mono` (`400`, `500` with `fontVariant: ['tabular-nums']`) used **exclusively** on stopwatches, durations, scores, and chart axes.
- **Scale (max 3 sizes per view):**
  - Page Title: `26px` / weight `600` / line-height `32px` / tracking `-0.02em`
  - Section Heading: `16px` / weight `600` / line-height `22px`
  - Row Title: `15px` / weight `500` / line-height `21px`
  - Supporting Body: `13px` / weight `400` / line-height `19px`
  - Caption / Axis: `12px` / weight `400` / line-height `16px`
  - Focus Clock: `48px` / weight `500` / `tabular-nums`
- **Plain Copy Mandate (100% Layman-Friendly):**
  - Sentence case everywhere. Zero ALL-CAPS tracked eyebrows, zero `01/02` section numbers, zero `//` slashes, zero `A · B · C` middle-dot strings, zero exclamation marks.
  - Replace all technical/coaching jargon with everyday words:
    - Bottom tabs: **`Today` · `Plan` · `Subjects` · `Scores`** (never `Syllabus` or `Progress`)
    - `Day 1 · 61 days left` (never `Setup Day 1 of 62`)
    - `Quick memory check · 2 min` (never `Due for recall`)
    - `80-min Exam Timer` / `Skip slow question (90s)` (never `OMR pacer` / `90s sum timer`)
    - `How much time do you have?` → `6 wks · 2 mos · 3 mos · 4 mos` (never `45d/60d/90d/120d`)
    - `Core Basics · Exam Speed · Advanced · Skipped` (never `T1 / T2 / T3`)
    - `Passing line: 53.35` (never `OM floor`)
    - `Mistake Practice · Solve twice without looking to clear` (never `Saturday blind retest`)
    - `Save backup file` (never `Export 1-tap JSON backup`)

---

## 4. Spacing, Radii, Elevation & Icons
- **4px Grid:** Page horizontal margin `24px`, Section gap `28px` (`24px` above section heading, `10px` below it), Card internal padding `20px`, List row vertical padding `14px` (min height `56px`), Minimum touch target `48dp` Android / `44pt` iOS.
- **Nested Radii:** Buttons/Controls `10px`, Cards `16px`, Bottom Sheets `24px`, OMR Bubbles `9999px`.
- **Elevation & Depth:**
  - **Studio Ink Hero Stage:** Deep Nocturnal Spruce-Ink (`#0C2320 → #13342F`) with `1px` top highlight rim (`rgba(255,255,255,0.14)`) and soft layered drop shadow (`0 18px 38px -10px rgba(12,35,32,0.28)`).
  - **Standard Cards:** `#FFFFFF` on `#F2F5F7` canvas with `1px` hairline border and soft elevation (`0 4px 16px -4px rgba(15,23,42,0.06)` in Light; `#13191D` surface step in Dark).
  - **Stacked Flashcard Deck:** Two layered offset surface cards (`mx-4`, `mx-2`) underneath the active mistake card for physical tactile depth.
- **Icons:** `lucide-react-native` exclusively (`18px` inline, `22px` bottom navigation, uniform `1.5px` stroke, colored by text role, fixed `24px` icon column). Zero emojis or Unicode symbols.

---

## 5. Motion, Haptics & Required Edge States
- **Motion (`react-native-reanimated` + `useReducedMotion()`):**
  - Bottom tab switches: `animation: 'none'` (peers never slide).
  - Press feedback: `120ms` opacity `0.85` + subtle `scale(0.985)`.
  - Sheets: native `formSheet` or `{ duration: 300, dampingRatio: 0.8 }`.
  - Key actions (OMR bubble check-off, blind-solve pass, daily goal reached): slight overshoot `{ duration: 320, dampingRatio: 0.74 }` + `expo-haptics` (`Selection` / `Success`).
- **Required Edge States (20-Point UX Audit):**
  - **First-Use:** Guided 1-tap Diagnostic PYQ (`19 Apr 2026`) + Typing Baseline prompt on Setup Days 1–3.
  - **Empty State:** Calm *"All caught up for today"* with next day's preview.
  - **Invalid Backup / Error:** Exact reason + recovery action (*"Backup file is missing required mock fields. Your current study data was not changed. Choose a valid ExamOS `.json` file."*).
  - **Undo:** Non-blocking undo bar after task check-off or backlog reschedule.
