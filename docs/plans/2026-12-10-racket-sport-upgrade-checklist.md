# Racket & Target Sports Upgrade — Phased Quality Checklist

Branch: `feature/table-tennis-ar`  
Scope: Upgrade **Table Tennis AR** into a physically realistic, height-calibrated flagship experience while extracting reusable shared modules (`sport-input`, `sport-physics`, `sport-tool`, `sport-progression`) for **Tennis**, **Badminton**, and **Crazy Putting Golf**.

---

## Quality Gates (Checked Off Only After Verified Runs)

### Phase 1 — Calibrated Standing Anchor & Shared Sport Input (`sport-input.ts`)
- [x] **1.1** Extract `src/sport-input.ts` containing neutral standing-anchor calibration (`sportAnchor()`), `forearmPoseMetrics`, `forearmSmoother`, and `offHandTossSample`.
- [x] **1.2** Calibrate player's resting dominant hand `(anchorX, anchorY)` cleanly during countdown / practice ready without drifting mid-rally or locking out table corners (`anchor` clamped safely to `±0.35`).
- [x] **1.3** Add `src/sport-input.test.ts` to `npm run check` verifying child-low / adult-high offsets, noisy-spike immunity, outlier clamping, and left/right mirroring.
- [x] **1.4** Wire `sportAnchor` cleanly into `games/tabletennis.ts` and `table-tennis-paddle.ts`; verify `npm run check` + `npm run build` + `node tools/test-table-tennis.mjs`.

### Phase 2 — Real 3D Ballistics, Spin, Net Collision & Presets (`sport-physics.ts`)
- [x] **2.1** Create deterministic `src/sport-physics.ts` with `stepBallistics(...)` (`gravity`, exponential air `drag`, Magnus `spinLift/Curve`, table/floor restitution bounce, net intersection check, and 2D golf rolling + wall/cup physics).
- [x] **2.2** Author validated `SPORT_PHYSICS` presets for `tabletennis`, `tennis`, `badminton`, and `golf`.
- [x] **2.3** Add `src/sport-physics.test.ts` verifying topspin faster dip, slice floaty backspin, flat low shot caught cleanly by net, badminton steep shuttle drop, and golf rolling friction/bank bounce.
- [x] **2.4** Integrate `sport-physics.ts` into outgoing player serves/returns (`table-tennis-rules.ts`), net fault event & net mesh shudder (`table-tennis-arena.ts` + `table-tennis-hud.ts`), keeping Stage 1/Practice forgiving.

### Phase 3 — Generalized 3D Tool Rig (`sport-tool.ts`), Locker Engine (`sport-progression.ts`) & Full Sign-Off
- [x] **3.1** Extract `src/sport-tool.ts` (`quaternions`, `slerp` wing flip, `toolRoll`, continuous pitch, dynamic trail) supporting `paddle`, `tennis`, `badminton`, and `putter` visual presets.
- [x] **3.2** Extract generic `src/sport-progression.ts` unlock/quest store reused cleanly by `src/table-tennis-progression.ts`.
- [x] **3.3** Run complete `npm run check`, `npm run build`, and `node tools/test-table-tennis.mjs` after final edit; zero `pageerror`s.
- [x] **3.4** Visually inspect Playwright screenshots (`output/playwright/table-tennis/*.png`) and confirm preview server (`http://localhost:4173/table-tennis-proof.html`) serves cleanly.
