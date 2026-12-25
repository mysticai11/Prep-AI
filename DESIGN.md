---
format: design-md
version: 3.0
target: mobile-ui
platforms: ["android", "ios", "react-native"]
---

# Kuon Core — Calm Editorial Minimalism (`DESIGN.md`)

## 0. Brand Identity (`KUON`)
- **App Name:** `Kuon` (Android package `com.personal.kuon`, Expo slug/scheme `kuon`).
- **Wordmark:** `KUON` set in static `AnekLatinCondensed_700Bold` (`wdth=75, wght=700`, tight tracking).
- **App Icon:** Concept A (*K-Block Slash*) on Midnight Swiss `#0B0F2A` with Pure White `#FFFFFF` stem/leg and Rose `#B4265A` upper slash blade (+ Android 13+ monochrome cut).

## 1. Visual Identity & Layout Principles
- **Aesthetic:** Calm Editorial Minimalism. Flat solid tonal planes, generous breathing room (`20dp` outer horizontal padding, `16–18dp` vertical row padding), `1.5dp` primary structural rules (`t.rule`), `1dp` internal row hairlines (`t.line`), and crisp `Anek Latin` typography.
- **3 Focused Tabs:** `Today` · `Syllabus` · `Drills` (Study Timer opens full-screen from `Today` or any checklist/syllabus item — works standalone or task-linked).
- **Full-Width Rows (No Left Day Rail, No Giant Solid Slabs):** Every study task sits directly on calm `t.paper` with a **`4dp` left accent strip** (`t.rose` for next/active task, `t.donebg` for completed, `t.line` for queued).
- **Strictly Forbidden:** Drop shadows, elevated cards, gradients, glassmorphism, neon glow, floating toolbars, decorative bloat, and title truncation (`numberOfLines` must NOT truncate study block or topic titles).

## 2. Three Exact Themes & Mandatory WCAG Contrast Tokens
| Token | Light | Midnight Dark | AMOLED Pure Black | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `paper` | `#FFFFFF` | `#0B0F2A` | `#000000` | Primary screen canvas & sheet background |
| `text` | `#0D1030` | `#F7F8FF` | `#FFFFFF` | Primary typography & high-emphasis controls |
| `soft` | `#464C73` | `#B8BEE6` | `#B2B8DE` | Secondary labels, metadata, inactive tabs |
| `ink` | `#2436B8` | `#B6C7FF` | `#8FA8FF` | Active tab, primary links, selected pills |
| `rose` | `#B4265A` | `#FF94B7` | `#FF78A8` | Active accent, timer CTA, urgent flags |
| `rule` | `#0D1030` | `#495294` | `#3B4275` | Primary `1.5dp` structural dividers & pill borders |
| `line` | `#D8DBF0` | `#283063` | `#1F2445` | Subtle internal row hairlines |
| `wash` | `#F1F2FB` | `#171D48` | `#0E122B` | Subtle strip tint & secondary panels |
| `donebg` | `#2B3FCB` | `#2A3796` | `#2434A8` | Completed indicator / button fill |
| `onInk` | `#FFFFFF` | `#0B0F2A` | `#000000` | **Mandatory** text/icon color on `t.ink` fills |
| `onRose` | `#FFFFFF` | `#0B0F2A` | `#000000` | **Mandatory** text/icon color on `t.rose` fills |
| `onDone` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | **Mandatory** text/icon color on `t.donebg` fills |
| `onText` | `#FFFFFF` | `#0B0F2A` | `#000000` | **Mandatory** text/icon color on `t.text` fills |

- **Zen Dim Mode (`FocusEngineModal`):** Uses full `AMOLED_SWISS` tokens (never mixes Light-mode dark colors onto `#000000`).
- **Minimum Contrast:** Every foreground/background pair verified ≥ `4.5:1` WCAG AA by `src/__tests__/wcagContrast.test.ts`.

## 3. Typography (`Anek Latin`)
- Bundled locally via `@expo-google-fonts/anek-latin` (`400`, `500`, `600`, `700`).
- Headings, block titles, topic titles: `AnekLatin_600SemiBold` / `AnekLatin_700Bold`, tight tracking, generous line-height (`1.25–1.35` on wrapped titles).
- Numerals: Timers, counters, drill prompts, and dates use `fontVariant: ['tabular-nums']`.

## 4. Motion, Haptics & Optional FX
- Subtle tactile `expo-haptics` remain ON by default.
- Optional **Sakuga 2D Cel-Ink VFX** (`@shopify/react-native-skia`) and offline `.wav` **SFX** live in Settings and are **OFF by default** for calm daily clarity. Always honor `Reduced Motion` and `Zen` dim mode overrides.
