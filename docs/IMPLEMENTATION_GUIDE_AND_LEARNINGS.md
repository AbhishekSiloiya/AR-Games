# AR Games (MOON) — Implementation Guide & Learnings

**Central reference** consolidating everything built, measured, fixed, and learned from **2026-12-21 through 2026-12-24** (`ae299a0` → `a28dc8d`). Keep this file updated as new phases, games, or UX passes ship.

- **Live site:** `https://ar-games-gamma.vercel.app/` (deploys from `origin/master`)
- **Repo:** `https://github.com/AbhishekSiloiya/AR-Games.git` *(default branch is `origin/master`, not `main`)*
- **Related deep-dive docs:**
  - Phased metrics & exit gates: [`docs/QUALITY_CHECKLIST.md`](./QUALITY_CHECKLIST.md)
  - 4-sport reusable framework playbook: [`docs/RACKET_SPORT_FRAMEWORK_GUIDE.md`](./RACKET_SPORT_FRAMEWORK_GUIDE.md)
  - Chronological engineering log: [`progress.md`](../progress.md)
  - Isolated Racket Games V2 docs: [`docs/racket-games/README.md`](./racket-games/README.md)

---

## 1. Summary of Work (Last 3 Days: 2026-12-21 → 2026-12-24)

| Date | Area | Commit | Key Outcome |
| --- | --- | --- | --- |
| Dec 21 | Table Tennis Stability | `ae299a0` | Eliminated paddle flicker, stale-frame sawtooth & tablet bloom pop; added `scene.postFx?.(false)` hook |
| Dec 23 | Phase 0 — Baseline | `651d0e1` | Fixed stale quick-crew E2E assertion; added `tools/capture-baseline.mjs` & `docs/QUALITY_CHECKLIST.md` |
| Dec 23 | Racket Games V2 | `7119a3f` → `0a5a813` | Created isolated Racket Games catalog + Table Tennis V2 foundation (`air-racket-games.vercel.app`) |
| Dec 23 | Phase 1 — Performance | `2f13930` | Jack Attack draw calls **`181 → 78` (`-56.9%`)**, worst spike **`350 → 17.6 ms` (`-95%`)**, `0` dropped frames, `?perf=1` HUD |
| Dec 23 | Phase 2 — Juice & Audio | `aa9df05` | `JUICE_CUE_TABLE` (13 actions), 8-voice SFX priority cap, `prefers-reduced-motion`, `0` orphan nodes across 3 rounds |
| Dec 23 | Phase 3 — HUD & Contrast | `88e9fcb` | Table Tennis score contrast **`2.62 → 6.47:1`**, portrait (`≤ 520px`) HUD fixes (**`69.8% → 96.0%`** clear), `0` blur |
| Dec 23 | Phase 4 — Characters | `ea682ce` | `CHARACTER_BUDGET` GLB guardrails, Rizzquake sole grounding (`0.000 m`), 3-point lighting **3D Character Studio** (`57–62 ms` load) |
| Dec 23 | Phase 5 — Framework | `cc4aed0`, `0c5c4b2` | Shared 4-sport contract (**72–78%** reuse), `createSweptContactGate()`, full release gate PASS, framework guide |
| Dec 24 | Home Deck Redesign | `516cc47`, `36035ee` | No-scroll horizontal showcase deck (`607 × 536 px` cards at `1440×900`), `48 px` category tabs, integrated chevrons, thick grab rail, Side Quests drawer |
| Dec 24 | Hand Navigation & Guide | `a28dc8d` | Fixed cursor smoothing sign bug, added `Wide` living-room edge reach, direct grab-rail sliding + fist grip lock, **`✋ Hand guide`** modal (`0.6s–1.5s` hover presets + reach toggle) |

**Rollback SHAs:**
- Pre-Hand-Nav: `36035ee`
- Pre-Home-Deck: `0c5c4b2`
- Pre-Phase-5: `ea682ce`
- Pre-Phase-1: `651d0e1`

---

## 2. Implementation Guide (Where Things Live)

### A. Rendering & Frame Pacing (`src/engine.ts`)
- **Disable heavy post-FX on fast reaction games:** call `scene.postFx?.(false)` (used in `tabletennis.ts`, `jacks.ts`, `goalie.ts`, `jab.ts`, `slice.ts`) to drop the 5-pass `CameraFrame` bloom/vignette overhead.
- **Batch static & voxel geometry:** use `mergeBoxes()`, `mergeColoredBoxes()`, and `vertexColorMaterial()` so multi-part props/enemies render in **1 draw call** instead of 6–9.
- **Dirty-check material/mesh writes:** cache `lastMesh` / `lastMat` before calling `tint()` or swapping materials each frame.
- **Live tablet → TV diagnostics:** append `?perf=1` to any URL (or run `localStorage.setItem('moon.perf','1')`) for an on-screen `fps · avg/max ms · dc · grade · late · downgrades` overlay.

### B. Juice, VFX & Audio Priority (`src/sport-juice.ts`, `src/audio-voices.ts`, `src/audio.ts`)
- **Single cue source of truth:** `JUICE_CUE_TABLE` defines trigger, duration, visual meaning, `particleCap`, `audioPriority`, and `reducedMotionFallback` for all 13 actions.
- **8-voice SFX cap & preemption:** `MAX_SFX_VOICES = 8` with priority `low < normal < high < critical` prevents rapid pickup ticks from drowning damage/hit/point-won cues.
- **Reduced motion:** `prefers-reduced-motion: reduce` disables shake, flashes, hit-stop, projectile trails, and heavy bursts while preserving crisp score/hit state updates.
- **Round teardown hygiene:** always clear `bursts.clear()`, hit-stop timers, and call `stopAllSfx()` on pause/end so repeated rounds stay at `0` orphan nodes and `0` lingering audio voices.

### C. HUD Readability & Responsive Rules (`src/*-hud.css`)
- **Zero `backdrop-filter: blur()`** on active gameplay overlays (costs GPU on older Android tablets and hurts legibility during fast motion).
- **Empty overlays must be click-through** (`pointer-events: none` on full-screen HUD wrappers).
- **Contrast floor:** minimum **`4.5:1`** WCAG contrast on every background (dark space, bright daylight hall, busy particle overdrive).
- **Center playfield:** keep **`≥ 75%`** of center clear across `1440×900`, `1024×768`, `640×360`, and `375×812`. Add `@media (max-width: 520px)` compact rules for portrait phones.

### D. Character Pipeline & 3D Studio (`src/character-registry.ts`, `src/character-actor.ts`, `src/character-proof.ts`, `src/player-picker.tsx`)
- **GLB contract (`CHARACTER_BUDGET`):** `≤ 5 MB`, `≤ 30k` tris target for new exports (legacy GLBs locked against regression via `retopoCeiling`), 16 required humanoid bones, 9 contract sockets, `≥ 6` verified clips, sole grounding within `±0.01 m` (normalized via `groundOffsetY`, e.g. Rizzquake `+0.0305 m`).
- **Picker vs. Studio state:** always separate **`selectedId`** (previewing) from **`confirmedId`** (equipped) — show `Preview · 3D` vs `Equipped · 3D` and an explicit `Equip <Name> ↗` button.
- **3D Studio setup:** warm key / cool fill / grazing rim 3-point lighting, pedestal + contact shadow, drag-spin yielding cleanly from the current angle.

### E. Reusable 4-Sport Framework (`src/sport-contract.ts`, `src/sport-input.ts`, `src/sport-physics.ts`, `src/sport-progression.ts`)
- Shared reuse is **72–78%** across Table Tennis (`78%`), Tennis (`76%`), Badminton (`74%`), and Mini-Golf (`72%`).
- Always use `createSweptContactGate()` so a fast swing overlapping a ball across 2–3 frames registers **exactly once**.
- Full step-by-step recipe for adding Tennis, Badminton, or Mini-Golf: [`docs/RACKET_SPORT_FRAMEWORK_GUIDE.md`](./RACKET_SPORT_FRAMEWORK_GUIDE.md).

### F. Home Page Horizontal Game Deck (`src/game-deck.tsx`, `src/moon.css`, `src/main.tsx`)
- **No-scroll viewport fit:** header + category tabs + huge showcase cards + thick grab rail + compact footer all fit inside `100dvh` on desktop/tablet.
- **Category tabs:** `All`, `Sports`, `Action`, `Dance & Pose` (`48 px` tall). When all filtered cards fit, the grab rail hides cleanly and shows `"All matching games shown"`.
- **Direct scrolling:** 3 ways to browse — integrated `Prev`/`Next` chevrons, direct drag on the cards track, or scrubbing the **`48 px` thick grab rail** (mouse, touch, keyboard arrows, or hand!).
- **Compact Side Quests:** tucked into the bottom-right toggle drawer so quests stay accessible without pushing cards down.
- **E2E selector contract:** keep `.moon-crew-status` on the crew readout pill (`tools/test-table-tennis.mjs` asserts on it).

### G. Hand Navigation, Grab Rail & Gesture Guide (`src/menu-selection.ts`, `src/hand-cursor.tsx`, `src/gesture-guide.tsx`, `src/gesture-guide.css`)
- **Settings persistence (`localStorage` key `moon.menu.v1`):**
  - `holdMs`: `600` (`Fast`), `900` (`Quick`), `1200` (`Balanced`, default), `1500` (`Steady`)
  - `reach`: `'wide'` (default, easy edges) | `'standard'` (raw `[-1, +1]`)
- **Wide edge mapping (`menuHandPoint`):** maps comfortable living-room reach (`x ∈ [-0.66, +0.66]`, `y ∈ [-0.54, +0.72]`) across `[0, width-1] × [0, height-1]` so top tabs, side buttons, and bottom rail are easy without stepping off-camera.
- **Bottom rail sliding (`data-hand-slider="true"`):**
  - Open hand inside the rail (`padY: 26` enter / `44` stay, `padX: 36`) dispatches `moon-hand-scrub` with `railRatioFromX(..., edgeSnap = 0.05)` so `0%` and `100%` edges snap effortlessly.
  - Closing into a **fist** widens `padY` to `82 px` and displays **`Fist grip · sliding ↔`**.
  - On exit, `moon-hand-scrub-end` removes `.scrubbing` so scroll-snap settles smoothly.
- **On-demand fist worker:** `HandCursor` automatically enables `grip.want = true; grip.hand = 1;` while the bottom bar or `.moon-gesture-guide` modal is open, and disables it once entering gameplay.
- **`✋ Hand guide` modal:** masthead button opens live hand status pill (`Raise right hand` / `Right hand · Open` / `Right hand · FIST`), 4 concise gesture cards, hover-time presets, and edge-reach toggle. Changes apply live immediately.
- **Mouse/touch coexistence:** `pointerdown` / `keydown` pauses hand hover for `750 ms` so mouse, touch, keyboard, and hand never fight each other.

---

## 3. Hard-Won Learnings & Pitfalls (Check Before Building!)

1. **Always check the sign inside `Math.exp(-dt * k)` for smoothing!**
   - *Bug hit (`hand-cursor.tsx`):* `1 - Math.exp(+dt * 12)` produced a negative lerp factor, shooting the hand cursor *away* from the player's hand and past screen edges.
   - *Fix:* `1 - Math.exp(-Math.min(ms, 50) / 1000 * 12)`. Any positive divergence in a cursor/camera test is a sign bug first.
2. **Don't assume a background worker flag is enabled across screens.**
   - *Bug hit:* `grip.want` was only turned on inside `TrackingView` (`src/main.tsx`), so fist detection silently stayed dead on the Home page and inside `GestureGuide`.
   - *Fix:* Have the owning overlay (`HandCursor`) manage `grip.want` with a `gripOwned` flag so it turns on when a slider/guide is mounted and cleanly turns off when leaving for gameplay.
3. **Turn off `scroll-behavior: smooth` and `scroll-snap-type` while scrubbing.**
   - *Bug hit:* Continuous hand or mouse rail dragging fought `.moon-deck-track`'s CSS snap/smooth rules and jittered or snapped back.
   - *Fix:* Add `.dragging` / `.scrubbing` (`scroll-behavior: auto; scroll-snap-type: none;`) during active pointer/hand drag and remove it on release.
4. **Raw `[-1, +1]` wrist coordinates fail real living-room edges.**
   - Players hit the edge of the camera frustum before reaching corner UI buttons. Mapping `[-0.66, +0.66]` horizontally and `[-0.54, +0.72]` vertically with a small `edgeSnap` (`0.05`) makes edge UI feel effortless.
5. **Kill bloom/post-FX before micro-optimizing meshes.**
   - Removing 5-pass `CameraFrame` bloom alone eliminated Jack Attack's **`350 ms` frame spike**. Merging static/enemy box parts cut draw calls **`181 → 78`**. Always benchmark draw calls + worst frame spike (`p99` / `worst`) before guessing.
6. **Prevent double-hits at the contract layer, not ad-hoc cooldowns.**
   - Use `createSweptContactGate()` keyed by `(swingId, ballId)` so high-speed sweeps across multiple frames trigger exactly once and cleanly reset between points.
7. **Always test HUD contrast on bright scenes, not just dark themes.**
   - Dark-background colors looked fine in Jack Attack (`7.73:1`) while Table Tennis daylight cards dropped to `2.62:1` until darkened (`#b81251` / `#0d56b8` → `6.47:1`).
8. **Unit tests for dwell timers need an initialization frame.**
   - In `stepMenuHold`, frame 1 records the `anchor` without accumulating `ms`. Always feed 1 init frame before looping `ms` steps in tests.
9. **Playwright synthetic-camera tests must paint frames onto the fake canvas.**
   - `canvas.captureStream(30)` stalls before `loadedmetadata` if nothing is drawn. Always call `drawFrame()` on a `setInterval` (`~33 ms`) in headless camera fixtures.
10. **Keep `output/` and `tools/__pycache__/` out of git commits.**
    - Stage explicit source files with `git add <files>`, verify `git status -sb`, and push to **`origin/master`** (`git push origin HEAD:master`).

---

## 4. Standard Verification & Release Gate

Run in order before pushing meaningful changes:

```bash
# 1. Unit tests + TypeScript + production bundle
npm run check && npm run build

# 2. Full Table Tennis + Main Hub 7-Game E2E suite
# (Set AR_PLAYWRIGHT_MODULE if using a local Playwright shim)
node tools/test-table-tennis.mjs

# 3. Performance & regression checks (when touching render/HUD/characters)
node tools/capture-baseline.mjs
node tools/verify-phase2.mjs
node tools/verify-phase3.mjs
node tools/verify-phase4.mjs
```

---

## 5. Open Follow-Ups (Backlog)

- **Hardware sign-off:** Real **tablet → TV (USB-C → HDMI + Game Mode)** sofa-distance playtest using `?perf=1` (record `fps`, `pace.late`, `pace.downgrades`, and comfort rating out of 10).
- **Character retopology queue:** Legacy GLBs pass size (`≤ 5 MB`) and animation/socket contracts but exceed the `30k` tri target (`Rizzquake 61.6k`, `Kip 39.3k`, `Sway 46.7k`). Queue for Blender decimation when convenient.
- **Next sport build:** Pick **Tennis**, **Badminton**, or **Mini-Golf** and scaffold directly on [`src/sport-contract.ts`](../src/sport-contract.ts) following [`docs/RACKET_SPORT_FRAMEWORK_GUIDE.md`](./RACKET_SPORT_FRAMEWORK_GUIDE.md).
- **Physical-racket detection (optional future):** Planned in [`docs/racket-games/RACKET-DETECTION.md`](./racket-games/RACKET-DETECTION.md); current live builds use camera hand tracking.
