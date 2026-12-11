# Core Juice & Home Journey — Phased Engineering Checklist

Rule: Complete **one game / surface per phase**. Verify runtime DOM/animation/audio behavior via tests AND inspect screenshots before advancing to the next phase.

- [x] **Phase 1 — Table Tennis AR Runtime Juice (`games/tabletennis.ts` + `table-tennis-hud.css` + `tools/test-table-tennis.mjs`)**
  - Unhide `.hud.flash` and `.pops` in `src/table-tennis-hud.css` while keeping legacy `.clock/.score/.big/.banner/.hint` hidden.
  - Assert in Playwright (`tools/test-table-tennis.mjs`) that Smash/Power/Ace/Spin/Net actually render `.pops span` floating callout text inside the viewport, fire `.hud.flash` / `.stage` shake animations, trigger `GOLDEN POWER READY!` pickup particles on 3/3 pip arming, and reset cleanly.
  - Visual screenshot verification (`04a-juice-impact.png`).

- [x] **Phase 2 — Home Journey, Quick Crew Mobile & Menu Juice (`main.tsx` + `moon.css`)**
  - Remove baked `"RIZZQUAKE"` orange box overlay from Landing Hero art (`src/main.tsx`), polish the 4-step journey loop pill, and keep Quick-Crew accessible at mobile/tablet widths too.
  - Add sound (`playUiCue`) & subtle CSS pickup burst pulse across all remaining Menu buttons (Briefing Back/Stage/Mode/Play, Pause, Results Replay/Next/Home, Quick-Crew).
  - Run `npm run check`, `npm run build`, `test-table-tennis.mjs`, `test-release-ui.mjs`, `test-player-setup.mjs`, `test-menu-selection.mjs`, `test-production-preservation.mjs`.

- [ ] **Phase 3 — Goalie (`games/goalie.ts`)**
  - Wire `sport-juice` into Goalie (`save`, `gold` save, `streak` x3/x5 burst, `miss`) for scaled screen shake, glove burst particles, rising pitch sound, and world-space `hud.pop` feedback.
  - Verify with `goalie-*.test.ts` + Goalie Playwright suites + visual inspection.

- [ ] **Phase 4 — Jab (`games/jab.ts`)**
  - Wire `sport-juice` into Jab (`hit`, `gold` opposite-hand punch, `4-hit combination`, `duck`, `miss`) cleanly.
  - Verify with `jab-*.test.ts` + Jab Playwright suites + visual inspection.

- [ ] **Phase 5 — Shape Up (`games/shapeup.ts`)**
  - Wire `sport-juice` into Shape Up (pose match pickup particles, `perfect` flash/shake/pop, `combo` pop, `absent` miss cue).
  - Verify with `shape-*.test.ts` + Shape Up Playwright suites + visual inspection.
