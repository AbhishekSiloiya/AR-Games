# AR Games — Quality & Optimization Checklist

Phased roadmap adapted for **PlayCanvas + MediaPipe + Vercel**, informed by patterns from [`MengTo/Skills/game-development`](https://github.com/MengTo/Skills/tree/main/agent-skills/game-development). Every phase must be measured against the **Phase 0 Baseline** before advancing.

---

## Phase 0 — Baseline & Repeatable Benchmark (`DONE`)

- [x] Fix stale quick-crew assertion in `tools/test-table-tennis.mjs` (`nth(3)` → `nth(0)` for Rizzquake) so the full E2E suite exits `0`.
- [x] Create deterministic benchmark runner `tools/capture-baseline.mjs` covering **Jack Attack · Stage 2 Pro** and **Table Tennis · Stage 2** (`1440×900`, Headless Chromium + SwiftShader).
- [x] Record JS bundle sizes from `dist/assets/*.js`.
- [ ] Optional manual input: add real **tablet → TV (wired USB-C → HDMI + Game Mode)** `pace.lastRound` + sofa-distance rating (`1–10`) below when next tested.

### Phase 0 Baseline (2026-12-23 · `ae299a0`)

**Environment:** Headless Chromium + SwiftShader (`1440×900`, render buffer `1280×720`).  
**Raw JSON:** `output/benchmarks/baseline/baseline.json` (gitignored scratch output; regenerate anytime with `node tools/capture-baseline.mjs`).

| Metric | Jack Attack (Stage 2 Pro) | Table Tennis (Stage 2) | Note |
| --- | ---: | ---: | --- |
| Frames sampled (4.5s) | 208 | 215 | — |
| `p50` frame time | 16.7 ms | 16.7 ms | 60fps median |
| `p95` frame time | 33.4 ms | 33.4 ms | Boundary of 30/60fps |
| `p99` frame time | 33.8 ms | 33.4 ms | — |
| `worst` frame spike | **350.0 ms** | **34.2 ms** | Phase 1 target! |
| Dropped frames (`> 34ms`) | 3 (1.4%) | 2 (0.9%) | Target: 0 |
| Draw calls | **181** | **36** | 5× higher in Jack Attack |
| Console / page errors | 0 | 0 | Clean |

**Production JS Bundle Baseline (`dist/assets/`):**
- Total JS: **2,264,903 bytes (~2.26 MB)**
- `engine-DDdl3_lD.js`: `1,288,896 B`
- `stage-Buw3CxRG.js`: `200,390 B`
- `vision_bundle-mqqRPmTO.js`: `134,638 B`
- `main-DgYnqSU9.js`: `78,421 B`
- `tabletennis-BCalaawi.js`: `42,642 B`
- `jacks-DR5wU66C.js`: `41,982 B`
- `tabletennis-CcXCjjS0.js`: `12,851 B`

---

## Phase 1 — Tablet → TV Frame Pacing & Render Stability (`NEXT`)
*Patterns: `optimize-threejs-games`*

- [ ] Eliminate Jack Attack's **350 ms worst-frame spike** (investigate `CameraFrame` bloom/vignette toggle vs `scene.postFx?.(false)` and shader/entity warm-up).
- [ ] Cut Jack Attack draw calls from **181** toward **≤ 60–90** (share/merge static voxel sub-meshes or toggle offscreen/inactive pooled children cleanly).
- [ ] Audit `scene.postFx?.(false)` on fast reaction games (Goalie, Jab, Slice). Already applied to Table Tennis (`ae299a0`).
- [ ] Ensure every per-frame `tint()` / material write is dirty-checked and every `slerp` uses `dt`-based exponential smoothing.
- [ ] Add a lightweight on-screen perf toggle/readout in Settings for real tablet → TV testing.

**Quantitative Exit Gate**
| Metric | Target vs Phase 0 |
| --- | --- |
| Jack Attack `worst` frame | **≤ 50 ms** (down from `350 ms`) |
| Jack Attack draw calls | **≤ 90** (≥ 50% drop from `181`) |
| `over34ms` dropped frames | **0–1** (`< 0.5%`) in both scenes |
| Mid-round shader compiles (`pace.late`) | **0** |
| Mid-rally quality downgrades (`pace.downgrades`) | **0** |

---

## Phase 2 — Juice, VFX & Audio Priority Hierarchy
*Patterns: `create-game-vfx` + `build-game-audio-feedback`*

- [ ] Document one cue table inside `src/sport-juice.ts` (*trigger, duration, visual meaning, particle cap, audio priority, reduced-motion fallback*).
- [ ] Add simultaneous voice capping (`≤ 6–8`) & priority rules so critical cues (*hit, damage, low power, point won*) never drown under rapid pickup/coin ticks.
- [ ] Verify `prefers-reduced-motion: reduce` disables shake, trails, and heavy bursts while keeping hit/score/heart state changes crisp.
- [ ] Confirm pause/resume/end clears all active particles, hit-stop timers, and lingering audio.

**Quantitative Exit Gate**
- Peak Boss + Nova barrage `p99` spike **≤ +4 ms**
- Simultaneous audio voices **≤ 8**, `0` clipping/errors
- `0` orphaned scene nodes after 3 consecutive rounds

---

## Phase 3 — HUD Readability & Cross-Game UI Consistency
*Patterns: `design-glass-game-hud`*

- [ ] Test active game HUDs across **3 live backgrounds**: dark space (Jack Attack), bright daylight hall (Table Tennis), and busy motion/particles.
- [ ] Keep empty overlay areas click-through and avoid `backdrop-filter: blur()` on gameplay layers.
- [ ] Reuse the decluttered Jack Attack pattern everywhere: separate Vitals (big hearts), Power/Charge, and brief event toasts — no permanent tutorial boxes during active play.
- [ ] Verify responsive viewports: `1440×900`, `1024×768` (tablet), `640×360` (mobile landscape), `375×812` (portrait).

**Quantitative Exit Gate**
- **≥ 75%** unobstructed center playfield during normal combat/play
- `scrollWidth <= innerWidth` on all 4 viewports
- Text contrast **≥ 4.5:1** without backdrop blur

---

## Phase 4 — Fresh Character Pipeline & Home Page Character Hub
*Patterns: `character-turnaround-sheet` + `image-to-rigged-character` + `build-3d-character-selector`*

- [ ] Standardize one character contract: ID, role, turnaround sheet (front + back), retopo budget (`≤ 30k` tris before rigging), texture *before* rig, clip count check before GLB export, soles grounded at `y = 0`.
- [ ] Build Home Page Character Selector with 3-point lighting (warm key, cool fill, grazing rim), floor contact shadow, off-axis framing, drag/hand rotation yielding from current angle, and separate `selectedId` vs `confirmedId`.
- [ ] Extend `src/character-registry.test.ts` to assert GLB size, triangle budget, bone names, clip count, and hip grounding.

**Quantitative Exit Gate**
- GLB size **≤ 3–5 MB** per character, runtime **≤ 30k tris**
- First rendered idle pose **≤ 1.5s** desktop / **≤ 3s** cached tablet
- Soles within **±0.01m** of floor; `0` missing clips or UI overlap

---

## Phase 5 — Reusable Racket Sport Contract & Release Proof
*Patterns: `design-action-combat` + `ship-web-games`*

- [ ] Lock one shared contract for **Table Tennis → Tennis → Badminton → Mini-Golf**: *startup / active / recovery windows, once-only swept contact ID, spin/physics profile, HUD vitals/power slots*.
- [ ] Formalize release gate for every push to `master`:
  1. `npm run check && npm run build`
  2. Full Playwright suites (`tools/test-table-tennis.mjs` + `tools/capture-baseline.mjs`)
  3. Commit + push exact SHA
  4. Live smoke check on `https://ar-games-gamma.vercel.app/` (load, camera ready, 1 interaction, save/reload, `0` console errors)
  5. Record rollback commit SHA

**Quantitative Exit Gate**
- `100%` pass rate across unit, TS, and E2E suites (`0` stale copy checks)
- `0` live console/page/404 errors on Vercel
- **≥ 70%** shared input, physics, juice & HUD reuse on next sport
- Live sofa-distance playtest rating **≥ 9.5 / 10**
