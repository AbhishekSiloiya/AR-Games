import assert from 'node:assert/strict';
import {
  RHYTHM_WINDOWS,
  STEP_PADS,
  buildStepGridChart,
  createFloorTracker,
  createRhythmSession,
  grooveLabel,
  judgeTiming,
  multiplierFor,
  timingCue,
} from './rhythm-core.ts';

// 1. Pad layout contract for Option A (6 active pads inside 3x3 matrix + center HOME left free).
assert.equal(STEP_PADS.length, 6, 'Option A defines exactly 6 active foot pads');
assert.ok(!STEP_PADS.some((p) => p.row === 1 && p.col === 1), 'Center (1,1) stays free for HOME / JUMP');

// 2. Stage 1 starts gently (3 pads, no jump, 88 BPM Warmup Groove); Stage 2 unlocks all 6 pads; Stage 3+ adds jump.
const s1 = buildStepGridChart(1);
assert.equal(s1.song.bpm, 88, 'Stage 1 uses 88 BPM Warmup Groove');
assert.ok(s1.events.length >= 16, 'Stage 1 generates playable chart');
assert.ok(
  s1.events.every((e) => ['left', 'front', 'right'].includes(e.pad)),
  'Stage 1 limits notes to left/front/right',
);

const s2 = buildStepGridChart(2);
assert.equal(s2.song.bpm, 112, 'Stage 2 uses 112 BPM Neon Drive');
const s2Pads = new Set(s2.events.map((e) => e.pad));
for (const expected of ['fl', 'front', 'fr', 'left', 'right', 'back']) {
  assert.ok(s2Pads.has(expected as never), `Stage 2 includes pad ${expected}`);
}

const s3 = buildStepGridChart(3);
assert.ok(s3.events.some((e) => e.pad === 'jump'), 'Stage 3 includes jump cues');

// Charts are strictly sorted by time and never produce impossible negative times.
for (let st = 1; st <= 5; st++) {
  const c = buildStepGridChart(st);
  for (let i = 1; i < c.events.length; i++) {
    assert.ok(c.events[i].timeSec > c.events[i - 1].timeSec, `Stage ${st} events strictly increase in time`);
  }
}

// 3. Timing judgements, multiplier ramp & once-only hit gating.
assert.equal(judgeTiming(0.02), 'perfect');
assert.equal(timingCue(0.02), 'spot');
assert.equal(timingCue(-0.18), 'early');
assert.equal(timingCue(0.18), 'late');
assert.equal(judgeTiming(-0.15), 'great');
assert.equal(judgeTiming(0.24), 'good');
assert.equal(judgeTiming(RHYTHM_WINDOWS.good + 0.05), 'miss');
assert.equal(multiplierFor(0), 1);
assert.equal(multiplierFor(5), 2);
assert.equal(multiplierFor(10), 4);
assert.equal(multiplierFor(28), 8);
assert.equal(grooveLabel(95).label, 'OVERDRIVE');

const session = createRhythmSession([
  { id: 'e1', beat: 4, timeSec: 2.0, pad: 'front', kind: 'foot', section: 'verse' },
  { id: 'e2', beat: 5, timeSec: 2.5, pad: 'left', kind: 'foot', section: 'verse' },
]);
const hit1 = session.hit('front', 2.03);
assert.equal(hit1?.judgement, 'perfect');
assert.equal(hit1?.points, 300);
assert.equal(session.hit('front', 2.04), null, 'Same note cannot score twice');

const missed = session.sweepMisses(2.9);
assert.equal(missed.length, 1);
assert.equal(missed[0].eventId, 'e2');
assert.equal(missed[0].judgement, 'miss');
assert.equal(session.stats.combo, 0);
assert.equal(session.stats.miss, 1);

// 4. Camera floor tracker: independent two-foot tracking, lift-to-FRONT in Stage 1, no hold-repeat, jump!
const tracker = createFloorTracker();
const makeBody = (lxOff = 0, lyOff = 0, rxOff = 0, ryOff = 0, hipOffset = 0) => {
  const b = Array.from({ length: 33 }, () => [0.5, 0.5, 1]);
  b[11] = [0.42, 0.30, 1];
  b[12] = [0.58, 0.30, 1];
  b[23] = [0.44, 0.58 + hipOffset, 1];
  b[24] = [0.56, 0.58 + hipOffset, 1];
  b[27] = [0.45 + lxOff, 0.86 + lyOff, 1];
  b[28] = [0.55 + rxOff, 0.86 + ryOff, 1];
  return b;
};

let t = 0;
// Partial foot visibility shows independent L FOOT / R FOOT onboarding readiness.
const onlyLeft = makeBody();
onlyLeft[28][2] = 0.05;
const partial = tracker.update(onlyLeft, true, (t += 0.035), 3, false);
assert.equal(partial.calibrated, false);
assert.equal(partial.leftInSpot, true, 'Left foot badge turns ready independently');
assert.equal(partial.rightInSpot, false, 'Missing right foot stays unready');

// 1.8s deliberate calm sweet-spot hold required to lock HOME.
for (let i = 0; i < 62; i++) {
  t += 0.035;
  tracker.update(makeBody(), true, t, 6, true);
}
// Standing completely still after sweet-spot lock produces ZERO phantom triggers!
const still = tracker.update(makeBody(), true, (t += 0.035), 3, false);
assert.equal(still.calibrated, true);
assert.equal(still.leftInSpot, true);
assert.equal(still.rightInSpot, true);
assert.equal(still.calibrationProgress, 1);
assert.deepEqual(still.activePads, [], 'Standing still never triggers phantom FRONT/LEFT/RIGHT');
assert.deepEqual(still.triggered, []);

// Feed a few steady step frames so EMA settles cleanly (just like real 30-60fps camera motion).
let stepRight = still;
for (let i = 0; i < 6; i++) {
  const res = tracker.update(makeBody(0, 0, 0.09, 0, 0), true, (t += 0.04), 6, true);
  if (res.triggered.length) stepRight = res;
}
const endRight = tracker.update(makeBody(0, 0, 0.09, 0, 0), true, (t += 0.04), 6, true);
assert.equal(endRight.left.pad, null, 'Anchor left foot stays on HOME');
assert.equal(endRight.right.pad, 'right', 'Moving right foot hits RIGHT pad');
assert.deepEqual(stepRight.triggered, ['right']);

const heldRight = tracker.update(makeBody(0, 0, 0.09, 0, 0), true, (t += 0.3), 6, true);
assert.deepEqual(heldRight.triggered, [], 'Holding on pad does not repeat-trigger');

// Return home smoothly, then verify deliberate foot lift hits FRONT in Stage 1.
for (let i = 0; i < 10; i++) tracker.update(makeBody(), true, (t += 0.04), 3, false);
let liftFront = still;
for (let i = 0; i < 10; i++) {
  const res = tracker.update(makeBody(0, -0.055, 0, 0, 0), true, (t += 0.04), 3, false);
  if (res.triggered.length) liftFront = res;
}
assert.deepEqual(liftFront.triggered, ['front'], 'Deliberate foot lift triggers FRONT in Stage 1');

// Regression: Lifting ONLY the right leg WITH natural hip rise/tilt must NEVER drag the planted left foot!
for (let i = 0; i < 12; i++) tracker.update(makeBody(), true, (t += 0.04), 3, false);
let rightFront = still;
let rightEnd = still;
for (let i = 0; i < 10; i++) {
  const res = tracker.update(makeBody(0, 0, 0, -0.06, -0.018), true, (t += 0.04), 3, false);
  if (res.triggered.length) rightFront = res;
  rightEnd = res;
}
assert.equal(rightEnd.left.pad, null, 'Planted left foot stays glued to HOME during right-leg lift');
assert.equal(rightEnd.right.pad, 'front', 'Lifted right foot alone owns FRONT');
assert.deepEqual(rightFront.triggered, ['front'], 'Right-leg lift triggers FRONT once (never jump)');

for (let i = 0; i < 10; i++) tracker.update(makeBody(), true, (t += 0.04), 6, true);
let jump = still;
for (let i = 0; i < 10; i++) {
  const res = tracker.update(makeBody(0, -0.09, 0, -0.09, -0.06), true, (t += 0.04), 6, true);
  if (res.triggered.length) jump = res;
}
assert.deepEqual(jump.triggered, ['jump'], 'Sharp upward rise triggers jump cue');

// Shift player sideways on the rug: hip-relative boots stay near HOME instead of flying away!
tracker.update(makeBody(0.05, 0, 0.05, 0, 0), true, (t += 0.3), 6, true);
const shifted = tracker.update(
  (() => {
    const b = makeBody(0.08, 0, 0.08, 0, 0);
    b[11][0] += 0.08; b[12][0] += 0.08;
    b[23][0] += 0.08; b[24][0] += 0.08;
    return b;
  })(),
  true,
  (t += 0.3),
  6,
  true,
);
assert.ok(Math.abs(shifted.left.dx) < 0.35 && Math.abs(shifted.right.dx) < 0.35, 'Shifting body stays centered instead of flinging boots apart');

// When feet leave camera view, boots reset cleanly to neutral (never stuck on far pads).
const lostBody = makeBody();
lostBody[27][2] = 0.05;
const lost = tracker.update(lostBody, true, (t += 0.3), 6, true);
assert.equal(lost.feetVisible, false);
assert.deepEqual(lost.activePads, []);
assert.equal(lost.left.dx, 0);
assert.equal(lost.right.dx, 0);

// 5. Velocity-based INTENT trigger + tri-point ankle/heel/toe fusion catch crisp steps mid-motion!
const fastTracker = createFloorTracker();
let ft = 0;
for (let i = 0; i < 62; i++) {
  ft += 0.035;
  fastTracker.update(makeBody(), true, ft, 3, false);
}
// Move right foot ONLY 0.034 (~0.24 dx, BELOW static 0.28 threshold!) in a crisp 40ms snap:
// intent velocity fires RIGHT immediately without waiting for the foot to finish crossing!
let earlyTriggered: string[] = [];
for (let i = 1; i <= 3; i++) {
  const res = fastTracker.update(makeBody(0, 0, 0.012 * i, 0, 0), true, (ft += 0.033), 3, false);
  if (res.triggered.length) earlyTriggered = res.triggered;
}
assert.deepEqual(earlyTriggered, ['right'], 'Fast outward snap triggers RIGHT via velocity intent before crossing full threshold');

// Toe-tap test with heel (30) & toe (32) populated: crisp toe lift lifts fused right foot to FRONT!
for (let i = 0; i < 12; i++) {
  const b = makeBody();
  b[29] = [0.45, 0.87, 1]; b[31] = [0.45, 0.88, 1];
  b[30] = [0.55, 0.87, 1]; b[32] = [0.55, 0.88, 1];
  fastTracker.update(b, true, (ft += 0.033), 3, false);
}
let toeLift: string[] = [];
let toeState = fastTracker.update(makeBody(), true, (ft += 0.033), 3, false);
for (let i = 0; i < 8; i++) {
  const b = makeBody(0, 0, 0, -0.025, 0);
  b[29] = [0.45, 0.87, 1]; b[31] = [0.45, 0.88, 1];
  b[30] = [0.55, 0.84, 1]; b[32] = [0.55, 0.78, 1];
  toeState = fastTracker.update(b, true, (ft += 0.033), 3, false);
  if (toeState.triggered.length) toeLift = toeState.triggered;
}
assert.deepEqual(toeLift, ['front'], 'Tri-point ankle/heel/toe fusion catches crisp toe-tap FRONT');
assert.equal(toeState.left.pad, null, 'Planted left foot stays pinned on HOME during toe-tap');

console.log('PASS rhythm-core: One-Euro filter, tri-point fusion, velocity intent, timing cues & single-leg isolation');
