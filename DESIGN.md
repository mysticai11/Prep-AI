# Kuon Design System — Swiss-Editorial No-Nonsense (v5.0)

Kuon's USP is **calm clarity with zero clutter**: open the app, know instantly what to do today, check it off, and trust 100% that your full syllabus is covered.

## 1. Visual Identity
- **Full-Bleed Flat Hairlines:** Edge-to-edge rows separated by crisp `1px` hairlines — zero nested rounded grey card wrappers, zero shadows, zero gradients, zero glassmorphism.
- **Bold High-Contrast Typography:** `Anek Latin` (400/500/600/700) for all titles and body text, `AnekLatinCondensed_700Bold` for the `KUON` wordmark, and `IBM Plex Mono` (400/500) for tabular clocks, dates, and ratios.
- **Bright Readable Text:** Pure `#FFFFFF` (Dark/AMOLED) or `#0D1030` (Light) titles (`18–19px` SemiBold/Bold); bright `#DCE0F5` / `#262B47` body & subtopics (`15.5px` Medium). Never faint grey on study text.
- **Purposeful Accents:** Kuon Cobalt (`#2B3FCB` / `#8CA6FF`) for done, progress, and active tab; Kuon Rose (`#B4265A` / `#FF75A4`) for the `KUON` wordmark, the single active "Up Next" left rail, and timer controls; Emerald (`#15803D` / `#52D196`) for verified locks & checked subtopics.
- **Icons:** Uniform `lucide-react-native` (`16–19px`, stroke `1.7–1.8`). Zero emoji UI labels or raw ASCII arrows.

## 2. Theme Tokens (`src/theme/tokens.ts`)
| Role | Light | Midnight | AMOLED Black |
| :--- | :--- | :--- | :--- |
| `paper` / `surface` | `#FFFFFF` | `#0B0F2A` | `#000000` |
| `wash` | `#F3F4FA` | `#151B42` | `#101324` |
| `text` | `#0D1030` | `#FFFFFF` | `#FFFFFF` |
| `soft` | `#262B47` | `#DCE0F5` | `#DCE0F5` |
| `muted` | `#4B5278` | `#A6AFDC` | `#A6AFDC` |
| `ink` | `#2436B8` | `#8CA6FF` | `#8CA6FF` |
| `rose` | `#B4265A` | `#FF75A4` | `#FF75A4` |
| `donebg` | `#2B3FCB` | `#2B3FCB` | `#2B3FCB` |
| `success` | `#15803D` | `#52D196` | `#52D196` |
| `line` / `rule` | `#DCE0F0` / `#B8BFE0` | `#232B5C` / `#394382` | `#1E233B` / `#353E69` |

## 3. Navigation (4 Clean Tabs)
1. **`Today`** — Open date header + thin Cobalt progress bar + 1-line overdue link (when needed) + full-bleed 2-line tasks (3–4 visible above the fold; tap any task to expand full checkable subtopics & actions).
2. **`Plan`** — Open single-band coverage proof (`X/Y scheduled · Est. finish · Audit & rebuild`) + clean underline week tabs + full-bleed day-by-day list.
3. **`Syllabus`** — Clean 2-level drill-down: Subject Directory first (zero 63-topic wall) → tap any subject to open its compact Class strip (if active) + full spacious Topic → Subtopic outline.
4. **`Drills`** — Open 3-stat strip + single Rose `Start 2-min warm-up` bar + flat mode toggle + full-bleed list of 11 procedural decks + secondary `Typing score log`.
