# Kuon Design System — Tactile Japanese Stationery (`Muji × Things 3`)

**Direction:** *Calm paper, crisp ink, effortless clarity.*
Kuon feels like opening a well-loved Japanese cotton-paper study notebook: generous breathing room, warm paper tones, crisp sentence-case `Anek Latin` typography, soft `12dp` stationery cards with `1dp` warm hairlines, and instant 60/120fps vector ink feedback.

## 1. Visual Rules
- **Warm, soft stationery planes:** `12dp` cards, `8dp` controls/buttons, `20dp` top-rounded bottom sheets, `1dp` soft hairline borders. Zero harsh black `2dp` cages, zero drop shadows, zero gradients, zero glassmorphism, zero ALL-CAPS shouting, zero emojis in UI chrome.
- **Two signature ink accents:** Cobalt (`#2B3FCB` / `#96AAFF` dark) for His Mode. Rose (`#B4265A` / `#FF7EB0` dark) for Her Mode and destructive cues. Semantic green (`#1F7A4C` / `#4ADE80` dark) strictly for completion states (`onSuccess` text/icon).
- **Typography:** Clean sentence-case `Anek Latin` (400–800) everywhere. `AnekLatinCondensed_700Bold.ttf` reserved strictly for large display numerals/clocks. Monospace (`IBMPlexMono_400Regular`) strictly for raw JSON textareas.
- **Zero-Lag Tactile Feedback:**
  - `TactilePressable` — Reanimated UI-thread spring (`0.975` scale + haptic) so every tap feels alive.
  - `MangaHandTick` — lightweight `react-native-svg` hand-drawn ink circle + brush check + `partial` diagonal slash (**0 Skia GPU canvases per row!**).
  - `MangaHankoStamp` — lightweight SVG 5-petal Rose seal on Her completed days & note envelope.
  - `SakugaOverlay` — Skia `<Canvas>` mounted *only* during the brief 0.9s day-complete celebration (Sakura petals for Her, clean Cobalt seal for Him).

## 2. Theme Tokens (`src/theme/tokens.ts`)
| Token | `LIGHT` | `SAKURA` | `MIDNIGHT` | `AMOLED` |
| :--- | :--- | :--- | :--- | :--- |
| `bg` / `bgPaper` | `#FAF8F4` | `#FDF6F7` | `#0E1120` | `#000000` |
| `plane` / `bgSurface` | `#FFFFFF` | `#FFFFFF` | `#161A2E` | `#0D0E15` |
| `wash` / `bgSubtle` | `#F2EFE9` | `#F8EBEF` | `#1E243D` | `#151722` |
| `fg` / `inkPrimary` | `#171923` | `#26141B` | `#F7F8FC` | `#FFFFFF` |
| `inkMuted` / `inkSecondary` | `#55596B` | `#664B55` | `#A8AFC9` | `#A7ABC4` |
| `hairline` / `borderHairline` | `#E4DFD6` | `#EAD5DC` | `#2B3252` | `#26293B` |
| `actionFill` / `actionText` | `#2B3FCB` / `#2335B5` | `#B4265A` / `#A81E52` | `#2B3FCB` / `#96AAFF` | `#2B3FCB` / `#96AAFF` |
| `nowFill` / `nowText` | `#B4265A` / `#A81E52` | `#B4265A` / `#A81E52` | `#B4265A` / `#FF7EB0` | `#B4265A` / `#FF7EB0` |
| `success` / `onSuccess` | `#1F7A4C` / `#FFFFFF` | `#1F7A4C` / `#FFFFFF` | `#4ADE80` / `#0B1210` | `#4ADE80` / `#0B1210` |

## 3. Four Calm Tabs (`lazy: true`)
1. **Today** — Greeting + daily progress line, 7-day dots, Her Class Test Focus Banner (pauses regular plan cleanly), His 2 side-by-side class tiles (`Maths Hero` | `Reasoning`), uncluttered `Today's study` card (1-tap circle = Done; tap row = 4-action sheet).
2. **Plan** — Single `Plan automatically` button, `Day` | `Upcoming` (day-wise future agenda) switcher, direct 1-tap check circles, Her Class Tests with `Start focus mode` / `Peek regular plan`.
3. **Syllabus** — True **swipeable full-page printed paper sheets** (`1 Subject = 1 Full-Screen Page`): His 2-column printed chapter sheets; Her zero-scroll 2-column unit grids opening clean single-page INC subtopic sheets.
4. **Log** — `Progress` (real weekly hours/days, subject bars, day-by-day completed history) | `Notes` (journal + Her `"A note for you"` envelope).
