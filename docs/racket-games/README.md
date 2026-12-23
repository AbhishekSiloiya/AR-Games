# Air Games · Racket Games

Created 23 December 2026. Branch: `feature/racket-games`.
Baseline: AR-Games `ae299a0`; keep the original table tennis and existing MOON production site available.

## Scope and sequence

1. Set up an isolated branch, independent public site, Drive folder and documented standards.
2. Copy the existing table-tennis prototype into `src/racket-games/table-tennis/` as V2.
3. Publish an honest catalog of table tennis, lawn tennis, squash and golf.
4. Build and validate physical-racket detection in V2 before expanding the catalog into more playable games.

V2 now offers camera **hand tracking** and an **experimental calibrated colored-face racket tracker**. This tracks the actual colored face near the selected wrist; it is not a semantic classifier for arbitrary rackets. Black faces and edge-on views are unsupported. Real-racket hardware acceptance remains open. Lawn tennis, squash and golf are plans, not playable games.

## Development

- `npm run dev`: catalog at `/racket-games/index.html`, V2 at `/racket-games/table-tennis.html`.
- `npm run check`: existing suite and TypeScript.
- `npm run check:racket-games`: V2 rules, motion, stage, settings, progression and isolation checks.
- `node tools/test-physical-racket.mjs`: real pixel-worker camera fixture, calibration, serve scoring, absence/recovery and cleanup (build first).
- `npm run build:racket-games`: independent static site in `dist-racket-games/` with the catalog at `/`.
- `npm run build`: original MOON build in `dist/`.

V2 owns its game logic, UI, HUD, rules, recovery, paddle and progression modules. Shared engine, audio, pose worker and sport primitives stay reused. V2 storage keys use `air.racket.tabletennis.*`; the original `moon.tabletennis.*` preferences and unlocks remain independent. The original files are unchanged. Shared camera calibration and performance preferences still belong to the common engine.

## Files and external organization

- `GUIDELINES.md`: previous project lessons and development rules.
- `CATALOG.md`: game order, scope and release gates.
- `RACKET-DETECTION.md`: detection architecture, experiments and acceptance criteria.
- `RELEASE.md`: publication record, verification and remaining hardware work.
- Drive: AR Games / Racket Games / 01 Guidelines and Plan; 02 Games / individual game folders.
- Source of truth for code: Git branch. Drive holds planning documents and a source snapshot, not a second independently edited Git checkout.

Reference supplied by user: https://github.com/MengTo/Skills/tree/main/agent-skills/game-development . Record verified applicable guidance in GUIDELINES.md; do not install or execute external scripts blindly.
