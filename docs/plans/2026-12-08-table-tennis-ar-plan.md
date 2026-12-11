# Table Tennis AR — Research, Freeze Learnings & Implementation Plan

Date: 2026-12-08  
Status: Design choices locked by user; plan updated and ready for final build approval.

---

## Locked User Decisions (8 December 2026)

1. **Visual framing:** Baked stadium backdrop with a small corner live camera inset (`.player-inset` + compact `CameraView`), prioritizing responsive 1:1-feeling table tennis racket movement driven by the player's hand movement.
2. **Handedness scope:** Scoped **only to Table Tennis** for now (`moon.tabletennis.settings.v1`), without modifying global player profiles or `MOON` suite screens.
3. **Branching & isolation:** Separate branch **`feature/table-tennis-ar` branched cleanly from `origin/master` (`7a32516`)**, built and verified standalone before adding to the main MOON suite.

---

## 1. Enhancement Found & Verified Codebase Baseline

### Enhanced Game Found
The recent enhancement is **Freeze** (Dec 1–4, 2026, released on `origin/master` at `7a32516`, PR #13, Vercel production `ar-games-gamma.vercel.app`), integrated with the shared tracking/render performance pass from `codex/moon-tablet-performance` (`56b9303`).

Core files from that enhancement:
- Freeze gameplay, rules & HUD: `src/games/freeze.ts`, `src/freeze-ar.ts`, `src/freeze-rules.ts`, `src/freeze-motion.ts`, `src/freeze-projection.ts`, `src/freeze-recovery.ts`, `src/freeze-hud.ts`, `src/freeze-hud.css`, `src/freeze-feedback.ts`, `src/freeze-session.ts`, `src/dance-tempo.ts`, `src/dance-music.ts`, `src/fullscreen.ts`
- Shared camera/tracking/render infrastructure: `src/camera-texture.ts`, `src/camera-frames.ts`, `src/tracking-runtime.ts`, `src/render-quality.ts`, `src/performance-panel.tsx`, `src/pose.ts`, `src/pose.worker.ts`, `src/engine.ts`
- Planning & QA records: `docs/plans/2026-12-01-freeze-development-plan.md`, `2026-12-02-freeze-feedback-pass.md`, `2026-12-02-freeze-flow-pass.md`, `2026-12-03-freeze-coin-feedback.md`, `2026-12-03-freeze-music-direction.md`, `docs/qa/2026-12-03-production-release.md`, and `progress.md`

### Git & Workspace Baseline
- Current workspace `HEAD` (`50287ec`, `feature/moon-slice-freeze`) and local `master` (`1a16172`) are older than `origin/master` (`7a32516`), and the Google Drive working tree holds uncommitted/untracked files from earlier work.
- **Branch creation strategy:** Create `feature/table-tennis-ar` from `origin/master` (`7a32516`) in a dedicated local git worktree outside Google Drive (e.g., `/Users/abhisheksiloiya/.codex/worktrees/table-tennis/AR Games`) so the existing Google Drive workspace stays untouched, dependencies/builds run fast without Google Drive FUSE overhead, and diffs against production `master` stay spotless.

---

## 2. Market & Open-Source Research

Before writing code, we researched both commercial motion/camera table tennis benchmarks and open-source browser/MediaPipe implementations:

### Open-Source GitHub References
- **`devgaddebuilds/wiisports`** (TypeScript, Vite, React, Three.js, `@mediapipe/tasks-vision`): Open-source browser sports arcade with webcam-driven table tennis against a CPU opponent using Pose Landmarker (shoulders/elbows/wrists) + Hand Landmarker + custom ball bounce physics.
  - *MOON advantage & choice:* Rather than adding `HandLandmarker` per frame during gameplay (which adds extra inference latency on tablets), MOON should drive Table Tennis strictly from our existing Worker `PoseLandmarker` (`11/12, 13/14, 15/16` + palm blend `17/19`/`18/20`) to protect frame rate and input age.
- **`ibra-kdbra/PingPong-3D` & `MortimerGoro/PingPongWebGL`** (Three.js / WebGL): Browser 3D table tennis games showing that custom deterministic parabolic bounce/return physics feel snappier and far lighter than general rigid-body physics engines.
- **`berad217/pose_detection`** (JS + MediaPipe Pose + 1-Euro filter) & **`collidingScopes/threejs-handtracking-101`** (Three.js + MediaPipe): Confirm the value of 1-Euro filtering (`src/pose.ts` already implements `OneEuro`) plus tunable responsiveness sliders/hooks during prototype calibration.
- **`orientpine/pingpong-vision`** (MediaPipe Pose Landmarker in mobile browsers) & **`tassmiia/Gesture-Pong` / `astro189/Virtual-Table-Tennis-with-hand-gesture-recognition`**: Additional references for webcam paddle mapping; Python/OpenCV projects confirm why browser-native WASM/WebGL (`PoseLandmarker` + PlayCanvas) avoids multi-process socket hops (`UDP`).

### Commercial Benchmarks & Product Learnings
- **Nintendo *Wii Sports Resort* & *Switch Sports* (Table Tennis):**
  - *Handedness mirrors everything cleanly:* Left vs. right handed flips forehand/backhand zones across the body centerline and mirrors paddle orientation so strokes never visually clash with the player's real swing.
  - *Timing > raw brute force:* Early hits off the rising bounce create sharper cross-court angles and faster returns; late/falling hits return slower defensive balls; peak-of-lob hits trigger a **Smash**. Relying on timing + lateral placement rather than requiring hard arm slams keeps rallies fair across kids and adults.
  - *Automatic footwork + center reset:* Removing manual movement lets players focus 100% on paddle position and swing timing, with visual encouragement to return toward neutral center after each shot.
- **Eleven Table Tennis (VR/MR):**
  - *Audio substitutes for physical impact mass:* Millisecond-crisp separation between the **table bounce** sound and the **wood paddle hit** transient is critical so hitting a virtual ball feels tactile even without physical weight.
  - *Transparent physics & calibration over hidden auto-aim:* Rather than opaque auto-returns, make misses explainable and calibrate reach/offsets cleanly so players feel genuine agency.
- **Active Arcade & Nex Playground (Camera-Only Living-Room TV Games):**
  - *Immediate visual coupling:* Moving a hand must move the on-screen paddle instantaneously (no delayed pre-baked swing animation gating lateral motion).
  - *Living-room resilience:* 5–8 ft clearance, varying lighting, and mixed-age reach mean generous shoulder-normalized horizontal sweep (`handInZone`), zero-friction handedness choice (quick 1-tap or 0.9s raise-hand, avoiding fatiguing mid-air pointer holds), and graceful recovery if a sibling walks in or a non-paddle hand leaves view.

---

## 3. Learnings Applied to Table Tennis AR (from Freeze, Goalie & Market Research)

| Learning | Source Evidence | How Table Tennis AR Applies It |
|---|---|---|
| **1. Responsive racket-to-hand movement without extra smoothing lag** | `src/goalie-gloves.ts:15` drives glove `(x, y)` directly from `predict(hand, undefined, .08)` (no extra exponential lag layer unlike `kit.ts:158` `hands()`), while `src/pose.ts:147-155, 576-584` normalizes `handInZone()` by shoulder width and compensates for capture/display delay with braking-aware `predict()`. | Drive the 3D table tennis racket **directly** from the chosen dominant hand's `predict()`ed `handInZone` coordinates (capped lead tuned for fast strokes, e.g. `0.10–0.12s`), with zero secondary smoothing lag. Add immediate visual response: forehand/backhand face rotation across the player's centerline, velocity-driven paddle tilt (`toolRoll`), and a subtle 12-point swing ribbon (`ribbon()`). |
| **2. Baked stadium + corner live inset at bounded cost** | `src/goalie-arena.ts` and `src/jab-arena.ts` use a baked stadium backplate in a perspective `view` (`position: [0, 0, 10.5]` / elevated court view), paired with `<div className="player-inset"><CameraView ... guide compact />` (`src/main.tsx:416`, `src/setup.tsx:16`), which caps live preview rendering at 15 fps. | Render a daylight/clean table tennis stadium backplate behind a 3D perspective ping-pong table, net, and animated opponent across the net, with a compact `.player-inset` corner feed showing the mirrored player and tracked upper-body/paddle-arm guide. |
| **3. Pure deterministic rules & anti-cheese swept contact** | Freeze separated `freeze-rules.ts`, `freeze-motion.ts`, `freeze-recovery.ts`, and `freeze-session.ts` from PlayCanvas rendering. `goalie-rules.ts:12-15` (`sweepContact`) and `slice.ts` / `jab.ts` (`inside` / `armed`) proved swept contact + swing arming prevents both tunneling on fast swings and passive camping. | Keep `table-tennis-rules.ts` and `table-tennis-motion.ts` pure and Node-tested in `npm run check`. Use **3D swept sphere-segment contact** between `[ballPrev, ballNext]` and `[paddlePrev, paddleNext]`, require a **post-bounce strike window** + **minimum swing velocity** (`speed >= MIN_SWING_SPEED`) + **one hit per incoming feed** so holding a still hand never auto-returns balls. |
| **4. Input freshness, sequence deduplication & non-blocking recovery** | Freeze deduplicates via `poseSamples[p].sequence` (`src/pose.ts:104`), rejects stale samples (`freshTrackingResult` / `<= 250ms` capture / `<= 300ms` receipt), ignores partial non-critical limb dips, and owns compact edge recovery (`freeze-recovery.ts`) + pause/fullscreen time rebasing (`games/freeze.ts:51-62`). | Classify Table Tennis as upper-body (`upper: true` — no feet required). Ignore the non-dominant hand completely during play so dropping it out of view never pauses a rally. Enter compact edge recovery only after sustained loss (`~1000–1200ms`) of torso + dominant hand, freezing ball flight and resetting swept history across pause/fullscreen/resize jumps so resuming never causes phantom swings. |
| **5. TV-legible anticipation, hit feedback & miss explanations** | Dec 2–3 Freeze passes + Goalie showed players at 2–3m TV distance need clear anticipation, unmistakable reward pops, and honest miss explanations rather than silent resets. | Show a shrinking **bounce target ring** on the player's table half (like `keeperRingScale`), a **strike-zone glow** after the bounce, a **projected contact shadow disc** directly beneath the ball on the table so 3D height is crystal clear, distinct bounce vs. paddle-hit sounds (`impactWood_medium` / `impactWood_heavy` + `hitSound`), and brief local callouts (`FOREHAND`, `BACKHAND`, `SMASH! +2`, `ACE! +3`, `WAIT FOR BOUNCE`, `TOO LATE`, `SWING TO HIT`). |
| **6. Tablet GPU budget & shader warm-up** | `2026-11-04-tablet-performance-review.md` §3 caught 1024px PCF5 shadow passes running even in lean mode; `engine.ts:735-742` pre-warms everything over 3 hidden frames. | Avoid expensive 1024px PCF5 real-time shadow maps; use crisp projected contact shadow discs (`shade()` / table-surface circle discs) for ball + opponent grounding at near-zero GPU cost, pool all rings/trails/bursts at scene start, cache DOM HUD writes (`text()`, `data()`, `style()`), and honor `effects.on`, `pace.lean`, and `prefers-reduced-motion`. |

---

## 4. Handedness Prompt & Gameplay Design (Table Tennis Only)

### Coordinate Verification (`src/pose.ts`)
From `src/pose.ts:124, 140, 267, 291`:
- `players[0].hands[0]` (landmarks `11/13/15/17/19`) = player's **left hand** (screen-left, `-x` in mirrored space).
- `players[0].hands[1]` (landmarks `12/14/16/18/20`) = player's **right hand** (screen-right, `+x` in mirrored space).
- Existing menu cursor (`src/menu-selection.ts:6`, `src/hand-cursor.tsx:8`) tracks only `hands[1]` (right hand), so our handedness prompt cannot rely exclusively on `HandCursor`.

### Prompt & Persistence (Table Tennis Scoped)
- **Local storage key:** `moon.tabletennis.settings.v1` (`{ hand: 'left' | 'right' | null, speed: number, circles: boolean, practice: boolean }`). Leaves `romp.v1` / `moon-profile.ts` untouched.
- **Explicit Pre-Play Ask:**
  - Before starting a round (whenever `hand` is unset, or via a clear pre-game card with a 1-tap switch anytime), ask: **"Which hand holds your paddle?"** with **`Left-handed`** and **`Right-handed`** options.
  - **Two ways to choose:**
    1. **1-tap / click button** on tablet or desktop.
    2. **Hands-free at TV distance:** While camera setup sees the player, raising **either** left or right hand above shoulder height for `0.9s` selects that hand (`hands[0]` → `'left'`, `hands[1]` → `'right'`), showing a progress fill ring.

### How Handedness Shapes Gameplay
- **Active input:** `'right'` tracks `hands[1]` + `[12, 14, 16]`; `'left'` tracks `hands[0]` + `[11, 13, 15]`.
- **Racket grip & orientation:** Paddle thumb/handle orientation, forehand/backhand face flip across the player's body centerline, and swing tilt (`toolRoll`) mirror accurately for left vs. right handedness.
- **Forehand vs. Backhand recognition:**
  - `'right'`: hits on `x >= 0` (or right-to-left cross strokes) = **Forehand**; `x < 0` (left-to-right) = **Backhand**.
  - `'left'`: mirrored (`x <= 0` = **Forehand**, `x > 0` = **Backhand**).
- **Stage 1 onboarding:** Serves start mainly toward the player's **forehand** wing first (`+x` for right-handed, `-x` for left-handed) before Stage 2 introduces backhand rallies.

---

## 5. Architecture & Scene Design (Standalone Before Main Suite)

### Perspective View & Baked Stadium Arena
- **Camera `view`:** Elevated court perspective (`position: [0, 2.35, 9.6]`, `lookAt: [0, -0.35, -3.8]`, `fov: 42`, `near: 0.1`, `far: 100`) so the table surface, white court lines, net, ball bounce point, and projected ball shadow read unmistakably in 3D.
- **Baked stadium backdrop:** Load a stadium backplate mesh behind the opponent (`z ≈ -24`, matching `goalie-arena.ts` / `jab-arena.ts` pattern; procedural sky/hall shader + generated stadium WebP texture once art pass runs, cached cleanly with `disposed` guards).
- **3D Table & Net:** Crisp dark-blue/teal ITTF-style tabletop (`width ~ 4.8`, `depth ~ 8.6` spanning `z = -1.2` to `-9.8` at `y = -1.65`) with white sidelines, center line, dark frame/legs, and a translucent net mesh at `z = -5.5` that subtly flexes if clipped.
- **Opponent Across the Net:** Articulated rigged character (`rizzquake.glb` reused like `goalie-striker.ts` or clean toy mascot with a miniature opponent paddle attached to its hand bone) standing at `z ≈ -10.5`, visibly moving laterally, winding up, swinging at incoming returns, and celebrating/reacting on points.
- **Player Racket & Direct Hand Coupling:**
  - Placed on the near strike plane (`z ≈ -0.95` to `-1.35`, with subtle forward/back punch extension driven by swing speed so returns feel physical without requiring raw unreliable Z-depth from a monocular webcam).
  - `(x, y)` updated **directly** every frame from the dominant hand's `predict(hand, undefined, 0.10)` mapped across the reachable table width (`[-2.9, +2.9]`) and bounce height (`[-1.4, +1.6]`), plus velocity-driven blade roll/pitch (`toolRoll`) and a pooled 12-point light ribbon (`ribbon()`).
  - **Table-plane alignment shadow / guide tick:** A faint vertical drop shadow/ring directly under the paddle onto `y = tableTop` (`z = -1.15`) so the player always sees exactly where their racket lines up laterally with the table and incoming bounce ring.
- **Corner Live Camera Inset:**
  - Rendered via the repo's existing `<div className="player-inset"><CameraView game="tabletennis" n={1} guide compact /><span>You · live tracking</span></div>` in the standalone prototype shell (identical to `main.tsx:416`), with `CameraView` highlighting the player's tracked shoulders and dominant paddle arm.

### Gameplay & 5 Authored Stages
- **Round structure:** 60-second arcade match (plus optional 12-second unscored **Practice** warm-up, skippable via button like Goalie/Jab).
- **Ball cycle (`waiting` → `windup` → `toPlayer` → `bounce` → `strikeWindow` → `toOpponent` → `pointWon` | `missed`):**
  1. Opponent winds up and feeds/returns toward `(tx, tz)` on the player's half.
  2. Table bounce ring marks `(tx, tz)`; inner ring closes in sync with flight time.
  3. After bouncing on the table, the ball rises through the player's strike zone (`z ≈ -1.15`, `hitWindow ~ 0.35–0.55s` depending on stage/pace).
  4. **Contact & Shot Control:**
     - `sweepContact` checks `[ballPrev, ballNext]` vs `[paddlePrev, paddleNext]` within forgiving `hitRadius` (`~0.85–1.0` world units).
     - Requires `paddleSpeed >= MIN_SWING_SPEED` (must actually move/swing — stationary paddle cannot return!) and `armed === true` (one hit per feed).
     - **Return placement & timing (Wii Sports / Switch Sports learning):**
       - Return target on the opponent's half is steered by paddle offset + horizontal swing velocity (`vx`) + **hit timing within the strike window**: hitting early on the rising bounce produces a sharper cross-court angle and crisper pace; hitting late as the ball drops sends a safer, slower defensive clear; hitting a high bounce at its peak with a brisk stroke triggers **SMASH!** (`+2` + faster return + hit-stop/burst).
       - **Audio contrast (Eleven Table Tennis learning):** Separate crisp table bounce audio from sharp wooden paddle-hit transients + combo pitch (`impactWood_medium` vs `impactWood_heavy` + `hitSound`) so impact weight feels immediate even without physical resistance.
       - Hitting glowing far-table target zones in Stage 3+ adds bonus points; beating the opponent's lateral speed scores **ACE / WINNER!** (`+3`).
       - Streaks multiply points consistently (`+Math.floor(streak / 4)` across HUD, sound pitch, and score).
- **Stages:**
  1. **Forehand Rally** — Steady feeds to dominant forehand wing, bounce rings on, slow speed.
  2. **Wings & Crossovers** — Alternates forehand and backhand feeds cleanly.
  3. **Target Zones** — Wider angles + glowing corner target zones on the far half.
  4. **Lobs & Curve** — Mixes high bouncing smash balls and gentle curve shots (`bend`).
  5. **Rally Pro** — Adaptive opponent chases faster and varies deep/short pace.

### Isolated Modules (Untouched Main Suite Until Phase 4)
- `src/table-tennis-settings.ts` (handedness, pace `Chill`/`Sport`/`Pro`, bounce circles toggle, practice toggle)
- `src/table-tennis-rules.ts` (3D arc, table bounce, swept contact, swing-speed gate, forehand/backhand, opponent AI, miss reasons)
- `src/table-tennis-motion.ts` (dominant-hand sample reader, sequence dedupe, capture-age fence, non-dominant immunity)
- `src/table-tennis-recovery.ts` (non-blocking sustained torso/dominant-hand loss recovery)
- `src/table-tennis-stages.ts` (5 authored stages respecting handedness)
- `src/table-tennis-arena.ts` (baked stadium backdrop, 3D table, net, bounce rings, contact shadow discs, pooled bursts)
- `src/table-tennis-paddle.ts` (left/right 3D paddle, direct `predict()` tracking, forehand/backhand face tilt, 12-pt ribbon, table alignment marker)
- `src/table-tennis-opponent.ts` (animated 3D opponent across the net)
- `src/table-tennis-hud.ts` + `src/table-tennis-hud.css` (cached DOM HUD: score, rally streak, forehand/backhand/smash callouts, miss feedback, compact edge recovery cue)
- `src/games/tabletennis.ts` (`GameModule` adapter + `window.__tabletennis` snapshot/debug)
- `table-tennis-proof.html` + `src/table-tennis-proof.ts` (standalone prototype UI: **Left / Right Handed** ask + raise-hand detector, stage/difficulty/practice selectors, `.player-inset` live camera corner, pause/fullscreen, `render_game_to_text`, `advanceTime`, `?sim` mouse/keyboard support)

---

## 6. Phased Execution & Verification Plan

### Phase 0: Branch & Clean Worktree Setup
1. Create branch `feature/table-tennis-ar` from `origin/master` (`7a32516`) in a clean local worktree:
   `git worktree add "/Users/abhisheksiloiya/.codex/worktrees/table-tennis/AR Games" -b feature/table-tennis-ar origin/master`
2. Run `npm ci` inside that worktree and confirm baseline `npm run check && npm run build` passes before edits.

### Phase 1: TDD Pure Logic (`rules`, `settings`, `motion`, `stages`, `recovery`)
1. Write failing Node tests first:
   - `src/table-tennis-settings.test.ts` (unset vs left/right persistence, normalization, invalid JSON fallback).
   - `src/table-tennis-rules.test.ts` (arc + table bounce, swept contact, stationary-paddle rejection, single contact per feed, mirrored forehand/backhand for left vs. right, Stage 1 forehand bias, opponent chase/Ace, miss classification).
   - `src/table-tennis-motion.test.ts` (left vs. right joint/hand selection, non-dominant dropout ignored, sequence dedupe, stale capture/receipt rejection, pause/fullscreen reset).
   - `src/table-tennis-stages.test.ts` (5 stages, handedness feed mirroring).
2. Implement pure modules until all tests, `npm run check`, and `tsc` pass.

### Phase 2: PlayCanvas Scene, Responsive Paddle & Standalone Prototype
1. Implement `table-tennis-arena.ts`, `table-tennis-paddle.ts`, `table-tennis-opponent.ts`, `table-tennis-hud.ts`, and `src/games/tabletennis.ts`.
2. Build `table-tennis-proof.html` + `src/table-tennis-proof.ts` with:
   - Explicit **"Left-handed or Right-handed?"** prompt (1-tap buttons + raise-hand gesture selector).
   - Corner `.player-inset` live camera preview (`CameraView` compact + `guide`).
   - Stage 1–5, Pace (`Chill`/`Sport`/`Pro`), Target Rings, Practice toggle, `?sim` mouse/keyboard control, pause/fullscreen, and `render_game_to_text` / `advanceTime`.
3. Keep `MOON_GAME_IDS` (`src/moon-catalog.ts`) and `src/moon-catalog.test.ts` completely untouched.

### Phase 3: Automated Playwright Suite & Real Hardware Feasibility Gate
1. **Playwright browser suite (`tools/test-table-tennis.mjs`):**
   - Test Left-handed and Right-handed selection (both tap and raise-hand gesture, plus persistence across reload).
   - Verify Left-handed mode tracks `hands[0]` and ignores `hands[1]`, and Right-handed tracks `hands[1]` and ignores `hands[0]`.
   - Verify stationary paddle earns `0` hits; swept swing scores returns, Smashes, and Aces; early/late misses produce explainable cues.
   - Verify non-dominant hand loss does not interrupt rallies; sustained dominant/torso loss pauses cleanly with compact edge cue and resumes without phantom swings.
   - Verify fullscreen/pause time rebasing, `.player-inset` framing at `1280×720` and `640×360`, `prefers-reduced-motion`, and clean unmount with zero console/page errors.
2. **Real Hardware Feasibility Gate (MacBook + Tablet/TV):**
   - Measure 20 deliberate returns + intentional misses for both left- and right-handed setups (`>= 80%` valid hits recognized, `<= 1/20` false returns, comfortable 5-shot rally, `>= 30 fps` warm tablet pacing, and snappy racket tracking).
   - Tune `MIN_SWING_SPEED`, `hitRadius`, `reachX`, and `predict` lead cap based on real camera feel before deciding to promote.

### Phase 4: Integration Into Main MOON Suite (Separate Step After Approval)
Only once the standalone prototype passes playtesting and you approve adding it to the main suite:
1. Register `'tabletennis'` in `src/moon-catalog.ts`, `src/main.tsx` (`LEGACY_GAMES`, lazy `Play`, `TableTennisOptions` in `SessionDetails`, `render_game_to_text`), `src/calibration.ts` (`upper`), `src/meta.ts` (`STAGES`, `STARS`, `BADGES`), and `src/audio.ts`.
2. Decide whether MOON expands to 7 games (updating `moon-catalog.test.ts` and "Select Six" copy) or swaps a slot, generate matching stadium/card art under `public/assets/moon/tabletennis/` & `cards/` with credits, and run full regression (`npm run check`, `npm run build`, `test-player-setup.mjs`, `test-production-preservation.mjs`, `test-table-tennis.mjs`).
