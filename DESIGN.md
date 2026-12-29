# Kuon Design System — Swiss Editorial + 2D Coloured Manga Cel-Ink

**Direction:** *Time is the hero, ink is the reward.*
At rest, Kuon is flat, sharp, printed-ledger editorial paper (`0dp` planes, `1.5–2dp` ink rules, `AnekLatinCondensed` uppercase mastheads & tabular numerals, `MangaHalftoneBand` Ben-Day screentones). On contact, 2D cel-ink hits crisp and fast: `MangaHandTick` hand-drawn circle & brush check, `LocalInkSlash` cut across completed rows, `MangaHankoStamp` + Sakura petals (Her Mode) / Cobalt speedlines (His Mode) on day cleared.

## 1. Visual Rules
- **Sharp printed planes, zero SaaS slop.** `0dp` cards, rows, and sheets; `2dp` micro-controls and tag stamps. Zero drop shadows, elevation, blur, gradients, glassmorphism, floating rounded cards, gray pill clouds, or emoji UI labels.
- **Two signature accents:** Cobalt (`#2B3FCB` / `#8FA3FD` dark) for His Mode. Rose (`#B4265A` / `#F86BA2` dark) for Her Mode and destructive cues. Semantic green (`#1F7A4C` / `#4ADE80` dark) strictly for completion states (`onSuccess` text/icon).
- **Typography:** `Anek Latin` (400–800) + `AnekLatinCondensed_700Bold.ttf` for display numerals, mastheads, and `56–64dp` ledger time columns. Monospace (`IBMPlexMono_400Regular`) strictly for raw JSON paste/backup textareas.
- **Signature Manga Craft:**
  - `MangaHalftoneBand` — pure vector Ben-Day screentone strip on mastheads and stamp cards.
  - `MangaHandTick` — GPU Skia hand-drawn ink circle + brush check on twos (`~83ms`).
  - `LocalInkSlash` — row-clipped cel-ink cut on completion.
  - `MangaHankoStamp` — 5-petal Rose seal on Her completed days & note envelope.

## 2. Theme Tokens (`src/theme/tokens.ts`)
| Token | `LIGHT` | `SAKURA` | `MIDNIGHT` | `AMOLED` |
| :--- | :--- | :--- | :--- | :--- |
| `bg` / `bgPaper` | `#FFFFFF` | `#FDF7F8` | `#0B0F2A` | `#000000` |
| `plane` / `bgSurface` | `#F2F3F9` | `#FFFFFF` | `#131838` | `#0B0B12` |
| `wash` / `bgSubtle` | `#EAECF6` | `#FBE8EE` | `#1B224C` | `#141624` |
| `fg` / `inkPrimary` | `#0B0F2A` | `#2A131B` | `#FFFFFF` | `#FFFFFF` |
| `inkMuted` / `inkSecondary` | `#4A4F6E` | `#684854` | `#A9AECB` | `#A7ABC4` |
| `hairline` / `borderHairline` | `#D4D6E4` | `#E8C5D0` | `#333A66` | `#34374F` |
| `actionFill` / `actionText` | `#2B3FCB` | `#B4265A` | `#2B3FCB` / `#8FA3FD` | `#2B3FCB` / `#8FA3FD` |
| `nowFill` / `nowText` | `#B4265A` | `#B4265A` | `#B4265A` / `#F86BA2` | `#B4265A` / `#F86BA2` |
| `success` / `onSuccess` | `#1F7A4C` / `#FFFFFF` | `#1F7A4C` / `#FFFFFF` | `#4ADE80` / `#0B1210` | `#4ADE80` / `#0B1210` |

## 3. Four Tabs (Hybrid Working Planner + True One-Page Full Syllabus)
1. **Today** — Swiss-Manga masthead + `MangaHalftoneBand`, square `M–S` consistency ledger, unified `56dp` left time-column ledger with `MangaHandTick` (`Maths Hero` + `Reasoning` clean lecture rows + self-study rows for Him; Class Test strip + Nursing rows for Her). Empty Today offers **`MAKE A PLAN`** + **`+ ADD FOR TODAY`**.
2. **Plan** — Unified 7-day `M–S` ledger strip, **`MAKE PLAN`** (`PlanTargetSheet` hybrid auto-spreader), **`EDIT WEEK`** (`ManualWeekBuilderSheet`), `Import`, reorder, `Copy Day`, `Clear Day`, and Her `CLASS TESTS` section with **`SPREAD TEST`**.
3. **Syllabus** — True **one-page printed paper syllabus**: Her sees ALL 4 Sem 3 subjects → ALL 37 official INC units → EVERY official topic point visibly & tickably on one continuous page (`incBscNursingCurriculum.ts`). Him sees ALL un-mashed subjects → modules → atomic topics with inline subtopics, exam tags, and block counts visibly on one continuous page.
4. **Notes** — Sharp `0dp` editorial journal + Her Sakura halftone note envelope.
