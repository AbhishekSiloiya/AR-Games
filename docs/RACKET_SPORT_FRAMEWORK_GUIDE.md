# Phase 5 Guide — Reusable Racket & Target Sport Framework

Practical playbook for **where** to use each shared module, **how** to build the next sport (**Tennis**, **Badminton**, **Mini-Golf**, or future arcade sports) with **72–78% code reuse**, and **how** to run the release gate before shipping to `https://ar-games-gamma.vercel.app/`.

> **Source of truth:** [`src/sport-contract.ts`](../src/sport-contract.ts) · Verified by [`src/sport-contract.test.ts`](../src/sport-contract.test.ts) · Roadmap in [`docs/QUALITY_CHECKLIST.md`](./QUALITY_CHECKLIST.md).

---

## 1. Big Picture: How the Shared Framework Fits Together

Every sport plugs into the **same 5 shared building blocks** instead of rebuilding tracking, physics, audio, juice, or progression from scratch:

```mermaid
flowchart LR
  Cam["Live Camera / Pose Worker"] --> Input["sport-input.ts\nAnchor, smoothing, dual-hand grip, toss"]
  Input --> Contract["sport-contract.ts\nTiming windows & once-only hit gate"]
  Contract --> Physics["sport-physics.ts\nBallistics, spin, net, golf roll"]
  Physics --> Juice["sport-juice.ts + audio-voices.ts\nShake, bursts, 8-voice SFX priority"]
  Physics --> Prog["sport-progression.ts\nLocker, skins, quests, localStorage"]
  Contract --> Hud["Phase 3 HUD Slots\nZero blur, >=4.5:1 contrast, >=75% clear"]
```

### Sport Contract Comparison (`SPORT_CONTRACTS`)

| Sport | `id` | Grip Mode | Net? | Spin? | Toss Serve? | Startup / Active / Recovery (ms) | Min Speed | Re-arm Ratio | Shared Reuse |
| --- | --- | --- | :---: | :---: | :---: | :---: | ---: | ---: | ---: |
| **Table Tennis** | `'tabletennis'` | `single-hand` | Yes | Yes | Yes | `45 / 140 / 180` | `0.75` | `0.45` | **78%** |
| **Tennis** | `'tennis'` | `single-hand` | Yes | Yes | Yes | `70 / 190 / 260` | `0.90` | `0.42` | **76%** |
| **Badminton** | `'badminton'` | `single-hand` | Yes | No | No | `40 / 155 / 170` | `0.85` | `0.40` | **74%** |
| **Mini-Golf** | `'golf'` | `dual-hand-midpoint` | No | No | No | `90 / 220 / 320` | `0.35` | `0.35` | **72%** |

---

## 2. What You Reuse vs. What Stays Sport-Specific

### Reuse Directly (Shared Core — ~72–78%)
- **Input & ergonomics:** child/adult resting height calibration, wrist smoothing, off-hand ball toss detection, and two-hand putter midpoint (`src/sport-input.ts`).
- **Hit timing & anti-double-hit:** swing startup/active/recovery windows and `createSweptContactGate()` (`src/sport-contract.ts`).
- **Physics math:** gravity, air drag, Magnus topspin/backspin, net cord collisions, target launch solver, and 2D golf putting/wall/cup physics (`src/sport-physics.ts`).
- **Feel, VFX & audio:** 13-action cue table, particle caps, `prefers-reduced-motion` gating, and 8-voice SFX priority limiter (`src/sport-juice.ts`, `src/audio-voices.ts`, `src/audio.ts`).
- **Progression & saves:** versioned `localStorage` skin locker, unlock checks, and quest tracking (`src/sport-progression.ts`).
- **Character & studio pipeline:** rigged 3D cast contract, floor grounding, 3-point lighting studio (`src/character-registry.ts`, `src/character-actor.ts`, `src/character-proof.ts`).
- **Rendering guardrails:** `scene.postFx?.(false)` on fast reaction games, `mergeBoxes()` / `mergeColoredBoxes()`, and `?perf=1` live overlay (`src/engine.ts`).

### Build Per Sport (Unique Identity — ~22–28%)
1. **Arena & props:** court/green visuals, baked backdrop image, paddle/racket/club/shuttle mesh.
2. **Rules & scoring:** e.g. First-to-5 (Table Tennis), 15-30-40 / tiebreak (Tennis), rally-to-11 (Badminton), par & stroke counter (Mini-Golf).
3. **Stages / holes:** opponent AI difficulty ladder or authored mini-golf hole layouts (walls, ramps, cups).
4. **Sport-specific HUD copy & theme colors:** placed strictly inside the standardized Phase 3 HUD slots.

---

## 3. Where & How to Use Each Module (With Examples)

### A. Contract & Once-Only Hit Gate — [`src/sport-contract.ts`](../src/sport-contract.ts)
**Use when:** Creating a new sport's rules module (e.g. `src/tennis-rules.ts`, `src/badminton-rules.ts`, `src/golf-rules.ts`) to prevent double-hits on fast consecutive frames and share timing/HUD specs.

```ts
import { SPORT_CONTRACTS, createSweptContactGate } from './sport-contract.ts';

const contract = SPORT_CONTRACTS.tennis;
const contactGate = createSweptContactGate();

let swingId = 1;
const ballId = 'rally-ball-1';

// Inside your frame update when swept contact intersects the ball:
if (speed >= contract.swingWindow.minSpeed && contactGate.consume(swingId, ballId)) {
  // Runs EXACTLY ONCE per swing/ball pair — even if the racket overlaps for 3 frames!
  launchReturn();
}

// When a new swing starts (after speed dropped below minSpeed * rearmRatio):
swingId++;

// On round reset, pause-restart, or new point:
contactGate.reset();
```

### B. Player Calibration, Grip & Toss — [`src/sport-input.ts`](../src/sport-input.ts)
**Use when:** Reading MediaPipe player hands inside any sport game loop (`src/games/<sport>.ts`).

```ts
import {
  sportAnchor,
  dualHandMidpoint,
  forearmPoseMetrics,
  forearmSmoother,
  offHandTossSample,
} from './sport-input.ts';

const anchor = sportAnchor();
const smooth = forearmSmoother();

// Single-hand racket sports (Table Tennis, Tennis, Badminton):
anchor.observe(dominantHand, dt, time < 0); // learns natural height for kids & adults
const pos = anchor.apply(dominantHand.x, dominantHand.y);
const rawArm = forearmPoseMetrics(pl.body, hand);
const arm = smooth.update(rawArm.forearmAngle, rawArm.extension, dt);

// Optional two-handed serve toss (Table Tennis, Tennis):
const toss = offHandTossSample(pl.body, hand, dt); // checks opposite hand lift

// Two-handed grip (Mini-Golf putter):
const grip = dualHandMidpoint(pl.hands[0], pl.hands[1]);
```

> **Tip:** Always call `anchor.reset()` and `smooth.reset()` inside `onPauseChange` when resuming from a pause or switching players so the racket/club never jumps!

### C. Ballistics, Spin, Net & Putting — [`src/sport-physics.ts`](../src/sport-physics.ts)
**Use when:** Stepping ball/shuttle/golf-ball motion in your rules file. Never hand-roll separate gravity or drag formulas per game.

```ts
import { SPORT_PHYSICS, solveCourtLaunch, stepBallistics, stepGolfPutt } from './sport-physics.ts';

// Racket & court sports (Table Tennis, Tennis, Badminton):
const profile = SPORT_PHYSICS.badminton; // high drag (2.35), low bounce (0.18), zero spin
const shuttle = solveCourtLaunch({
  from: { x: 0, y: 1.2, z: 3.0 },
  to: { x: -1.4, y: 0.0, z: -2.6 },
  flightTime: 0.72,
  profile,
  spinY: 0,
  spinX: 0,
});
const res = stepBallistics(shuttle, dt, profile, courtBounds);
// res => { bouncedNear, bouncedFar, hitNet, passedFarLine, outOfBounds }

// Mini-Golf (2D rolling + wall bounces + cup capture):
const puttRes = stepGolfPutt(golfState, dt, SPORT_PHYSICS.golf, walls, cup);
```

### D. Juice, Reduced Motion & Audio Priority — [`src/sport-juice.ts`](../src/sport-juice.ts) & [`src/audio-voices.ts`](../src/audio-voices.ts)
**Use when:** Answering **any** player action (toss, hit, spin, target, power-arm, pickup, smash, power, ace, net, miss, damage, low-power).

```ts
import { resolveJuiceCue, applySportJuice } from './sport-juice.ts';
import { effects } from './pace.ts';
import { hitStop, sfx, blip } from './kit.ts';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const cue = resolveJuiceCue('smash', {
  effectsOn: effects.on,
  reducedMotion: reduced,
  streak: state.streak,
  points: 2,
  label: 'SMASH!',
});

applySportJuice(cue, {
  hud,
  burst: arena.burst,
  hitStop,
  playSound: (s) =>
    sfx(s.family, { vol: s.vol, rate: s.rate, priority: s.priority }) ||
    blip(s.fallbackFreq, 0.08, 'triangle', undefined, 0.14, undefined, s.priority),
  pos: { x: ball.x, y: ball.y, z: ball.z },
});
```

**Built-in guarantees:**
- **Particle cap enforced** per action (`JUICE_CUE_TABLE[action].particleCap`, max `24`).
- **8-voice audio cap (`MAX_SFX_VOICES = 8`)** with priority preemption:
  - `critical` (`damage`, `ace`, `confirmation`, `jingle_*`) steals oldest lower-priority voice.
  - `high` (`hit`, `spin`, `target`, `power-arm`, `smash`, `power`, `low-power`).
  - `normal` (`pickup`, `net`, `miss`, `select`).
  - `low` (`toss`, `tick`, `blip`, `whoosh`).
- **True Reduce Motion:** when `reducedMotion === true`, shake, screen flash, hit-stop, and heavy bursts turn off automatically — pop labels, scores, and priority sounds stay crisp.
- **Clean round end:** `engine.end()` automatically calls `stopAllSfx()` and `engine.pause(true)` clears active hit-stop timers. Always call `bursts.clear()` inside `onPauseChange` and `scene.cleanup`.

### E. Unlockables, Skins & Quests — [`src/sport-progression.ts`](../src/sport-progression.ts)
**Use when:** Adding cosmetic skins/rackets/balls/clubs and skill quests for a new sport.

```ts
import { createSportLockerStore } from './sport-progression.ts';

export const tennisLocker = createSportLockerStore({
  storageKey: 'moon.tennis.progress.v1',
  skins: [
    { id: 'starter', name: 'Club Classic', unlockHint: 'Starter racket' },
    { id: 'neon', name: 'Night Court', unlockHint: 'Win 1 set' },
  ] as const,
  defaultProgress: () => ({ v: 1 as const, selectedSkin: 'starter', unlocked: ['starter'], wins: 0 }),
  normalizeFields: (raw, base) => ({ wins: Number(raw.wins) || base.wins }),
  evaluateUnlocks: (p) => (p.wins >= 1 ? ['starter', 'neon'] : ['starter']),
  questRules: [
    { id: 'first-win', label: 'Win 1 match', target: 1, reward: 'Night Court racket', value: (p) => p.wins },
  ],
});
```

### F. HUD Layout Rules (Phase 3 Standard)
**Use when:** Writing `src/<sport>-hud.ts` + `src/<sport>-hud.css`.

Follow `SPORT_CONTRACTS[id].hudSlots`:
- `brand`: top-left (hide on portrait `≤ 520px` so cards never collide).
- `score`: top-left stack, tabular numbers, **WCAG contrast ≥ 4.5:1** (avoid white text on pale pastel gradients).
- `cue`: top-center short action toast (**no permanent tutorial walls** during play).
- `tools`: top-right (clock/set badge, fullscreen, pause).
- `power`: cue pips or compact bottom-left card.
- **Mandatory rules:**
  - Root wrapper must have `pointer-events: none` (only buttons get `pointer-events: auto`).
  - **Zero `backdrop-filter: blur()`** on gameplay HUD layers.
  - Keep **≥ 75%** of the center playfield (`x: 15%–85%`, `y: 20%–80%`) unobstructed on all 4 viewports (`1440×900`, `1024×768`, `640×360`, `375×812`).
  - Verify `scrollWidth <= innerWidth` on all 4 viewports.

### G. Rendering & Characters (Phases 1 & 4 Standards)
- Fast reaction games: call **`scene.postFx?.(false)`** immediately after `scene.cleanup(...)` to avoid 5-pass bloom overhead and mid-round brightness shift.
- Repeating static voxel/prop boxes: use **`mergeBoxes()`** or **`mergeColoredBoxes()`** (`src/engine.ts`) to cut draw calls cleanly.
- New playable 3D characters must satisfy **`CHARACTER_BUDGET`** in [`src/character-registry.ts`](../src/character-registry.ts):
  - GLB file size **`≤ 5 MB`**
  - Triangle count **`≤ 30,000`**
  - All **16 required humanoid bones** + **9 contract sockets**
  - Minimum **6 verified animations**
  - Effective sole grounding **`±0.01 m`** of `y = 0`

---

## 4. Step-by-Step Checklist: Adding a New Sport (e.g. Tennis)

1. **Confirm contract entry** in `src/sport-contract.ts` (`SPORT_CONTRACTS.tennis`) and `src/sport-physics.ts` (`SPORT_PHYSICS.tennis`).
2. **Create rules & unit tests:**
   - `src/tennis-rules.ts` + `src/tennis-rules.test.ts` (uses `SPORT_CONTRACTS.tennis`, `createSweptContactGate()`, `stepBallistics()`, `solveCourtLaunch()`).
   - `src/tennis-stages.ts` + `src/tennis-progression.ts` (uses `createSportLockerStore()`).
3. **Create HUD:** `src/tennis-hud.ts` + `src/tennis-hud.css` using Phase 3 slot layout, `≥ 4.5:1` contrast, `pointer-events: none`, zero blur, and `@media (max-width: 520px)` portrait rules.
4. **Create scene & game loop:** `src/tennis-arena.ts` + `src/games/tennis.ts`:
   - Call `scene.postFx?.(false)`.
   - Wire `sportAnchor`, `forearmSmoother`, `offHandTossSample` (or `dualHandMidpoint` for Mini-Golf).
   - Wire `resolveJuiceCue` + `applySportJuice` + `bursts.clear()` on cleanup/pause.
   - Implement `onPauseChange` resetting anchor, smoother, contact gate, and bursts.
5. **Register unit tests** inside `package.json` `"check"` script.
6. **Add catalog entry & verify** with the Phase 5 release gate below!

---

## 5. Standard Release Gate (Run Before Every Push to `master`)

Run these exact checks in order — do not skip a red step:

```bash
# 1. All unit tests, TypeScript check & production build
npm run check && npm run build

# 2. Full Table Tennis + Main Hub 7-Game E2E suite
node tools/test-table-tennis.mjs

# 3. Performance & draw-call regression check
node tools/capture-baseline.mjs

# 4. HUD readability, contrast & 4-viewport responsive audit
node tools/verify-phase3.mjs

# 5. 3D Character Studio load time, drag-spin & confirm state check
node tools/verify-phase4.mjs
```

> Pass `AR_PLAYWRIGHT_MODULE=/path/to/playwright` if Playwright is installed outside the repo.

### After Pushing to `origin/master`
1. **Live smoke check** on `https://ar-games-gamma.vercel.app/`:
   - Hub loads cleanly (`7/7` games, `0` console/page/404 errors).
   - Camera/tracking starts cleanly, 1 round plays & saves progress.
2. **Tablet → TV diagnostic URL:** open `https://ar-games-gamma.vercel.app/?perf=1` (or set `localStorage.setItem('moon.perf','1')`) to inspect live `fps · avg/max ms · dc · grade · late · dg`.
3. **Record rollback SHA** before pushing major updates:
   - Current baseline (`Phase 5`): `cc4aed0`
   - Previous safe point (before Phase 5): `ea682ce`
   - Pre-optimization baseline (before Phase 1): `651d0e1`

```bash
# Emergency rollback example (only if a live regression occurs):
git revert --no-edit <bad-sha> && git push origin HEAD:master
```

---

## 6. Quick Do's & Don'ts

| Do | Don't |
| --- | --- |
| Reuse `SPORT_CONTRACTS`, `sport-physics`, `sport-input`, `sport-juice`, `sport-progression`. | Copy-paste physics, swing timers, or `localStorage` logic into a new game. |
| Always use `createSweptContactGate()` per `(swingId, targetId)`. | Check raw distance overlap every frame without a once-only guard. |
| Route every sound through `sfx`/`blip`/`whoosh` with priority. | Bypass `audio-voices.ts` or spawn uncapped audio nodes. |
| Gate shake, flash, hit-stop, trails, and bursts behind `effectsOn && !reducedMotion`. | Trigger unconditional `hud.shake()` or `hud.flash()`. |
| Keep gameplay HUD blur-free (`backdrop-filter: none`) and contrast `≥ 4.5:1`. | Put white text over pastel gradients or leave permanent tutorial walls over play. |
| Add `@media (max-width: 520px)` portrait layout rules on every new HUD. | Assume players only ever open the game at `1440×900`. |
| Call `bursts.clear()`, reset inputs, and clear `hitStop` on pause/cleanup. | Leave particles, timers, or audio running when exiting a round. |
