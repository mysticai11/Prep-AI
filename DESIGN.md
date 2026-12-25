---
format: design-md
version: 2.0
target: mobile-ui
platforms: ["android", "ios", "react-native"]
---

# Kuon v4 — Flat Swiss-Editorial & Sakuga VFX Design System (`DESIGN.md`)

## 0. Brand Identity (`KUON`)
- **App Name:** `Kuon` (Android package `com.personal.kuon`, Expo slug/scheme `kuon`).
- **Wordmark:** `KUON` set in static `AnekLatinCondensed_700Bold` (`wdth=75, wght=700`, tight tracking).
- **App Icon:** Concept A (*K-Block Slash*) on Midnight Swiss `#0B0F2A` with Pure White `#FFFFFF` stem/leg and Rose `#B4265A` upper slash blade (+ Android 13+ monochrome cut).

## 1. Visual Identity
- **Aesthetic:** Flat Swiss-Editorial Timetable. Solid tonal planes, `1.5dp` structural rules, crisp `Anek Latin` typography, and zero decorative noise.
- **Strictly Forbidden:** Drop shadows, elevated cards, rounded card grids, CSS/Linear gradients, glassmorphism/blur cards, neon glow effects, and floating debug toolbars.
- **Zero Truncation:** Study block titles wrap cleanly (`numberOfLines` is forbidden on study block titles).

## 2. Three Exact Themes
| Token | Light | Midnight Dark | AMOLED Pure Black | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `paper` | `#FFFFFF` | `#0B0F2A` | `#000000` | Primary screen canvas & sheet background |
| `text` | `#10143A` | `#F2F3FF` | `#F5F6FF` | Primary typography & high-emphasis controls |
| `soft` | `#545A80` | `#A3A9D4` | `#969CC4` | Secondary labels, metadata, inactive tabs |
| `ink` | `#2B3FCB` | `#AFC0FF` | `#7F9AFF` | Active tab, primary links, focus highlights |
| `rose` | `#B4265A` | `#FF8FB3` | `#FF6B9D` | Active/next accent, cutoff lines, urgent flags |
| `rule` | `#10143A` | `#39417A` | `#2E3460` | Primary `1.5dp` structural dividers & pill borders |
| `line` | `#E1E3F2` | `#242B59` | `#1A1E38` | Subtle internal row hairlines |
| `wash` | `#F1F2FB` | `#171D48` | `#0D1024` | Recovery band, vocab strip tint, subtle highlights |
| `donebg` | `#2B3FCB` | `#2A3796` | `#2434A8` | Completed study block fill (`#FFFFFF` text) |

**Fixed Semantic Tokens (All 3 Themes):**
- Next Active Block: `#B4265A` fill with `#FFFFFF` text (`minHeight: 184dp`, embeds `48dp` `Start focus` pill).
- Inline `Start focus` Pill: `#FFFFFF` background, `#9E1E50` bold text, `48dp` height, `24dp` radius.
- Modal / Bottom Sheet Scrim: `rgba(5, 7, 24, 0.55)`.

## 3. Typography (`Anek Latin`)
- Bundled locally via `@expo-google-fonts/anek-latin` (400, 500, 600, 700).
- Headings, block titles, day numbers: `AnekLatin_600SemiBold` / `AnekLatin_700Bold`, tight tracking (`-0.6`), line-height `1.05–1.12`.
- Numerals: `32sp` progress counter, timers, WPM, OMR counts with `fontVariant: ['tabular-nums']`.

## 4. Sakuga 2D Cel-Ink VFX
- Single `pointerEvents="none"` `@shopify/react-native-skia` `<Canvas>` overlay driven by Reanimated shared values:
  - Block complete: Cobalt flash, diagonal cel-ink slash, 10 radial ink sparks + diamond glints.
  - Start Focus / OMR / Typing: Rose flash, radial *shūchūsen* speedlines, `±3dp` recoil shake.
  - Tab switch: `160ms` directional horizontal smear-wipe.
  - Final 5m Focus: subtle ambient peripheral speedlines (disabled in `Zen` dim mode).
  - All daily blocks done: `DAY X CLEARED` editorial stamp slam.
