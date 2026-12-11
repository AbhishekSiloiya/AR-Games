# Option 1 Plan — Live-Camera Playtest & Main MOON Suite Integration (7 Games)

Branch: `feature/table-tennis-ar`  
Baseline: Standalone Table Tennis AR + shared `sport-*` framework verified (`npm run check`, `npm run build`, `node tools/test-table-tennis.mjs`).  
Decision: Expand curated MOON arcade from 6 to **7 games** (keeping all 6 existing games intact).

---

## Phase 4A — Live-Camera Playtest & Championship Ladder Polish (Standalone First)

1. **Live Webcam Calibration & Feel Gate (`http://localhost:4173/table-tennis-proof.html`):**
   - Test both Left- and Right-handed paths on real camera input across seated/child and standing-adult heights.
   - Validate `sportAnchor()` stability during countdown, smooth forehand ↔ backhand twist without snap, two-hand live ball toss detection (`tossHold` → `tossFlight`), and Stage 1 net forgiveness vs Stage 2–5 net faults (`stepBallistics`).
   - Adjust tolerances in `src/sport-input.ts`, `src/sport-physics.ts`, or `src/table-tennis-rules.ts` only if live play surfaces friction.
2. **Championship Rival Ladder UI (`src/table-tennis-proof.tsx`):**
   - Display cleared badges (`★` / checkmark) on stages present in `progress.stagesWon` for Rivals 1–5 (`Pip`, `Momo`, `Ren`, `Curve`, `Nova`).
3. **Checkpoint Commit:**
   - Commit the verified standalone Table Tennis AR prototype + shared `sport-*` modules on `feature/table-tennis-ar` cleanly before editing shared shell files.

---

## Phase 4B — Catalog Expansion & Poster Artwork (6 → 7 Games)

1. **Card Poster Asset:**
   - Generate `public/assets/moon/cards/tabletennis-v1.webp` matching the illustrated poster style of the existing six cards (`slice-v1.webp` .. `jab-v1.webp`).
   - Update card asset metadata (`public/assets/moon/cards/CREDITS.md`, `prompts.json`, `sources.json`).
2. **Catalog Registration (`src/moon-catalog.ts` & `src/moon-catalog.test.ts`):**
   - Update `MOON_GAME_IDS` to `['slice', 'goalie', 'freeze', 'shapeup', 'jacks', 'jab', 'tabletennis']`.
   - Add `MOON_CATALOG.tabletennis` (`world`, `hook`, `move`, 3 concise `steps`) and wire `moonArt('tabletennis', stage)` to `/assets/moon/tabletennis/arena-day-v1.jpg` (Stages 1–3) and `/assets/moon/tabletennis/arena-finals-v1.jpg` (Stages 4–5).
   - Update `src/moon-catalog.test.ts` for 7 curated games, 365-day daily challenges, Explorer badge coverage, and star badge reachability.
3. **Progression & Copy (`src/meta.ts` & `src/main.tsx`):**
   - Add `tabletennis` star thresholds in `STARS` / `starGoals` aligned with First-to-5 Set (`[1, 3, 5]` points) and 60s Rally (`[10, 22, 36]` score), and update Explorer copy (`"Play all seven MOON games"`).
   - Replace `"THE SELECT SIX"` headers in `src/main.tsx` with `"THE MOON SEVEN"` / `"MOON ARCADE"`.

---

## Phase 4C — Hub Launch, Handedness Options & Shared Recovery Wiring

1. **Register Game & Pre-Match Options (`src/main.tsx`, `src/table-tennis-options.tsx`):**
   - Lazy-load `TableTennis = play(() => import('./games/tabletennis.ts'))` and add `{ id: 'tabletennis', name: 'Table Tennis', maxPlayers: 1, Play: TableTennis }` to `LEGACY_GAMES` (playable Solo or via Take Turns).
   - Extract `TableTennisOptions` (handedness Left/Right selector, `First to 5` vs `60s Rally`, `Chill / Sport / Pro`, Target Rings, Practice Warm-up, and Paddle Locker picker) into `SessionDetails` inside `moon-brief`.
   - Require explicit Left/Right handedness selection (tap in Briefing or raise-hand gesture in `PlayerSetup`) before Play starts if `tableTennisSettings().hand === null`.
2. **Inset, Recovery & Diagnostics Harmonization (`src/main.tsx`, `src/games/tabletennis.ts`):**
   - Reuse the main shell's `<div className="player-inset"><CameraView ... />` cleanly when launched inside `src/main.tsx` (avoiding duplicate camera insets while keeping `/table-tennis-proof.html` standalone UI intact).
   - Wire `window.__tabletennis?.snapshot()` into `render_game_to_text()` in `src/main.tsx` and format `tabletennis` match summaries in `moon-results`.

---

## Phase 4D — Full Verification & Merge Readiness

1. Extend Playwright coverage (launching Table Tennis from main `/` menu poster -> setup/handedness -> live match -> `.moon-results` while verifying all 6 existing games stay intact).
2. Run and verify:
   - `npm run check`
   - `npm run build`
   - `node tools/test-table-tennis.mjs`
   - Main-suite E2E checks (`tools/test-production-preservation.mjs`, `tools/test-menu-selection.mjs`, `tools/test-player-setup.mjs`)
3. Review screenshots and prepare clean merge/PR to `master`.
