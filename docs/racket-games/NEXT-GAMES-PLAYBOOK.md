# Air Racket Games — Next Games Plan, Best Practices, Performance, Testing & Security Playbook

Authoritative implementation guide for scaling **Air Racket Games** from **Table Tennis V2** (live & real-racket verified on `release/racket-games`) to **Lawn Tennis → Squash → Mini-Golf** (with optional **Badminton**).

Synthesizes:
- Live **Table Tennis V2** & **Hybrid Dual-Face Physical-Racket Tracking** on `origin/release/racket-games` (`2f01d91`, built from `0bf95ac`)
- Shared 5-phase **Racket & Target Sport Framework** on `origin/master` (`0c5c4b2` — [`RACKET_SPORT_FRAMEWORK_GUIDE.md`](file:///Users/abhisheksiloiya/.codex/worktrees/table-tennis/AR%20Games/docs/RACKET_SPORT_FRAMEWORK_GUIDE.md))
- Cloud release pipeline ([`Racket Games Cloud Release Guide.md`](file:///Users/abhisheksiloiya/.codex/visualizations/2026/12/23/01a2a502-d3f5-7270-ad49-d0450fa50b71/Racket%20Games%20Cloud%20Release%20Guide.md))
- Adapted workflows from [`MengTo/Skills/agent-skills/game-development`](https://github.com/MengTo/Skills/tree/main/agent-skills/game-development) (PlayCanvas-native — no Three.js added)

---

## 1. Branch Reconciliation & Pre-Game-2 Setup (Do This First)

Right now our two active baselines each hold half of the winning foundation:

| Capability | `origin/release/racket-games` (`2f01d91`) | `origin/master` (`0c5c4b2`) |
| --- | :---: | :---: |
| Standalone Air Racket Games site + CI/Vercel/Drive pipeline | Yes | No |
| Isolated V2 namespace (`air.racket.*`) & `src/racket-games/` | Yes | No |
| Hybrid dual-face (red + black) + hand-continuity tracker | Yes (hardware verified) | No |
| `sport-contract.ts` + `createSweptContactGate()` | No | Yes |
| `audio-voices.ts` (8-voice SFX priority cap + `stopAllSfx()`) | No | Yes |
| Upgraded `sport-juice.ts` (13-action `JUICE_CUE_TABLE` + caps) | Older version | Yes |
| `mergeBoxes()` / `mergeColoredBoxes()` + `?perf=1` live overlay | No | Yes |
| Phase 3 HUD contrast (`6.47:1`) & portrait (`≤ 520px`) rules | No | Yes |
| `CHARACTER_BUDGET` sole-grounding (`±0.01 m`) contract | Older version | Yes |
| Sport catalog alignment | `tabletennis`, `tennis`, **`squash`**, `golf` | `tabletennis`, `tennis`, **`badminton`**, `golf` |

### Step 0 — Shared Core Extraction (1 focused PR → `release/racket-games`)
Before starting Lawn Tennis, open a single clean PR from a new branch off `release/racket-games` to:
1. Port from `origin/master`: `sport-contract.ts`, `audio-voices.ts`, upgraded `sport-juice.ts`, `character-registry.ts` updates, `?perf=1` overlay, `mergeBoxes()`/`mergeColoredBoxes()`, and Phase 3 HUD CSS rules.
2. Add **`squash`** to `SPORT_CONTRACTS` and `SPORT_PHYSICS` (while keeping `badminton` available for future use).
3. Extract the reusable physical-racket modules out of `src/racket-games/table-tennis/` into **`src/racket-games/shared/racket-vision/`** so Table Tennis, Lawn Tennis, and Squash share one battle-tested tracker (no copy-paste forks!).
4. Keep **Table Tennis V2** passing every existing rule, pixel-worker, and smoke test.

---

## 2. Next Games Roadmap (One Playable Vertical Slice at a Time)

Build order follows our catalog and maximizes shared reuse (**72–78%**):

```mermaid
flowchart LR
  S0["Step 0: Shared Core\nPort Phases 1–5 + Extract\nracket-vision"] --> G1["Table Tennis V2\nLIVE · Hardened Baseline\n(78% reuse)"]
  G1 --> G2["Game 2: Lawn Tennis\nBaseline Rally + Targets\n(76% reuse)"]
  G2 --> G3["Game 3: Squash\n3-Wall Rebound + Tin\n(74% reuse)"]
  G3 --> G4["Game 4: Mini-Golf\nDual-Hand Putting Holes\n(72% reuse)"]
```

| Order | Game | First Playable Slice | Grip / Input Strategy | Key Physics & Rules | Safety / UX Note | Reuse |
| :---: | --- | --- | --- | --- | --- | ---: |
| **1** | **Table Tennis V2** | *Live.* 5 rivals, First-to-5, 60s rally, toss serve, spin, locker | `single-hand` + Hybrid dual-face (`front`/`back` + hand) | `SPORT_PHYSICS.tabletennis` (drag `0.42`, high Magnus, net) | Verified on real red/black paddle | **78%** |
| **2** | **Lawn Tennis** | Solo baseline target rally, forehand/backhand zones, First-to-4 games (or 15-30-40 tiebreak mode), toss serve added after rally feels crisp | `single-hand` + Hybrid tracker (supports bright rim/frame tape OR optional Experiment B: browser-safe `tennis racket` detector) | `SPORT_PHYSICS.tennis` (lower drag `0.28`, deeper arc, `restitution 0.76`, `startup/active/recovery: 70/190/260 ms`, `minSpeed 0.90`) | Needs wider lateral swing framing check in setup so full forehand/backhand stays on screen | **76%** |
| **3** | **Squash** | Solo front-wall rally, side-wall bank bonus, legal bounce floor check, tin fault line, streak targets | `single-hand` + Hybrid tracker (same contract as Tennis) | New `SPORT_PHYSICS.squash` (low bounce `~0.42–0.55`, medium drag `0.38`, **no net**; reuse 3D ballistics + **wall reflection** math inspired by `stepGolfPutt`) | Add clear setup warning for swing clearance around walls/TV/furniture | **74%** |
| **4** | **Mini-Golf (Putting)** | 3–5 authored putting holes, par & stroke counter, bumpers, ramps, hole-lip capture | `dual-hand-midpoint` (`sport-input.ts`) — **no** high-speed club claim initially | `stepGolfPutt()` (turf friction `1.65`, bumper restitution `0.72`, capture speed cap, `minSpeed 0.35`, `90/220/320 ms`) | Full drives are a separate later feasibility experiment; keep putting calm and accurate | **72%** |

*(Optional future game: **Badminton** already has `SPORT_CONTRACTS.badminton` and `SPORT_PHYSICS.badminton` with high shuttle drag `2.35` and zero spin.)*

### Standard Per-Game Milestone Gates (Every New Game)
1. **Brief & Contract:** 1-page design brief + contract entry in `sport-contract.ts` & `sport-physics.ts`.
2. **Rules & Unit Tests:** pure TS rules module + deterministic `.test.ts` (zero DOM/PlayCanvas).
3. **Arena, Rig & HUD:** baked backdrop, `scene.postFx?.(false)`, shared tool rig preset (`tennis` / `squash` / `putter`), Phase 3 HUD slots.
4. **Input & Recovery:** hand mode + calibrated physical tracker (or dual-hand grip), 1.1 s grace recovery, both hands verified.
5. **Browser E2E + Live Check:** full journey (`lobby → setup → play → score → loss/recovery → pause → results → replay`), 4 viewports, PR → CI → Vercel prod → `/commit.txt`.
6. **Hardware Sign-Off:** real MacBook + tablet/TV playtest before flipping catalog badge from `Experimental` to `Playable`.

---

## 3. Lessons Learned (What We Carry Forward)

### Real-World Computer Vision (Table Tennis V2 Hardware Feedback)
1. **Never hardcode saturation thresholds.** On a tilted red blade under indoor glare, median HSV saturation dropped to **`0.59`**, causing hardcoded `sat >= 0.6` to reject **~60%** of the paddle. **Rule:** always sample adaptive thresholds (`satMin` from `p20 − margin`, `hueTol` from spread, dark-face `valMax` from `p85 + margin`).
2. **Never freeze on a single missed frame or require flat 5-frame re-locks.** Instant freezes destroy rally feel during tilted swings, edge-on moments, or blur. **Rule:** use **Hybrid Hand + Calibrated Tool Offset continuity** as the backbone, layer visual face detections on top to refine position & orientation, and apply a **1.1 s grace period** only when *both* face and hand are lost.
3. **Account for both faces of real equipment.** Forehand (red/bright) and backhand (often black) look completely different. **Rule:** support optional two-face calibration, and strictly **gate dark-surface detection inside a tight wrist ROI** so dark clothing, hair, or shadows never hijack the paddle.
4. **Normalize offsets by shoulder span.** Raw pixel distances break when a player steps closer/farther from the camera. Store `offset = (blade - wrist) / shoulderSpan` and scale search gaps proportionally.
5. **Always inspect `1280×720` and `640×360` screenshots.** Tall instruction copy clipped the **Start** button at `720px` height; keep setup sidebars compact so primary CTAs sit fully above the fold.
6. **Respect monocular webcam limits honestly.** A single webcam cannot recover metric depth, true spin, or guaranteed black-rubber segmentation against dark clothes. Label experimental capabilities accurately and separate synthetic fixture proof from real-hardware evidence.

### Engineering & Game Feel (Phases 0–5 + MengTo Workflows)
| Adapted MengTo Principle | How We Apply It in PlayCanvas + MediaPipe |
| --- | --- |
| `test-playable-web-games` | Test the full player journey deterministically; inspect rendered screenshots & console health; separate fixture vs. hardware proof. |
| `ship-web-games` | Record exact source SHA, build, deployment status, `/commit.txt`, rollback SHA, and public verification separately. |
| `build-game-audio-feedback` | Unlock audio on user gesture, cap at **8 simultaneous voices** (`MAX_SFX_VOICES = 8`) with priority preemption, visual equivalents for every cue, clean stop on pause/exit. |
| `optimize-threejs-games` *(adapted)* | Reuse 1 PlayCanvas engine/canvas, `scene.postFx?.(false)` on reaction games, `mergeBoxes()`/`mergeColoredBoxes()`, dirty-check material writes, measure with `?perf=1`. |
| `create-game-vfx` | One authoritative 13-action `JUICE_CUE_TABLE`, strict `particleCap` (max `24`), `prefers-reduced-motion` strips shake/flash/hit-stop/trails cleanly. |
| `design-glass-game-hud` | Zero `backdrop-filter: blur()` on gameplay HUD, `pointer-events: none` wrapper, `≥ 4.5:1` WCAG contrast, `≥ 75%` clear center on 4 viewports. |
| `design-action-combat` | Explicit `startup / active / recovery` swing windows, `minSpeed` + `rearmRatio` hysteresis, `createSweptContactGate()` once-only hit resolution. |
| `character-turnaround-sheet` / `build-3d-character-selector` | `CHARACTER_BUDGET` (`≤ 5 MB`, `≤ 30k` tris new target, 16 bones, 9 sockets, `≥ 6` clips, `±0.01 m` sole grounding), separate `selectedId` vs. `confirmedId`. |

---

## 4. Implementation & Best-Practice Architecture

### Recommended Directory Layout
```text
src/racket-games/
├── shared/
│   ├── racket-vision/          # Dual-face adaptive vision, worker, tracker, hybrid input adapter, preview
│   ├── sport-contract.ts       # SPORT_CONTRACTS (incl. squash) + createSweptContactGate()
│   ├── sport-physics.ts        # Ballistics, Magnus, net, wall bounce, golf putt
│   ├── sport-juice.ts          # 13-action JUICE_CUE_TABLE + applySportJuice()
│   ├── audio-voices.ts         # 8-voice SFX priority limiter + stopAllSfx()
│   └── hud-base.css            # Zero-blur Phase 3 slots, portrait <= 520px rules, >= 4.5:1 palettes
├── table-tennis/               # Isolated V2 (storage: air.racket.tabletennis.*)
├── tennis/                     # Game 2 (storage: air.racket.tennis.*)
├── squash/                     # Game 3 (storage: air.racket.squash.*)
└── golf/                       # Game 4 (storage: air.racket.golf.*)
```

### Mandatory Coding Rules
- **Hybrid Input Adapter Contract:** Every object/pose observation uses `{ sequence, capturedAt, receivedAt, confidence, x, y, bounds, face?, source }` in **unmirrored normalized camera coords**, mirrored **once** at the adapter boundary using a **single monotonic clock (`performance.now()`)**. Never inject fake landmarks into the shared pose tracker.
- **Velocity Hygiene:** Reset swing velocity to `(0, 0)` on first lock, after any gap > 220–250 ms, on source switch after full loss, and on pause/resize/fullscreen (`onPauseChange`).
- **Once-Only Contact:** Always wrap hit checks in `createSweptContactGate().consume(swingId, targetId)`. Stationary paddles/clubs must **never** trigger automatic returns.
- **Storage Isolation:** Each game owns a versioned namespace `air.racket.<sport>.<kind>.v1`. Never read/clear/migrate legacy `moon.*` keys.
- **Strict Import Boundary:** Enforce via `tools/check-racket-games.mjs` that games under `src/racket-games/` never import legacy game-specific files (`../../table-tennis-*`, etc.).
- **One-Frame Clean Exit:** On pause/exit/round-end, call `bursts.clear()`, `stopAllSfx()`, clear `hitStop`, reset input/anchor/smoother/contactGate, cancel `requestAnimationFrame`, terminate workers, and close bitmaps.
- **Cloud Release Workflow:** Never push features straight to `release/racket-games`. Always: **dev branch → PR to `release/racket-games` → GitHub Actions `Build and smoke test` passes → merge → Vercel auto-deploys → verify `/commit.txt` matches merged SHA**.

---

## 5. Performance Optimization Checklist

### Reference Benchmarks (from `QUALITY_CHECKLIST.md`)
| Metric | Phase 0 Baseline | Phase 1–2 Actual | Target Gate for New Games |
| --- | ---: | ---: | --- |
| Fast-game `worst` frame spike (SwiftShader) | `350.0 ms` | **`17.6 ms`** (`-95%`) | **`≤ 50 ms`** (`p95 ≤ 18–34 ms`) |
| Dropped frames (`> 34 ms`) | `1.4%` | **`0.0%–0.9%`** | **`< 0.5%`** (confirm `0` on real tablet GPU) |
| Draw calls | `181` (Jack) / `36` (TT) | **`78`** (`-57%`) / **`36`** | **`≤ 90` dc** (aim `≤ 50` for court games) |
| Simultaneous SFX voices | Uncapped | **`4 / 8` peak** (`0` lingering) | **`≤ 8` voices, `0` after exit** |
| Mid-round shader compiles (`pace.late`) | Unchecked | **`0`** | **`0`** |
| Mid-round quality downgrades | Unchecked | **`0`** | **`0`** |
| Scene nodes across 3 consecutive rounds | Unchecked | **`1068 → 1`** (0 orphans) | **`0` leaked nodes** |
| 3D Studio first idle pose | Unchecked | **`57–62 ms`** | **`≤ 1,500 ms`** desktop |

### Pre-Release Optimization Checklist
- [ ] **Rendering:** `scene.postFx?.(false)` on every reaction game; merge repeating static geometry with `mergeBoxes()` / `mergeColoredBoxes()`; zero per-frame mesh/material creation.
- [ ] **Dirty Checks:** Every `tint()`, `textContent`, `dataset`, and CSS width write checks whether the value actually changed before touching GPU/DOM.
- [ ] **Bundle & Code Splitting:** Lazy-load each game via dynamic `import()` inside `play(() => import(...))` so the catalog and other sports stay fast. Track JS chunk sizes on every build.
- [ ] **Vision Worker Budget:** Downscale input to `320×180`, process off-thread in a Web Worker with `OffscreenCanvas`, enforce **1 frame in flight**, discard superseded frames, adaptive spacing `Math.max(50, processingMs * 1.25)` (≤ 20 Hz), watchdog timeout (`1500 ms`), and `bitmap?.close()` in `finally`.
- [ ] **Main-Thread Pose/Physics:** Substep physics at fixed `1/120 s` max sub-dt; clamp incoming `dt ≤ 0.05 s`; rebase velocities (never teleport/score) after transient GC/HDMI hitches (`wall > 350 ms`).
- [ ] **No HUD Blur:** Zero `backdrop-filter: blur()` on gameplay overlays; GPU-friendly `transform`/`opacity` animations only.
- [ ] **Character Budgets:** New GLBs **`≤ 5 MB`**, **`≤ 30,000` tris**, 16 humanoid bones, 9 contract sockets, `≥ 6` clips, sole grounding within `±0.01 m`.
- [ ] **Warm Hardware Check:** Run `?perf=1` (`fps · avg/max ms · dc · grade · late · dg`) on a real **Android tablet → wired USB-C→HDMI TV (Game Mode)** for **≥ 10 minutes** targeting `≥ 30 fps` sustained and zero thermal hitching.

---

## 6. Testing & Verification Matrix

| Layer | Command / Method | What It Proves | Limit (Be Honest!) |
| --- | --- | --- | --- |
| **1. Unit & Contract** | `npm run check:racket-games` (runs `*.test.ts`, import & storage isolation checks) + `tsc` | Physics ballistics, `createSweptContactGate()`, swing hysteresis, spin, adaptive vision thresholds, wrist-gated dark back face, hybrid hand continuity, storage validation | Synthetic data only |
| **2. Production Build** | `npm run build:racket-games` | TypeScript compilation, Vite bundling, worker bundling, `commit.txt` provenance | Watch for worker/chunk warnings |
| **3. Real-Worker Pixel E2E** | `node tools/test-physical-racket.mjs` (adapt per sport) | Real canvas-camera frames → real `racket.worker.ts` → gameplay: calibration rejection/retry, front + black back face, tilted glare, hand continuity (no freeze), full loss + recovery, both hands, landscape, worker cleanup, persistence | Pose worker stubbed; synthetic racket shapes |
| **4. Gameplay Regression E2E** | `node tools/test-racket-games.mjs` + `node tools/test-racket-games-smoke.mjs` | Catalog desktop/mobile, hand raise, toss serve, scoring, pause/resume, unlock persistence, zero console/page errors | Synthetic landmarks |
| **5. Performance & Leak Audit** | `capture-baseline.mjs` / `?perf=1` / 3-round loop | `p50/p95/p99/worst`, `dc`, `over34ms`, `late`, `downgrades`, `0` orphan nodes, `0` lingering SFX | SwiftShader ≠ real tablet GPU |
| **6. HUD & Responsive Audit** | `verify-phase3.mjs` pattern at `1440×900`, `1024×768`, `640×360`, `375×812` | `≥ 75%` center clear, `≥ 4.5:1` contrast, `0` overflow, `0` blur, `pointer-events: none`, primary CTAs above the fold | Visual screenshot inspection still required |
| **7. Live Cloud Verification** | `RACKET_GAMES_URL=https://air-racket-games.vercel.app node tools/test-racket-games-smoke.mjs` + `/commit.txt` check | Exact deployed SHA, unauthenticated public access, live assets & worker loading | Still needs real human playtest |
| **8. Real-Hardware Acceptance** | Human playtest on MacBook + Android tablet/TV | Real racket/club, both hands, window glare, low light, fast swing blur, 20 deliberate returns / 20 misses, denied camera, 10-min thermal run, sofa-distance readability (`≥ 9.5/10`) | Cannot be automated |

### Per-Sport Real-Hardware Acceptance Targets
- **Tracking:** observation age `p95 < 150 ms`; reject stale observations `> 250–280 ms`; re-lock `≤ 500 ms` after brief occlusion; zero jump-created phantom hits.
- **Gameplay accuracy:** `≥ 80%` valid deliberate returns (out of 20), `≤ 1` false return (out of 20 deliberate misses), comfortable 5-shot rally with both hands.
- **Accessibility:** `prefers-reduced-motion: reduce` verified (shake/flash/hit-stop/trails off, scores & audio intact); keyboard `Escape`/`F` shortcuts; color-independent cues (text/icons + sound, not color alone).
- **Audio lifecycle:** unlocks only on user gesture; mute toggle, background tab, pause/resume, and round exit leave `0` stuck voices.

---

## 7. Security & Privacy Checklist

### A. Camera & Player Privacy (Zero-Upload Guarantee)
- [ ] **Explicit user interaction only:** call `getUserMedia()` exclusively inside a setup button handler — never on page load.
- [ ] **100% on-device processing:** camera frames, `ImageBitmap`s, and pose landmarks never leave the browser (no upload, no telemetry screenshots, no cloud recording).
- [ ] **Clear live-camera indicator:** show `"LIVE CAMERA · stays on your device"` in setup and a visible PiP preview during play.
- [ ] **Guaranteed teardown:** stop `MediaStreamTrack`s, cancel `rAF`, terminate workers, and close `ImageBitmap`s on leaving setup/play and handle `visibilitychange`.
- [ ] **Graceful denied-camera UX:** clear error message explaining how to grant permission or switch to `?sim` simulator mode — no crash or unhandled rejection.
- [ ] **Safe physical framing:** show swing-clearance guidance for Lawn Tennis and Squash so players keep distance from TVs, lamps, and walls.

### B. Client & Data Security
- [ ] **No XSS / HTML injection:** never interpolate player input, URL query params, or `localStorage` values into `innerHTML`. Use `textContent` / React escaping; restrict any template strings to static constants.
- [ ] **Defensive `localStorage` parsing:** wrap all reads/writes in `try/catch` (private browsing / quota errors); validate schema, version (`v`), allowed enum values, and finite numeric ranges before trusting saved data.
- [ ] **Worker message validation:** verify `sequence` monotonicity, `capturedAt`/`receivedAt` clock bounds (reject future/stale timestamps), `Number.isFinite(...)` on all coordinates/scores, and handle `worker.onerror` cleanly with timeout watchdog.
- [ ] **No secrets in client code or Git:** never commit API tokens, OAuth client secrets, or refresh tokens. Browser code must contain zero credentials.
- [ ] **External links:** any outbound link opening a new tab uses `rel="noopener noreferrer"`.

### C. Supply Chain, Build & Cloud Pipeline Security
- [ ] **Reproducible installs:** CI and Vercel run `npm ci` against the committed lockfile (`package-lock.json`); run `npm audit --omit=dev` whenever adding or upgrading packages.
- [ ] **Model & asset provenance:** before adding any ML detector (e.g. COCO `tennis racket` model) or 3D asset, record source URL, license/redistribution rights, file size, and SHA-256 digest. Reject unverified weights or incompatible licenses.
- [ ] **Least-privilege CI/CD:** GitHub Actions uses read-only default permissions; the Drive uploader secret (`RACKET_DRIVE_OAUTH`) lives inside the `racket-drive` GitHub environment restricted exclusively to **`release/racket-games`**; Drive OAuth scope limited to **`https://www.googleapis.com/auth/drive.file`**.
- [ ] **Verified artifacts:** `archive-racket-games.mjs` verifies SHA-256 digest and uploaded file size before accepting a Drive archive copy.
- [ ] **Protected production promotion:** Vercel requires the GitHub **Build and smoke test** check to pass before promoting `air-racket-games.vercel.app`, and publishes `/commit.txt` for instant provenance checks and Vercel Instant Rollback.

### D. Recommended HTTP Security Headers (Add in `vercel.json` on Next Release)
Consider adding these headers in a dedicated PR and verifying `getUserMedia`, Web Workers, WASM (MediaPipe), and PlayCanvas continue to load cleanly:
- **`Permissions-Policy`:** `camera=(self), microphone=(), geolocation=()` (restricts camera strictly to same origin; disables mic/location).
- **`X-Content-Type-Options`:** `nosniff`
- **`Referrer-Policy`:** `strict-origin-when-cross-origin` (or `no-referrer`)
- **`Content-Security-Policy`:** allow `'self'`, `'wasm-unsafe-eval'` (required for MediaPipe WASM), `worker-src 'self' blob:`, `media-src 'self' blob:`, and explicitly restrict `connect-src 'self'` (plus any pinned CDN used by MediaPipe runtime files if not self-hosted) so camera data can never be exfiltrated.
- **HTTPS-only:** enforced by Vercel (also required by browsers for `getUserMedia`).

---

## 8. Immediate Next Action Plan

1. **PR 1 — Shared Core Sync & Vision Extraction (`release/racket-games`):**
   Port `sport-contract.ts` (+ `squash`), `audio-voices.ts`, upgraded `sport-juice.ts`, `?perf=1`, `mergeBoxes()`, and Phase 3 HUD rules from `origin/master` (`0c5c4b2`), and move dual-face racket vision into `src/racket-games/shared/racket-vision/`. Run full checks + Table Tennis V2 E2E.
2. **PR 2 — Optional Security Headers (`vercel.json`):**
   Add `Permissions-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, and test a strict CSP against MediaPipe WASM + PlayCanvas + both workers on a Vercel Preview deployment before merging.
3. **PR 3 — Game 2: Lawn Tennis Vertical Slice:**
   Build `src/racket-games/tennis/` reusing `SPORT_CONTRACTS.tennis` (`76%` reuse), hybrid dual-face tracker, baseline target rally, both hands, HUD audit, pixel-worker test, and live deploy.
4. **PR 4 — Game 3: Squash Vertical Slice:**
   Build `src/racket-games/squash/` with front/side wall rebounds, tin fault, bounce rule, and clearance warning.
5. **PR 5 — Game 4: Mini-Golf (Putting) Vertical Slice:**
   Build `src/racket-games/golf/` with `dual-hand-midpoint`, `stepGolfPutt()`, and 3–5 authored holes.
