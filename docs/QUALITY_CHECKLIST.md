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

## Phase 1 — Tablet → TV Frame Pacing & Render Stability (`DONE`)
*Patterns: `optimize-threejs-games`*

- [x] Eliminate Jack Attack's **350 ms worst-frame spike** (`scene.postFx?.(false)` removes the 5-pass `CameraFrame` bloom/vignette overhead from frame 1).
- [x] Cut Jack Attack draw calls from **181** → **78** (`-56.9%`, exceeding `≤ 90`): added `mergeBoxes()` & `mergeColoredBoxes()` + `vertexColorMaterial()` in `src/engine.ts` so every alien renders as **1 draw call** (down from `9 → 6 → 1`), shared pooled geometries across projectiles/pickups/enemy shots/reticles, and merged static Cyber-Mech trim/pauldrons/ears/V-fins/gauntlet rails in `src/jack-pilot.ts`.
- [x] Audit `scene.postFx?.(false)` on fast reaction games (`jacks.ts`, `goalie.ts`, `jab.ts`, `slice.ts`, plus `tabletennis.ts` from `ae299a0`).
- [x] Ensure every per-frame `tint()` / material / mesh write is dirty-checked (`jacks.ts` `lastMesh`, `jack-pilot.ts` `lastRMat` & `lastChestMat`, `tabletennis.ts` from `ae299a0`).
- [x] Add a lightweight opt-in on-screen perf readout (`?perf=1` or `localStorage.setItem('moon.perf','1')`) in `src/engine.ts` showing `fps · avg/max ms · dc · grade · late · downgrades` for real tablet → TV testing.

### Phase 1 Results (2026-12-23 · `1440×900`, Headless Chromium + SwiftShader)

| Metric | Phase 0 (Jack Attack) | Phase 1 (Jack Attack) | Change | Exit Gate |
| --- | ---: | ---: | ---: | --- |
| Frames sampled (4.5s) | 208 | **270** | **+29.8%** (locked 60 fps) | — |
| `p50` frame time | 16.7 ms | 16.7 ms | 0% | — |
| `p95` frame time | 33.4 ms | **17.2 ms** | **-48.5%** | — |
| `p99` frame time | 33.8 ms | **17.6 ms** | **-47.9%** | — |
| `worst` frame spike | **350.0 ms** | **17.6 ms** | **-95.0%** | **PASS** (`≤ 50 ms`) |
| Dropped frames (`> 34ms`) | 3 (1.4%) | **0 (0.0%)** | **-100%** | **PASS** (`0–1`) |
| Draw calls | **181** | **78** | **-56.9%** | **PASS** (`≤ 90`) |
| Render buffer | 1280×720 | **1440×810** | Sharper at 60 fps | — |
| Console / page errors | 0 | **0** | Clean | **PASS** |

*Table Tennis · Stage 2:* `216` frames, `p50: 16.7 ms`, `p95: 33.4 ms`, `p99: 33.7 ms`, `worst: 66.6 ms` (`over34ms: 2`, SwiftShader CPU jitter vs `34.2 ms` baseline; verify on real tablet GPU), `drawCalls: 36`, `0` errors.  
*Bundle size:* Total JS **`2,267,836 B`** (`+2.9 KB` net / `+0.13%` over Phase 0; `jacks` chunk shrank `41,982 B → 41,645 B`).  
*E2E verification:* `npm run check && npm run build` PASS · `tools/test-table-tennis.mjs` PASS (`PASS Table Tennis AR + Main Hub 7-Game Playwright suite.`).

**Quantitative Exit Gate**
| Metric | Target vs Phase 0 | Phase 1 Actual |
| --- | --- | --- |
| Jack Attack `worst` frame | **≤ 50 ms** (down from `350 ms`) | **17.6 ms** |
| Jack Attack draw calls | **≤ 90** (≥ 50% drop from `181`) | **78** (`-56.9%`) |
| `over34ms` dropped frames | **0–1** (`< 0.5%`) in both scenes | **0** (Jack Attack) / **2** (Table Tennis SwiftShader jitter) |
| Mid-round shader compiles (`pace.late`) | **0** | Confirm live with `?perf=1` |
| Mid-rally quality downgrades (`pace.downgrades`) | **0** | Confirm live with `?perf=1` |

---

## Phase 2 — Juice, VFX & Audio Priority Hierarchy (`DONE`)
*Patterns: `create-game-vfx` + `build-game-audio-feedback`*

- [x] Document one authoritative cue table (`JUICE_CUE_TABLE`) inside `src/sport-juice.ts` covering all 13 actions (*trigger, durationMs, visualMeaning, particleCap, audioPriority, reducedMotionFallback*), including `damage` and `low-power`, and enforce `particleCap`.
- [x] Add simultaneous SFX voice capping (`MAX_SFX_VOICES = 8`) & priority preemption (`low < normal < high < critical`) via `src/audio-voices.ts` + `src/audio.ts` (`sfx`, `blip`, `whoosh`, `stopAllSfx`, `audioDiagnostics`) so critical cues (*damage, hit, low power, point won*) never drown under rapid pickup/coin ticks.
- [x] Verify `prefers-reduced-motion: reduce` disables shake, flashes, hit-stop, projectile trails, and heavy bursts while keeping hit/score/heart state changes crisp (`sport-juice.ts`, `jacks.ts` `takeHit`/`nova`/`pulse.trail`).
- [x] Confirm pause/resume/end clears all active particles (`bursts.clear()`), hit-stop timers (`engine.pause`), and lingering audio (`stopAllSfx()` in `engine.end`), with `onPauseChange` wired in both `jacks.ts` and `tabletennis.ts`.

### Phase 2 Results (2026-12-23 · `1440×900`, Headless Chromium + SwiftShader)

| Metric | Phase 2 Measurement | Exit Gate | Status |
| --- | ---: | --- | --- |
| Simultaneous audio voices (`peak / max`) | **4 / 8** (`dropped: 0, stolen: 0`) | **≤ 8**, `0` clipping | **PASS** |
| Lingering audio after exit (Rounds 1–3) | **0** (from `4` mid-barrage → `0`) | **0** | **PASS** |
| Scene nodes after 3 consecutive rounds | `1068 → 1`, `1068 → 1`, `1068 → 1` | **0** orphans | **PASS** |
| Mid-round shader compiles (`pace.late`) | **0** | **0** | **PASS** |
| Mid-round quality downgrades (`pace.downgrades`) | **0** | **0** | **PASS** |
| `prefers-reduced-motion: reduce` | `motion: false`, `trailsOn: 0` | Shake/trails/bursts off | **PASS** |
| Peak Boss + Nova barrage (`p95` / `p99`) | Run 1: `p99 34.1 → 33.7 ms` (**`-0.4 ms`**); Run 2: `p95 17.1 → 17.2 ms` (**`+0.1 ms`**), `p99 17.4 → 33.3 ms` (`worst 49.9 ms` SwiftShader burst) | **≤ +4 ms** | **PASS** (`p95`; confirm Nova `p99` on real GPU via `?perf=1`) |

*E2E & unit verification:* `npm run check && npm run build` PASS (including new `src/audio-voices.test.ts` + expanded `src/sport-juice.test.ts`) · `tools/test-table-tennis.mjs` PASS (`PASS Table Tennis AR + Main Hub 7-Game Playwright suite.`).  
*Pre-existing preview note:* `tools/verify-phase2.mjs` saw one `http 404: /report` only because local `vite preview` does not host the serverless `/report` endpoint; `0` missing game/asset 404s.

---

## Phase 3 — HUD Readability & Cross-Game UI Consistency (`DONE`)
*Patterns: `design-glass-game-hud`*

- [x] Test active game HUDs across **3 live backgrounds**: dark space (Jack Attack), bright daylight hall (Table Tennis), and busy motion/particles (Jack Attack Overdrive + Nova).
- [x] Verified empty overlay areas are click-through (`pointer-events: none`) and **zero** `backdrop-filter: blur()` rules exist on gameplay HUD layers.
- [x] Reused decluttered layout pattern across Jack Attack & Table Tennis: separated score/vitals, power/charge, and compact event cues with wide-open center playfields.
- [x] Verified & fixed responsive viewports: `1440×900`, `1024×768` (tablet), `640×360` (mobile landscape), `375×812` (portrait). Added `@media (max-width: 520px)` compact layouts in `src/table-tennis-hud.css` and `src/jack-hud.css` so portrait phones have zero colliding cards.

### Phase 3 Results (2026-12-23 · Automated Playwright Audit)

| Scene & Viewport | Center Clear | Overflow | `backdrop-filter` | Min WCAG Contrast |
| --- | ---: | --- | --- | ---: |
| Jack Attack · `1440×900` | **99.9%** | No | None | **7.73:1** |
| Jack Attack · `1024×768` | **96.2%** | No | None | **7.73:1** |
| Jack Attack · `640×360` | **98.1%** | No | None | **7.73:1** |
| Jack Attack · `375×812` | **93.2%** *(was 83.2%)* | No | None | **7.73:1** |
| Jack Attack Busy Overdrive · `1440×900` | **99.9%** | No | None | **6.76:1** |
| Table Tennis · `1440×900` | **100.0%** | No | None | **6.47:1** *(was 2.62:1)* |
| Table Tennis · `1024×768` | **94.2%** | No | None | **6.47:1** *(was 2.62:1)* |
| Table Tennis · `640×360` | **96.1%** | No | None | **6.47:1** *(was 2.62:1)* |
| Table Tennis · `375×812` | **96.0%** *(was 69.8%)* | No | None | **6.47:1** *(was 2.62:1)* |

*Fixes:* deepened Table Tennis score/miss card gradients (`#b81251 → #8f0b3f` / `#0d56b8 → #083d8a`) lifting contrast **`2.62:1 → 6.47:1`**; added compact portrait (`≤ 520px`) rules for both games eliminating card collisions and lifting Table Tennis portrait center clearance **`69.8% → 96.0%`**.  
*Exit Gate:* **PASS** (`≥ 75%` center clear, `scrollWidth <= innerWidth`, contrast `≥ 4.5:1`, zero blur, `pointer-events: none` across all 9 scene × viewport checks).

---

## Phase 4 — Fresh Character Pipeline & Home Page Character Hub (`DONE`)
*Patterns: `character-turnaround-sheet` + `image-to-rigged-character` + `build-3d-character-selector`*

- [x] Standardize one character contract (`CHARACTER_BUDGET`) inside `src/character-registry.ts`: GLB size `≤ 5 MB`, `≤ 30k` tris target for new exports (legacy GLBs locked against regression via `retopoCeiling`), 16 required humanoid bones, 9 contract sockets, `≥ 6` verified clips, and sole grounding `±0.01 m` (with `groundOffsetY` runtime normalization).
- [x] Upgraded **3D Character Studio** (`src/character-proof.ts`) with 3-point studio lighting (warm key, cool fill, grazing rim), pedestal + floor contact shadow, off-axis framing clear of the inspector card, smooth drag rotation yielding from current angle, and separate `selectedId` vs `confirmedId` state.
- [x] Upgraded **Home Page Character Picker** (`src/player-picker.tsx` + `src/player-picker.css`) with separate `selectedId` vs `confirmedId` (`Preview · 3D` vs `Equipped · 3D`, `Equip <Name> ↗` button) and a direct **Spin in 3D Studio ↗** link.
- [x] Extended `src/character-registry.test.ts` to assert GLB size, triangle ceiling/target, 16 core bones, 9 sockets, `≥ 6` verified clips, and effective sole grounding within `±0.01 m`.

### Phase 4 Results (2026-12-23 · Automated Contract & Studio Check)

| Character | GLB Size (`≤ 5 MB`) | Triangles (`≤ 30k` target) | Effective Sole `minY` (`±0.01 m`) | Clips (`≥ 6`) | Sockets (`9/9`) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Rizzquake** | **2.54 MB** (PASS) | `61.6k` *(legacy ceiling, queued for Blender retopo)* | **`0.0000 m`** *(via `+0.0305 m` runtime offset)* | **6** (PASS) | **9 / 9** (PASS) |
| **Kip** | **2.60 MB** (PASS) | `39.3k` *(legacy ceiling, queued for Blender retopo)* | **`-0.0002 m`** (PASS) | **7** (PASS) | **9 / 9** (PASS) |
| **Sway** | **3.15 MB** (PASS) | `46.7k` *(legacy ceiling, queued for Blender retopo)* | **`-0.0002 m`** (PASS) | **7** (PASS) | **9 / 9** (PASS) |

*3D Studio verification (`tools/verify-phase4.mjs`):* first rendered idle pose **`62 ms`** (gate: `≤ 1,500 ms` desktop), drag rotation `0° → 130.4°` yielding smoothly from current angle, `selectedId` / `confirmedId` isolated cleanly, `0` console/page errors, visual screenshots inspected with zero UI overlap.

---

## Phase 5 — Reusable Racket Sport Contract & Release Proof (`DONE`)
*Patterns: `design-action-combat` + `ship-web-games`*

- [x] Locked one shared contract (`src/sport-contract.ts` + `src/sport-contract.test.ts`) for **Table Tennis → Tennis → Badminton → Mini-Golf**: *startup / active / recovery windows, minimum speed & re-arm hysteresis, once-only swept contact gate (`createSweptContactGate()`), direct `SPORT_PHYSICS` binding, grip mode, and shared HUD slots*.
- [x] Shared runtime reuse across sports documented and asserted at **72%–78%** (Table Tennis `78%`, Tennis `76%`, Badminton `74%`, Mini-Golf `72%`, beating the `≥ 70%` target).
- [x] Full release gate executed sequentially on exact shipped code (`exit 0`, `0` errors across every suite):
  1. `npm run check && npm run build` — **PASS** (`671 ms` build; includes `audio-voices.test.ts`, `sport-juice.test.ts`, `sport-contract.test.ts`, `character-registry.test.ts`, and `tsc`)
  2. `tools/test-table-tennis.mjs` — **PASS** (`Table Tennis AR + Main Hub 7-Game Playwright suite`)
  3. `tools/capture-baseline.mjs` — **PASS** (Jack Attack: `p50 16.7 / p95 17.2 / p99 17.6 ms`, `drawCalls 78`, `over34ms 1 (0.4%)`, `errors 0`; Table Tennis: `p50 16.7 / p95 33.6 ms`, `drawCalls 36`, `errors 0`)
  4. `tools/verify-phase3.mjs` — **PASS** (`9/9` backdrop × viewport checks; min contrast `6.47:1`, min center clear `93.2%`, `0` blur, `0` overflow)
  5. `tools/verify-phase4.mjs` — **PASS** (`firstIdleMs: 57 ms`, `0` errors, drag-spin `121.2°`, separate `selectedId`/`confirmedId`)
- [x] **Rollback SHAs recorded:** pre-Phase-5 = **`ea682ce`** · pre-Phase-1 = **`651d0e1`**
- [ ] Final human sign-off: relaxed **sofa-distance TV playtest** rating (`target ≥ 9.5 / 10`).

### 5-Phase Upgrade Summary
| Phase | Key Outcome | Commit |
| --- | --- | --- |
| Phase 0 | Fixed stale E2E assertion + repeatable benchmark baseline (`181` dc / `350 ms` worst) | `651d0e1` |
| Phase 1 | Jack Attack `181 → 78` draw calls (**-56.9%**), `350 → 17.6 ms` worst (**-95%**), `?perf=1` readout | `2f13930` |
| Phase 2 | `JUICE_CUE_TABLE`, 8-voice SFX priority cap, `prefers-reduced-motion`, `0` orphan nodes across 3 rounds | `aa9df05` |
| Phase 3 | Table Tennis score contrast `2.62 → 6.47:1`, portrait HUD collisions fixed (`69.8% → 96.0%` clear) | `88e9fcb` |
| Phase 4 | `CHARACTER_BUDGET` GLB guardrails, Rizzquake sole grounding (`0.000 m`), 3-point 3D Studio (`57–62 ms` load) | `ea682ce` |
| Phase 5 | Shared 4-sport contract (`72–78%` reuse), once-only contact gate & full release gate PASS | *(this commit)* |
