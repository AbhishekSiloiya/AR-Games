# Freeze AR Party Implementation Plan

> **For the implementer:** Use `superpowers:executing-plans` to execute this plan task by task. Use `superpowers:verification-before-completion` before reporting a build or feature as passing. The user authorized implementation on 1 December 2026: “Let's build it up and see how it comes along and then we test it.”

**Implementation status:** Built in the existing checkout. Automated rule, browser and build verification is recorded in `docs/qa/2026-12-01-freeze-party-validation.md`. Physical camera/tablet/TV acceptance and children's replay feedback remain pending. Results use Star Coins and disco glow as the visible reward system; the legacy three-star result strip is omitted for Freeze while progression history remains compatible.

**2 December refinement:** `docs/plans/2026-12-02-freeze-feedback-pass.md` and its QA note supersede the older release baseline and recovery/presentation details here. In particular, dance return now requires valid camera framing rather than body stillness; hold return still starts from stillness. Fullscreen/display gaps never catch up play time or award coins.

**Goal:** Deliver a readable, playful Freeze experience for ages 6–10, centered on an 8-year-old, with full-screen AR, glitter gloves, fair freeze/wobble feedback, Star Coins, an Ice Cold sticker and two-player cooperation.

**Architecture:** Retain React, the persistent PlayCanvas stage, MediaPipe tracking and the shared audio lifecycle. Move Freeze timing and scoring into a deterministic state machine; feed it timestamped movement observations and emit once-only events to a round-owned AR scene and HUD. Keep individual earnings separate from shared party progress, and version the new score history so it cannot be compared with legacy scores.

**Tech Stack:** TypeScript, React, PlayCanvas, MediaPipe Pose Landmarker, Web Audio, native Node assertion tests and the existing Playwright browser harness.

---

## 1. Scope and reference hierarchy

1. The user's annotated screenshot feedback and subsequent scoring/wobble discussion are the requirements.
2. `docs/plans/2026-12-01-freeze-ux-proposal.md` records the current product proposal.
3. `output/freeze-ux-review/freeze-solo-duo.html` illustrates solo/co-op and dance, freeze, wobble, mixed result, clean result and tracking loss. Its people stand in for live camera players. Its fixed sample states are not executable gameplay specifications.
4. This document supplies implementation choices and acceptance criteria. Values marked **provisional** must be tuned against actual children and devices, rather than silently treated as measured facts.
5. `docs/plans/2026-12-01-family-game-engagement-plan.md` supplies broader sequencing. Shape Up, Jack Attack, Jab and Table Tennis remain separate work.

### First delivery

- One polished Freeze Party stage, with five authored dance/freeze cycles.
- Solo and two simultaneous players in co-op; preserve the existing two-person take-turns flow.
- Large live camera scene, in-scene disco ball/light response, readable compact HUD.
- Glitter gloves, short movement trails, ice aura, localized wobble feedback and earned coin effects.
- Star Coins, five disco-glow segments, one Ice Cold recognition sticker and clear results/replay.
- Camera recovery, manual pause, resume, cleanup, low effects and reduced motion.

### Deferred

- The optional music-pulsing heart; retain it as an alternative motif, not an additional meter in this delivery.
- New production mascot/cast, detailed finger tracking, segmentation/occlusion and realistic physical lighting.
- Coin spending, shops, accounts, cloud collections, leaderboards and online play.
- More than two simultaneous tracked players, a new 3–4-player party roster, and a dedicated versus experience.
- A separate TV receiver/second-screen protocol. Start with the existing device-to-TV display path.
- Difficulty stages 2–5. Five cycles within this stage are **not** five difficulty stages. Show only the authored Party stage in its new preview briefing; retain old progress in storage.

## 2. Verified starting point and implications

Inspected 1 December 2026: branch `feature/moon-slice-freeze`, HEAD `50287ec` (`Articulate original mascots and clarify movement gameplay`). Re-check these before implementation; the supplied screenshot may show a different revision.

| Existing location | Current behavior | Required change |
|---|---|---|
| `src/games/freeze.ts` | 60-second audio-clock round; random stops; continuous movement score; +15 clean hold; repeated movement deductions and error sounds | Five explicit cycles; +1/+2 once-only coins; no deductions; local wobble event |
| `src/moon-freeze.ts`, `src/moon-freeze.css` | Phase cue, hold-chain panels, optional visor | Compact phase, personal coins, pending bonus, shared disco glow; retire competing score/chain panels |
| `src/freeze-party.ts`, `src/freeze-party.css` | Decorative world, Fuzzbyte sidebar, confetti | Remove external scenery/sidebar from the new live layout; consolidate scene response inside AR |
| `src/disco-gear.ts`, `src/gear-motion.ts` | Head accessories and wrist cuffs using camera-space projection | Reuse verified projection math; add camera-aligned open-hand glove silhouettes |
| `src/engine.ts: mirror(), feedUnit(), toScreen()` | Contain-fit mirrored feed, natural exposure for disco/studio | Keep feed and glove transforms identical; scope composition changes to Freeze |
| `src/main.tsx: tracking effect, finish(), results` | Delayed global tracking pause, automatic recovery, numeric results and session recording | Freeze-specific immediate scoring inhibition, explicit recovery countdown, richer results and versioned rewards |
| `src/stage.tsx`, `src/kit.ts` | Generic HUD; tick stops when paused; audio clock is suspended | Notify Freeze of pause reasons and resume boundaries without requiring its stopped tick to detect them |
| `src/stats.ts`, `src/meta.ts` | Legacy Freeze star targets 120/220/330; shared team contract duplicates total score into both seats | New versioned personal coin score, compatible history, reachable star targets |
| `src/pose.ts` | Capture time reaches `apply()` but only receipt freshness is exported per player | Export a small timestamp/sequence snapshot for sample-driven scoring; preserve other game behavior |

Pre-existing edits/untracked files include `progress.md`, `tools/tablet-diag.sh`, earlier Jab plans, QA documents and output assets. Do not stage, overwrite or clean them incidentally. Reuse the current suitable checkout unless isolation is actually needed. Do not create a worktree solely to write this plan.

The 4 November tablet review concerns another source tree. Reproduce relevant performance/recovery findings before fixing them here; a broad tracking-engine refactor is outside this feature unless a measured blocker requires it.

## 3. Product and scoring contract

### Timing

- Start with the existing three-second countdown, then five precomputed dance/freeze cycles.
- **Provisional cycle durations:** dance `[7, 9, 6, 8, 7]` seconds; freeze `[3.5, 4, 3, 4.5, 4]` seconds. This gives 56 seconds of active play, plus countdown/finale, before any recovery extension. Reorder among validated authored sequences on replay; do not announce exact stop time in advance.
- First delivery uses this forgiving initial stage. Do not multiply stillness tolerance or coin goals by legacy `hardness(stage)`.
- Use logical phase time tied to the shared audio clock while active. Manual pause, invalid input, recovery/countdown and tab-background gaps contribute no judged play time.
- Consume sample intervals across phase boundaries explicitly. A sample interval spanning a music stop cannot be charged entirely to dance or entirely to freeze. Large gaps trigger rebase/recovery, not phase catch-up and several rewards at once.
- At a stop, mute music promptly, stop trails/party movement and show FREEZE. Allow **0.6 seconds settling grace**, provisionally, then judge stillness. Award at the freeze end; keep success celebration in a brief unjudged transition before the next dance.
- Judge wobble by observation capture time, including samples delivered across the grace/end boundaries. Keep the FREEZE cue until every participating seat has fresh sample coverage through the hold end; settle rewards once, then begin the visible transition. A pending settlement interrupted by recovery restarts the hold with any already-latched wobble retained.

### Coins and recognition

| Event | Individual result | Timing and limit |
|---|---|---|
| Movement during at least 50% of valid dance time | +1 Star Coin | At dance end; once per player/cycle |
| Clean freeze throughout the judged interval | +2 Star Coins | At freeze end; once per player/cycle |
| Confirmed wobble after grace | No freeze bonus | Latch failure for that player/stop; retain all earned coins |
| Third clean freeze in the round | Ice Cold sticker | Cumulative, not consecutive; once per player/round |
| Missing/stale/invalid tracking | No judgment or award | Pause/recover; never classify absence as stillness or a wobble |

Each person can earn 0–15 coins in five cycles. A clean freeze can earn +2 even if that player did not earn the preceding dance coin: these are independent achievements, as currently proposed. Do not silently introduce an eligibility condition requiring dance participation.

Solo: `glow = totalCoins / 3`. Two-player co-op: `glow = (p1Coins + p2Coins) / 6`. Clamp the displayed result to 0–5, preserve partial fill and calculate it from earned coins rather than animation completion. Reaching fewer than five segments gives a smaller finale, not elimination.

Example: at a stop both players have 7 coins; P2 wobbles, P1 holds. End: P1 9, P2 7; group 16; two full segments plus 4/6 of the next. The next stop resets wobble eligibility, without subtracting or resetting coins.

### Wobble and input validity

- Measure meaningful motion from valid body observations in camera coordinates normalized by the player's body size, using capture timestamps. Check torso translation as well as limbs: a body-relative rig alone can hide whole-body movement.
- Ignore small jitter and short isolated spikes. Use a small temporal confirmation window and hysteresis; **initial 120 ms confirmation is provisional** and must be tested at unequal tracker rates. A single large, trustworthy displacement can count immediately rather than letting a quick wave evade scoring.
- Do not count repeated render frames as new tracker observations or integrate the same sample repeatedly.
- Use per-player capture and receipt time, sequence and required-joint confidence. **Initial maximum capture age 250 ms / receipt age 300 ms are provisional budgets**, not observed device performance. Test a realistic two-tracker rate before finalizing them. Do not loosen them merely to hide latency.
- During a gap, stop judged time immediately. Discard movement deltas crossing the gap and establish a new baseline before resuming.
- Confirmed movement produces one `wobble` event per seat/cycle. Returning to stillness does not restore that stop's +2. No repeated error loop or whole-screen shake/flash.
- Both players share one round clock. If either loses usable tracking, pause both. The other child's clean-hold eligibility and coins are retained; no one earns while absent.

### Pause/recovery behavior

- During manual pause or tracking recovery: stop gameplay, music and optional animation, hide stale gloves, preserve coins and settlement flags.
- Recovery requires all required players to be visible and steady, then shows a three-second restart countdown. Use shell/overlay time for that countdown while the audio clock remains suspended; do not wait for a frozen game tick to advance it.
- A resumed dance retains valid elapsed time and movement credit; rebase motion estimates.
- A resumed freeze restarts the full freeze duration/grace, preserving any already-latched wobble and once-only award flags. This gives a fair uninterrupted hold without letting pause undo a miss. Apply the same fairness rule to manual pause.
- If tracking drops again during the countdown, cancel it and return to recovery. Manual pause takes precedence over automatic recovery.
- Leaving the page, restarting or returning Home must not resume audio or deliver late rewards from an old round.

## 4. UX, rendering and asset contract

### Shared composition

- Let the camera scene occupy at least 90% of the stage footprint; use the 16:9 stage with contain-fit video. Preserve natural camera exposure. Different camera aspect ratios may require empty fitted margins; never crop feet merely to fill the screen.
- A compact phase cue, timer, personal coin corners and central shared glow replace the large title and score panel. Keep primary controls/cues within a provisional 5% TV safe margin. Avoid duplicating generic HUD and Freeze HUD.
- Place one disco ball and restrained light/floor response inside the camera scene. Use a stable screen-space ceiling position initially; do not imply physical room reconstruction or wall anchoring.
- The main player representation is the live person. Do not add a giant decorative mascot beside a reduced camera panel. Any later host must have a demonstrated gameplay role.
- Full-screen presentation does not recover anatomy outside the camera's field of view. Setup and recovery must say which player needs to step back/reframe.

### Solo and two-player differences

| Element | Solo | Two-player co-op |
|---|---|---|
| Camera | One full fitted view | The same shared wide view, both bodies visible; no duplicated/split camera panes |
| Player identity | Star gloves and You label | P1 star gloves, P2 diamond gloves, distinct accents and explicit labels |
| Coins | Personal lower corner | One personal counter at each corresponding corner |
| Main progress | Five disco-glow segments | Five shared segments; personalized contributions retained |
| Wobble | Local cracked aura and missed pending bonus | Only moving seat cracks; partner remains eligible |
| Tracking recovery | Own framing instruction | Name missing seat; pause both until both are ready |

Keep left/right seat ownership aligned with the existing mirrored tracker; do not swap currency ownership if bodies cross. First version instructs players to stay on their own sides; invalidate ambiguous ownership and recover instead of moving coins to another person. Mixed child/adult heights must not change the normalized movement reward cap.

### Gloves and effects

- First asset path: lightweight authored open-hand/mitten geometry with shared meshes/materials, a star/diamond identity mark and a restrained glitter shader or sprite detail. No new hand model is required.
- Position from actual wrist/palm pose outputs; orient approximately from elbow-to-wrist direction and known handedness, with bounded scale from body size. This is stylized, camera-facing orientation, not precise 3D palm/finger reconstruction.
- Apply the same normalized camera → fitted stage → viewport transform used by the live feed. Do not reuse amplified gameplay hand zones that would detach AR gloves from actual hands.
- Hide an uncertain glove rather than leave it floating on stale coordinates. Mirroring must happen exactly once. Test both hands at image edges and four simultaneous gloves.
- Emit short trails only from new valid dance samples; empty trails on FREEZE. A glove may follow real movement during freeze, because hiding it must not conceal what caused a miss, but no dance glitter should continue.
- Show a thin ice aura while holding; crack/tint only the affected seat on wobble. Pair color with shape/text and one soft sound.
- Earned coins briefly appear near the player and travel to the shared glow. Coin counts update immediately from rules; effects cannot determine scoring or postpone it.
- **Initial effect ceiling:** four gloves; at most 48 transient trail/glitter particles total; four coin-transfer sprites at once. Pool all transient elements. Tune downward from tablet measurements. No per-frame texture creation, DOM creation or React state updates.
- Reduced motion/Effects off keeps glove identity, phase, score, pending/missed bonus and aura state; removes trails, moving lights, coin flight and burst motion. Keep the same scoring in every graphics tier.
- Use existing original/licensed audio and record credits for new art/sound. If generated raster assets are chosen later, use the image-generation skill/tool and preserve their source; no generated full-screen illustration can substitute for actual AR gameplay.

## 5. Architecture and data interfaces

Create these focused modules, adjusting names only if a verified existing equivalent is reused:

| Module | Responsibility |
|---|---|
| `src/freeze-rules.ts` | Cycle schedule, logical phases, eligibility, once-only awards, coins, clean-hold count, sticker and group fill |
| `src/freeze-motion.ts` | Pure valid-sample assessment, motion classification, sample deduplication, body normalization, gap/rebase and glitch filtering |
| `src/freeze-hud.ts` + `src/freeze-hud.css` | Round-owned compact DOM presentation and result cues; no scoring decisions |
| `src/freeze-ar.ts` | Round-owned in-camera disco scene, camera-aligned gloves, aura/trails and pooled effects |
| `src/freeze-session.ts` | Versioned score variant, serializable personal round facts and validated persistence helpers |

`src/games/freeze.ts` becomes the adapter: read input snapshot, advance rules, gate music, forward events/snapshot to AR/HUD, and report typed results once. Retire old continuous scoring, random stop scheduling and duplicated decorative layers in this path. Leave shared `holdChain()` consumers untouched unless they are actually unused across the repository.

Proposed domain interfaces to settle in Task 1 tests:

```ts
export type FreezePhase = 'countdown' | 'dance' | 'freeze' | 'transition' | 'finished';
export type FreezeEvent =
  | { id: string; kind: 'dance-coin'; seat: number; cycle: number; amount: 1 }
  | { id: string; kind: 'clean-freeze'; seat: number; cycle: number; amount: 2 }
  | { id: string; kind: 'wobble'; seat: number; cycle: number }
  | { id: string; kind: 'ice-cold'; seat: number; cycle: number };
export type FreezeSeatResult = {
  coins: number; danceAwards: number; cleanHolds: number; iceCold: boolean;
};
export type FreezeResult = {
  rules: 'freeze-star-coins-v1'; players: FreezeSeatResult[];
  groupCoins: number; cycles: 5;
};
```

Event IDs must encode round/cycle/seat/kind or be paired with a stable round identity. Repeated rendering, pause/resume and a repeated finalize call must not duplicate awards, effects, sticker persistence or sessions.

Use a narrow optional lifecycle hook on the returned game loop, such as `onPauseChange({paused, reason})`; old games remain plain tick functions. Extend `GameProps.onEnd` with an optional third typed details argument, forwarded by `Stage`, to carry `FreezeResult`. Do not parse human-readable notes to determine badges.

### Persistence and compatibility decisions

- New score variant: `freeze-star-coins-v1` solo/turns, `freeze-star-coins-v1+coop` two simultaneous players. Resolve it through one helper used by briefing, stars, unlocks, results and best-score lookups.
- Never overwrite old sessions or reinterpret scores of 120+ as coins. Keep old variants/history identifiable.
- Store personal coins as the existing score field for each seat. Add optional validated Freeze facts to the session for clean holds/sticker recognition; no camera/body data is needed in storage.
- Keep Freeze out of the generic `team=true` duplicate-score contract: its co-op HUD is shared but saved earnings are personal. Use a Freeze-specific co-op predicate/variant and suppress the versus winner crown for this mode.
- **Initial progression targets:** `[5, 10, 15]` personal coins for one/two/three progression stars, in both solo and co-op. These are separate from the five in-round glow segments. No legacy stage multiplier or team ×1.8 multiplier applies to this version.
- Preserve existing earned legacy progression. In aggregate per-stage star counts, use the maximum earned rating among relevant legacy/new Freeze variants, not the sum, to avoid double-counting a stage. Do not erase legacy badges when adding the new variant. The new Party preview exposes only stage 1, so old higher stages remain recorded but are not falsely presented as authored new content.
- Ice Cold is a round sticker plus a per-profile collected badge derived from that profile's stored Freeze facts. Award the collection toast once per profile; the earned in-round sticker can reappear in subsequent rounds. Never award it to both seats because only one achieved three clean holds.
- `points` remains existing movement-derived activity points; Star Coins do not replace activity points or XP. Update labels so currencies cannot be confused.
- Preserve `romp.v1` data compatibility. No new global storage key is necessary when additive optional session fields suffice. Validate new optional facts; absence of facts on old rows means no new sticker, rather than guessing from old score.

## 6. Ordered implementation tasks

For domain changes: add an assertion for the intended behavior, run it and observe the expected behavioral failure, implement the minimum change, rerun, then refactor only when green. Do not count a missing-import crash as adequate proof of a behavioral test. Use small compilable API stubs if necessary to reach the intended assertion. Do not write brittle tests that merely repeat DOM class names or implementation details.

### Task 0 — Confirm baseline and runnable checks

**Files:** read `package.json`, current source listed above, `progress.md`; create implementation evidence notes at `docs/qa/2026-12-01-freeze-party-validation.md` when work starts.

1. Record `git status --short`, `git rev-parse HEAD`, branch and intended device/display path. Preserve existing edits.
2. Run `npm run check` and `npm run build` once on the selected baseline; record failures/warnings before making changes.
3. Start the current app and capture solo/two-player Freeze, missing feet, wobble, pause and results. Establish that screenshot/source versions match or record the difference.
4. Record one real-device baseline if available: tracker route/rate, render frame times and camera-to-TV delay. Do not block domain implementation on unavailable household hardware; keep final device acceptance explicitly pending.
5. Confirm the feature inventory and the first-stage-only rollout described here. Do not silently widen scope to all games or all difficulty stages.

**Exit:** reproducible baseline and known test environment. If Google Drive dependency reads stall, use a source-identical task-owned temporary copy; record commit/dirty patch identity. Do not write dependencies back into the synced tree as a workaround.

### Task 1 — Deterministic round, awards and group progress

**Create:** `src/freeze-rules.ts`, `src/freeze-rules.test.ts`.
**Modify:** `package.json` to include the new pure test in `check` after it exists.

1. Write fixtures for zero movement, 49% versus 50% valid dance time, clean holds and one player wobbling. Use explicit times/cycle IDs.
2. Run `node src/freeze-rules.test.ts`; confirm the intended wrong/missing award assertion fails.
3. Implement the five-cycle state machine, stable event IDs, per-seat settlement flags, pending bonus state and result finalization. Reject negative/non-finite elapsed time and avoid uncontrolled catch-up.
4. Add cases for grace, exactly-once dance/hold award, one wobble event, no negative coins, ineligible current stop after re-stillness, fresh eligibility next stop and third cumulative clean-hold recognition.
5. Add the conservation/ceiling checks: solo 15, pair 30 group maximum, 0–5 glow with fractions, and the 9/7 mixed result. Prove event replay/finalization cannot increase the total.
6. Run the pure test and TypeScript check, inspect the rules API and make a focused commit containing only these files/package changes when implementation commits are appropriate.

Representative acceptance assertions:

```ts
assert.deepEqual(result.players.map(p => p.coins), [9, 7]);
assert.equal(result.groupCoins, 16);
assert.equal(events.filter(e => e.kind === 'wobble' && e.seat === 1).length, 1);
assert.equal(result.players[0].iceCold, result.players[0].cleanHolds >= 3);
```

The test fixture must actually produce this outcome by advancing gameplay, rather than constructing the expected result object directly.

**Exit:** all numerical and eligibility rules are proven without browser/rendering dependencies.

### Task 2 — Fresh sample and movement classification

**Create:** `src/freeze-motion.ts`, `src/freeze-motion.test.ts`.
**Modify:** `src/pose.ts` only to export per-seat sample sequence/capture/receipt metadata from the actual accepted `apply()` path; add a focused test of timestamp/seat bookkeeping using the existing test style or a small pure helper if needed.

1. Write timestamped pose tapes for stillness jitter, deliberate wrist movement, whole-body translation, uncertain wrists/feet, two children of different sizes and unequal tracker cadence.
2. Verify RED for repeated-sample double counting, stale capture newly received, cross-gap displacement and same-motion classification at 15/30 sample updates per second.
3. Implement confidence checks, normalized displacement/time, hysteresis/confirmation and explicit rebase. No new pose/hand model and no additional smoothing queue.
4. Confirm both seat timestamps update only for that seat. An absent pose cannot be a usable fresh sample just because a worker replied.
5. Re-run `node src/freeze-motion.test.ts`, relevant pose/calibration checks and Task 1 tests. Document initial tuning values and tapes; do not label them child-validated yet.

**Exit:** motion and absence have distinct outputs, with bounded input age and rate-independent tests.

### Task 3 — Pause/recovery lifecycle and audio-clock integration

**Modify:** `src/kit.ts`, `src/stage.tsx`, `src/main.tsx`, `src/games/freeze.ts`, `src/dance-music.ts` only if its existing gate/cleanup cannot meet the tested contract.
**Extend tests:** `src/freeze-rules.test.ts`, `src/audio-clock.test.ts`, `tools/test-player-setup.mjs`, `tools/test-dance-audio.mjs`.

1. Add regression coverage for pause during dance, grace, judged freeze, coin settlement and pending audio decode.
2. Add the optional loop lifecycle callback and a pause reason in Shell, defaulting safely for every other game. Handle a round that finishes loading while already paused.
3. Scope new tracking/recovery policy to Freeze. Use the same sample-usability policy in scoring and its shell recovery; inhibit scoring immediately before any overlay delay. Avoid retaining the generic 600 ms receipt + 800 ms loss debounce as an unjudged scoring loophole.
4. Implement stable-framing recovery and cancellable 3–2–1, with manual-pause precedence. One overlay owner must control the visible phase; PAUSED replaces DANCE/FREEZE during recovery.
5. Make Freeze's logical/audio timing rebase correctly on lifecycle events. Preserve dance credit; restart interrupted freeze duration/grace without clearing a prior wobble or settled awards.
6. Rebase movement accumulators after any gap. Verify no pause-time movement enters scoring and no multiple-cycle reward burst follows tab backgrounding.
7. Run the relevant pure tests and browser pause/audio suites. Confirm other games retain existing pause behavior.

**Exit:** no clock advance, false wobble, new coin or delayed audio leak during pause/recovery/unmount.

### Task 4 — Full-screen solo AR scene and compact HUD

**Create:** `src/freeze-hud.ts`, `src/freeze-hud.css`, `src/freeze-ar.ts` (initial composition only).
**Modify:** `src/games/freeze.ts`, `src/moon-freeze.ts`, `src/moon-freeze.css`, `src/freeze-party.ts`, `src/freeze-party.css`, `src/moon.css`, `src/stage.tsx` only where verified selectors require it.

1. Capture the baseline DOM/layer ownership, then disconnect old Freeze-only world/host/chain panels from the new path. Remove old imports only after checking other consumers.
2. Mount one round-owned HUD and one AR scene using the full contained video image. Scope layout classes to Freeze, restoring them on cleanup.
3. Show compact phase/time, own coins and five central glow segments. Hide the generic duplicate Freeze HUD without changing other games' HUDs.
4. Add the in-camera disco ball and cheap reflected-light/floor response. The camera and player must stay visible during all cues.
5. Ensure no live view silently falls back to an orb when a feed is unavailable: show setup/recovery; allow a deliberately labeled simulator/classic development view.
6. Inspect laptop and 16:9 tablet/TV dimensions, then narrow review widths. Check natural exposure, 4:3 camera fitting, safe margins, full-body framing and absence of overlapping score/recovery panels.

**Exit:** reviewed solo scene composition, actual camera visibility and a single unambiguous phase cue.

### Task 5 — Glitter gloves, movement trails and foot response

**Modify:** `src/freeze-ar.ts`; reuse or extract needed camera-space helpers from `src/gear-motion.ts`, without altering other accessories.
**Create:** `src/freeze-projection.test.ts` for new mapping/handedness/visibility math if a new helper is introduced.
**Optional authored assets:** `public/assets/moon/freeze/` and its credits/source manifest only if mesh/material definitions alone are insufficient.

1. Write projection assertions for both mirrored hands at known positions, portrait-ish/4:3/16:9 feeds, two seat locations, invalid joints and body scale clamps.
2. Implement four pooled glove instances with camera-facing forearm orientation; verify thumb/identity marks and no double mirror.
3. Add dance-only short trails from new valid samples. Clear history on freeze, invalidity, restart and seat loss.
4. Add limited floor ripples from trustworthy foot movement; hide them when feet are not visible. Do not add scoring from purely decorative effects.
5. Implement low-effects/reduced-motion changes within the same event path. Prewarm geometry/materials and inspect four simultaneous gloves at the camera edges.
6. Run projection/pure tests and inspect an actual camera on one child-height and one adult-height subject before claiming alignment.

**Exit:** gloves track hands visibly, effects stop at the music stop, and no extra inference/model cost is introduced.

### Task 6 — Wobble, coin flight and sticker presentation

**Modify:** `src/freeze-ar.ts`, `src/freeze-hud.ts`, `src/freeze-hud.css`, `src/games/freeze.ts`.
**Extend:** `tools/test-freeze-party.mjs` created in Task 10; add meaningful event assertions early as this behavior lands.

1. Feed rules snapshots/events into visuals; do not infer success from a ring's fill or animation completion.
2. During grace/hold, show an intact ice aura and two outlined pending coins. During a confirmed wobble, crack/tint only that seat, show WOBBLE and remove its pending +2 once.
3. Keep the partner's aura intact and bonus pending. Do not play a recurring error sound, shake the whole camera or deduct stored coins.
4. On clean settlement, immediately update personal coins and group fill, then use the pooled transfer effect. Make three clean holds trigger one short Ice Cold sticker, respecting reduced motion.
5. On pause, freeze/cancel transient visuals appropriately; on unmount cancel animation handles and pending sounds so no effect lands in the next round.
6. Inspect grace, still hold, wobble, mixed 9/7 outcome, both-success 9/9 outcome and full/partial glow against the reviewed wireframe. Save real runtime captures alongside it.

**Exit:** a child can see who moved, what bonus was missed, what was kept and when another chance begins.

### Task 7 — Two-player co-op and existing turns

**Modify:** `src/games/freeze.ts`, `src/freeze-hud.ts`, `src/freeze-ar.ts`, Freeze configuration/briefing in `src/main.tsx`, `src/moon-catalog.ts`, and Freeze setup wording in `src/setup.tsx` as needed.

1. Add two-seat input fixtures at unequal sample rates and body scales; verify independent movement/coins and one shared clock.
2. Use one contained camera view. Put each person's coin counter on the corresponding side; distinguish glove marks/text as well as color.
3. Make Together explicitly cooperative for the new Freeze rules. Do not set generic `team=true` and duplicate a shared score into each profile. Remove versus winner language/crown only for this co-op case.
4. Show missing seat identity in recovery; stop both until steady. If people cross/occlude, require returning to their assigned sides instead of transferring identity or rewards.
5. Preserve Take turns: each physical turn is a fresh solo five-cycle round, with results attributed to the correct selected profile. Returning Home mid-turn must not award unplayed cycles or overwrite another profile.
6. Update instructions to explain individual coins/shared glow and no deductions. Preserve unrelated music/accessory settings where compatible; do not let old minimal gear preferences silently remove the new glove identity.

**Exit:** P2's wobble cannot affect P1's award, and no two-person display duplicates or shrinks the camera.

### Task 8 — Versioned scores, stars and sticker persistence

**Create:** `src/freeze-session.ts`, `src/freeze-session.test.ts`.
**Modify:** `src/kit.ts`, `src/stage.tsx`, `src/stats.ts`, `src/meta.ts`, score/variant/finish/round types in `src/main.tsx`, `package.json`.

1. Write a mixed database fixture: legacy Freeze scores, other-game sessions, new solo, new co-op, and two distinct profiles.
2. Add RED cases proving old/new best scores remain separate, new star targets are reachable, personal co-op scores are not duplicated, old rows survive save/load and Ice Cold belongs only to its achiever.
3. Add optional typed round details to `onEnd`, thread them through Stage and turns accumulation, validate personal facts, and record them with the corresponding session row. Keep the optional argument backward-compatible with every game.
4. Introduce a single game-aware score-variant resolver; replace Freeze-relevant best/goal/unlock/result paths consistently. Ensure `+coop` is not mistaken for the generic `+team` score multiplier.
5. Implement `[5,10,15]` targets for this rule version and stage-1 preview briefing. Keep old progress available and aggregate equivalent Freeze star ratings using a maximum, without erasing legacy earned badges.
6. Derive Ice Cold collection recognition from validated personal facts. Do not derive it from score alone: 9 coins can come from different combinations of dance/hold awards.
7. Run session/rules tests, catalog/profile/meta-related checks, TypeScript and both players' save/reload flows.

**Exit:** exact once-only personal recording, fair new progression and unchanged legacy data/other-game scores.

### Task 9 — Finale, results and replay

**Modify:** Freeze result handling in `src/main.tsx`, `src/freeze-hud.ts`, `src/freeze-hud.css`, `src/moon-catalog.ts`.

1. Finalize after exactly five cycles; emit one result and stop/gate the soundtrack through owned cleanup.
2. Show Star Coins, clean-freeze count and earned sticker per player, plus the shared disco-glow result for co-op. Label existing progression stars/XP/activity points distinctly and keep them secondary.
3. Give a proportionate finale for 0–5 glow segments without a failure/elimination screen or unearned coin cascade.
4. Make Play again start a fresh state/round identity, clear prior effects/eligibility and use a validated alternate authored sequence. Restore setup/recovery when framing is no longer valid.
5. Verify restart, Home and Take turns around finale/async asset loading; neither old round nor delayed audio may update the new round.

**Exit:** understandable completion and an immediate reliable replay path.

### Task 10 — End-to-end, accessibility and performance validation

**Create:** `tools/test-freeze-party.mjs`, `docs/qa/2026-12-01-freeze-party-validation.md`.
**Update only obsolete Freeze assertions:** `tools/test-motion-feedback.mjs`, `tools/test-moon-experience.mjs`, `tools/test-player-setup.mjs`, `tools/test-dance-audio.mjs` and `tools/test-playable-worlds.mjs` where the old host/panel was deliberately removed.

1. Drive real input observations through the app's existing injected-camera harness. Do not call a success handler directly and call that contact/movement verification.
2. Cover dance below/at threshold, grace movement, jitter, confirmed wobble, recovery of stance without same-stop bonus, next-stop reset, 15-coin cap, personal co-op settlement, partial shared fill and third clean-hold sticker.
3. Cover missing hand/foot, absent player, stale receipt/capture, unequal two-player cadence, sample gap, crossing/return, manual pause, tracking loss, dropped tracking during restart countdown, background tab and exit while audio/model work is pending.
4. Capture actual runtime solo/co-op states at 1280×720, 1920×1080 and an actual target tablet landscape viewport. Inspect reduced motion and Effects off. Check keyboard pause/replay and announce phase/reward changes only once; never announce each tracking frame or particle.
5. Record several consecutive rounds and game switches with normal/low effects. Initial goal: sustained rendering at least 30 fps on the chosen tablet, no accumulating scene nodes/listeners, no new mid-round shader compilation after warmup, and no score dependence on render rate. Record p50/p95 frame time and input age separately; do not substitute desktop simulator speed for device evidence.
6. If two-player tracking cannot satisfy freshness/readability, reduce optional graphics work and measure again. Do not conceal input delay with longer queues or automatic success.
7. Run the focused and full checks below. Inspect failures before modifying expectations; removed legacy visuals do not justify weakening actual gameplay assertions.

**Exit:** automated behavior evidence plus inspected real runtime layouts. Physical tablet/TV acceptance remains separately identified if unavailable.

### Task 11 — Family review and preview handoff

**Modify:** validation notes and `progress.md` with only this feature's evidence.

1. Deliver an isolated preview after all relevant checks pass. Use the existing deployment workflow when a preview is requested; do not merge/promote production as part of implementing a prototype.
2. Test one 8-year-old, another player in the 6–10 range and a mixed child/adult pairing where available. Observe instructions understood, perceived fairness, glove placement and who is blamed when tracking is lost.
3. Let participants choose replay, another game or finishing. Repeat short sessions on different days; distinguish adult prompting from spontaneous requests to return.
4. Record whether children can explain Star Coins, the missed +2 and the shared glow. Tune motion tolerance/phase timing from the observed cases, rerunning affected tests.
5. Handoff actual gameplay captures and a short remaining-issues list. Broader stage/character/party expansion follows only after this first experience earns replay interest.

**Exit:** a concrete preview and honest evidence of what works, with remaining hardware/playtest gates visible.

## 7. Verification commands and expected outcomes

Run commands from the selected project root. These are future implementation checks; this planning pass has not run or passed the new game tests.

```bash
node src/freeze-rules.test.ts
node src/freeze-motion.test.ts
node src/freeze-session.test.ts
node src/freeze-projection.test.ts
npm run check
npm run build
```

Expected: focused assertions and the repository checks exit 0; build succeeds. Include the projection test in `check` only if its helper/test is introduced. Note existing build warnings separately rather than claiming pristine output without inspecting it.

Start the development server in a separate terminal/process:

```bash
npm run dev -- --host 127.0.0.1 --port 5180
```

Then run browser checks with an explicit URL so scripts do not use inconsistent default ports:

```bash
AR_GAME_TEST_URL=http://127.0.0.1:5180/?sim node tools/test-freeze-party.mjs
AR_GAME_TEST_URL=http://127.0.0.1:5180/ node tools/test-player-setup.mjs
AR_GAME_TEST_URL=http://127.0.0.1:5180/ node tools/test-motion-feedback.mjs
AR_GAME_TEST_URL=http://127.0.0.1:5180/ node tools/test-playable-worlds.mjs
AR_GAME_TEST_URL=http://127.0.0.1:5180/?sim node tools/test-dance-audio.mjs
```

Expected: no page exceptions; once-only personal rewards, recovery/audio lifecycle and unrelated game interactions pass. The new harness must bypass/setup simulation intentionally and inject sample timestamps/sequences when replacing real workers; it must not accidentally validate stale data. If Playwright is supplied externally, use the existing `AR_PLAYWRIGHT_MODULE` mechanism with a verified module path. Follow the available browser skill/tool permissions; a sandbox launch denial is an environment issue, not a game failure.

Commit by coherent task after relevant checks pass. Stage explicit task files only, never a blanket `git add .` over the pre-existing dirty tree. Record commit IDs in the validation note; this plan itself does not require a commit or deployment.

## 8. Release acceptance checklist

Checked items have automated fixture evidence. Unchecked visual/tolerance/device items still require real-camera family acceptance; the local preview is not a release sign-off.

- [ ] Solo live AR fills the stage, fits the body and contains the disco scene.
- [ ] Two-player uses one wide live view; identity and coin ownership are clear.
- [ ] Four glitter gloves align with actual hands; uncertain/stale gloves disappear.
- [ ] Dance/stop cues agree with music and optional motion.
- [ ] Grace/jitter are tolerated; meaningful motion is recognized at the target tracker rates.
- [x] One wobble cracks only that player's aura, misses only that stop's +2 and never deducts earned coins.
- [x] Partner can still score; mixed 9/7 outcome and partial shared fill are correct.
- [x] Five cycles cap personal coins at 15 and group coins at 30.
- [x] Ice Cold is awarded on the third cumulative clean hold, once per seat/round, and persists per profile correctly.
- [x] Manual pause/tracking recovery/restart cannot duplicate or erase rewards.
- [x] Lost tracking is never treated as motion or a clean hold; countdown/recovery wording is coherent.
- [x] Old scores and badges remain intact and new coin scores use a distinct version.
- [x] New coin goals are reachable; activity points and progression stars are labeled separately.
- [x] Reduced motion/low effects retain all rules and necessary feedback.
- [x] Focused tests, repository checks/build and affected browser suites pass on the implementation revision.
- [ ] Real tablet-to-TV solo/co-op play, camera alignment and latency have been checked, or are explicitly still pending.
- [ ] Children understand the outcome and have a free opportunity to choose replay.

## 9. Risks and decisions to record during implementation

| Risk/input | Response |
|---|---|
| Exact tablet/phone, browser, camera and wired/wireless path are unspecified | Record the household setup at Task 0; verify actual video-output support and assess wireless separately |
| Two tracker routes may produce unequal cadence/input age | Sample-driven rules, independent normalization, measured freshness and valid-time handling |
| Prototype geometry suggests a convincing glove without proving real alignment | Require camera-space proof on real hands before polishing effects |
| New 15-coin scale conflicts with legacy progression/team assumptions | Versioned session variant, personal results, explicit new goals and compatibility fixtures |
| Recovery could become a way to erase a wobble or duplicate settlement | Preserve per-cycle eligibility/settled flags across every interruption |
| Persisting a new sticker can accidentally reward both profiles | Store validated personal facts; derive achievements per profile |
| Glitter and cue movement obscure stillness or strain tablet rendering | Short pooled effects, freeze clearing, reduced-motion path and measured budgets |
| More rewards may still fail to create replay interest | Test the whole round with children before expanding stages, cast or currencies |

The heart motif and additional stickers remain optional creative follow-ups. Detailed tolerance tuning, exact materials and final sound selection can be resolved within the reviewed behavior; changes to scoring, co-op ownership or failure consequences require updating this plan so the user can review the change.
