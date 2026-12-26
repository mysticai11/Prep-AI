# Kuon Design System — Flagship Swiss Timetable + 2D Cel-Ink (v6.0)

**The One Idea:** *Time is the hero, ink is the reward.*
At rest, Kuon is still, flat, typographic, and quiet. Condensed numerals carry the hierarchy along one shared `64dp` left time column. When you finish something, 2D Japanese cel-ink hits hard and briefly on twos (`~83ms`), then gets out of the way.

## 1. Visual Identity & Rules
- **Flat solid planes and crisp rules.** Zero drop shadows, elevation, blur, glassmorphism, gradients, FABs, glow, mascots, emoji, or decorative illustrations.
- **Two accents only:** Cobalt (`#2B3FCB` fill / `#8FA3FD` dark text) for action, selected, and done. Rose (`#B4265A` fill / `#F86BA2` dark text) for now, overdue, wrong, and destructive. Text on solid fills is always `#FFFFFF`.
- **Single typeface:** `Anek Latin` (400/500/600/700/800) + static `AnekLatinCondensed_700Bold.ttf` for display numerals, time column, and uppercase screen titles. Monospace (`IBMPlexMono_400Regular`) is strictly reserved for the raw backup JSON textarea.
- **Grid & shape:** `4dp` base, `16dp` outer margins, shared **`64dp` left time column** across `Today`, `Plan`, `Syllabus`, and `Coverage audit`. `1.5dp` rules (`fg` for section breaks, `hairline` for rows). Controls `4dp` radius; rows, sheets, and planes `0dp` radius. Touch targets `≥ 48dp`; primary CTAs `56–72dp`.

## 2. Theme Tokens (`src/theme/tokens.ts`)
| Token | Light | Midnight | AMOLED |
| :--- | :--- | :--- | :--- |
| `bg` | `#FFFFFF` | `#0B0F2A` | `#000000` |
| `plane` | `#F2F3F9` | `#131838` | `#0B0B12` |
| `fg` | `#0B0F2A` | `#FFFFFF` | `#FFFFFF` |
| `inkMuted` | `#4A4F6E` | `#A9AECB` | `#A7ABC4` |
| `hairline` | `#D4D6E4` | `#333A66` | `#34374F` |
| `actionFill` | `#2B3FCB` | `#2B3FCB` | `#2B3FCB` |
| `actionText` | `#2B3FCB` | `#8FA3FD` | `#8FA3FD` |
| `nowFill` | `#B4265A` | `#B4265A` | `#B4265A` |
| `nowText` | `#B4265A` | `#F86BA2` | `#F86BA2` |
| `onFill` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |

Contrast guarantee (`src/__tests__/wcagContrast.test.ts`): `≥ 4.5:1` for all text pairs, `≥ 3.0:1` for control outlines.

## 3. Type Scale
- `display`: `112/112` Condensed (timer clock; sprint question `60/64`)
- `numeral`: `36/36` Condensed (time column, day/week counters, scores)
- `screenTitle`: `32/36` Condensed, ALL CAPS
- `title`: `22/26` Bold
- `body`: `17/22` SemiBold (never truncate block titles)
- `label`: `12/16` Bold, ALL CAPS, `+0.8` tracking

## 4. Core Primitives (`src/components/primitives/index.tsx`)
`Row`, `TimeCell`, `SectionRule`, `PrimaryButton`, `OutlineButton`, `Segmented`, `Sheet`, `Toast`, `ProgressSegments`, `Tally`, `Stamp`.

## 5. Six Signature Moments
1. **The Ledger** — `Today` & `Plan` share the `64dp` time column + `1.5dp` vertical rule.
2. **Start Transition (`260ms`)** — `START` carries the row's minute numeral into the timer clock via a measured screen-space overlay.
3. **The Cut** — Tapered 2D cel-ink slash clipped strictly to the ticked row's measured bounds before reorder (`~160ms`).
4. **The Chop** — `DAY XX CLEARED` stamp (`-5°`, `1.35 → 0.96 → 1.00` in `180ms`, hold `900ms`, edge-only speedlines in 3 discrete redraws), once per event, persisting as a compact `CLEARED` stamp on `Today` and `Plan`.
5. **The Tally** — Drawn square grids for `Coverage audit` (all workspace topics grouped by subject) and `Maths Hero` (90-cell class progress).
6. **The Week Strip** — Equal-cell `W1–Wn` strip with bottom progress fill, auto-scrolled to the active week.

## 6. Motion & VFX
- 2D cel-ink VFX (`sakuga_enabled`) are **ON by default** and animate **on twos (`~83ms` discrete steps)**; offline `.wav` SFX (`sfx_enabled`) remain **OFF by default**.
- Always honor `Reduced Motion` and `Zen` dim mode overrides.

## 7. Four Tabs (One Question Each)
1. **Today** — *What now?* (Single solid Cobalt `NEXT` block + queued hairline rows)
2. **Plan** — *Am I on schedule?* (Equal-cell `W1–Wn` strip + sticky date column)
3. **Syllabus** — *What is uncovered?* (`64dp` count column, explicit `Edit` mode, `Maths Hero` 90-cell `Tally`, `Coverage audit`)
4. **Drills** — *Am I faster?* (`NO SPRINTS YET` empty state, thumb-first `2×2` Sprint)
