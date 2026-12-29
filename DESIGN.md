# Kuon Design System — Calm Paper / Editorial

**Direction:** Quiet, tactile, unhurried. Printed study paper and fine-tip ink.
At rest, every screen is still, soft-bordered, and legible without visual noise. Richness is saved for two earned moments: the **5-petal Rose Hanko stamp** + **Sakura petals** when a day completes (Her Mode) and the brief **Ink Slash** on row completion (His Mode).

## 1. Visual Principles
- **Quiet chrome, paper surfaces.** `#FFFFFF` cards sit cleanly over tinted paper (`#FAFAF8` Cobalt Paper for Him, `#FFF9FA` Sakura Paper for Her) separated by `1px` hairlines (`borderHairline`). Zero drop shadows, elevation, blur, gradients, halftone strips, neon, glows, or emoji UI labels.
- **Two accents + semantic green.** Cobalt (`#2B3FCB` / `#8FA3FD` dark) for His Mode. Rose (`#B4265A` / `#F86BA2` dark) for Her Mode and destructive cues. Green (`#1F7A4C` / `#4ADE80` dark) for checked rows and completed days.
- **Typography.** `Anek Latin` across the entire app (with `IBMPlexMono_400Regular` reserved strictly for raw JSON paste/backup textareas). Sentence-case editorial headings, body `15–16px` / `22px` line-height, and `tabular-nums` for dates, durations, and counters.
- **Spacing & radii.** Strict `4px` grid: `20px` outer horizontal margin, `16px` section gaps, `14px` row padding, `>= 44px` touch targets. `borderRadius`: `12` for cards, `20` for bottom sheets, `8` for controls, `999` for pills.

## 2. Theme Tokens (`src/theme/tokens.ts`)
| Token | Cobalt Paper (`LIGHT`) | Sakura Paper (`SAKURA`) | `MIDNIGHT` | `AMOLED` |
| :--- | :--- | :--- | :--- | :--- |
| `bgPaper` (`bg`) | `#FAFAF8` | `#FFF9FA` | `#111420` | `#000000` |
| `bgSurface` (`plane`) | `#FFFFFF` | `#FFFFFF` | `#181C2C` | `#0C0D12` |
| `bgSubtle` (`wash`) | `#F2F1EC` | `#FBEFF3` | `#20263B` | `#151720` |
| `borderHairline` (`hairline`) | `#E6E4DF` | `#F0DFE5` | `#2B324C` | `#262936` |
| `inkPrimary` (`fg`) | `#16171A` | `#1E171A` | `#F3F4F8` | `#F5F6FA` |
| `inkSecondary` (`inkMuted`) | `#5B5E66` | `#6B5860` | `#A9AEC4` | `#A7ABC4` |
| `accent` (`actionText` / `nowText`) | `#2B3FCB` | `#B4265A` | `#8FA3FD` | `#8FA3FD` |
| `accentSoft` | `#EEF0FC` | `#FCE8F0` | `#1D2547` | `#161C38` |
| `success` | `#1F7A4C` | `#1F7A4C` | `#4ADE80` | `#4ADE80` |
| `successSoft` | `#EBF7F0` | `#EBF7F0` | `#132A1E` | `#0E2419` |

Contrast guarantee (`src/__tests__/wcagContrast.test.ts`): `>= 4.5:1` for all text pairs, `>= 3.0:1` for control outlines and rails.

## 3. Four Tabs (Strictly Manual, Zero Phantom Auto-Cards)
1. **Today** — Greeting (full non-truncating display name), `M T W T F S S` consistency dots (lit on any class log or completed card), and one unified paper checklist (`Maths Hero` + `Reasoning` + self-study cards for Him; countdown pill + planned chapters/tasks for Her). Zero utility clutter.
2. **Plan** — Unified 7-day `Mon–Sun` week strip backed strictly by `weekly_day_cards`, `Import Week` (keyboard-safe), reorder, `Copy Day`, `Clear Day`, `+ Add to Day`, and Her `Class Tests` checklist strip.
3. **Syllabus** — Single-page continuous `SectionList` (zero accordions/collapsed boxes). Checkbox toggles learned immediately; tapping title opens `TopicDetailSheet`. His counts match all `100` curated topics (`Computers 9 · English 14 · GA & J&K UT 31 · Reasoning 19 · Quant & Maths 27`). Her Sem 3 renders the `38` clean chapters (`sem3CleanChapters.ts`) with `75M Univ` / `Sem 3 Internal` pills.
4. **Notes** — Clean paper note list + `+ New Note` editor, plus Her quiet `herNotesFromYou` envelope card.
