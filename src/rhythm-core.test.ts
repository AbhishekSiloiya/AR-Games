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

// Real human weight-transfer side step: stepping LEFT shifts hips left while right foot stays planted.
// Floor-anchored tracking MUST move ONLY L -> LEFT and keep planted R pinned at HOME (0.00)!
for (let i = 0; i < 12; i++) tracker.update(makeBody(), true, (t += 0.04), 6, true);
let weightShiftLeft = still;
for (let i = 0; i < 10; i++) {
  const b = makeBody(-0.06, 0, 0, 0, 0);
  b[11][0] -= 0.04; b[12][0] -= 0.04;
  b[23][0] -= 0.04; b[24][0] -= 0.04;
  weightShiftLeft = tracker.update(b, true, (t += 0.04), 6, true);
}
assert.equal(weightShiftLeft.left.pad, 'left', 'Stepping LEFT with natural hip transfer tracks L -> LEFT');
assert.equal(weightShiftLeft.right.pad, null, 'Planted right foot stays glued on HOME during hip-transfer step');
assert.ok(Math.abs(weightShiftLeft.right.dx) < 0.12, 'Planted right foot reports near-zero dx');

// When feet leave camera view, boots reset cleanly to neutral (never stuck on far pads).
const lostBody = makeBody();
lostBody[27][2] = 0.05;
const lost = tracker.update(lostBody, true, (t += 0.3), 6, true);
assert.equal(lost.feetVisible, false);
assert.deepEqual(lost.activePads, []);
assert.equal(lost.left.dx, 0);
assert.equal(lost.right.dx, 0);

// 5. Locked baseScale immunity: shoulder twists/breathing NEVER send standing feet onto BACK!
const stage2Tracker = createFloorTracker();
let ft = 0;
for (let i = 0; i < 62; i++) {
  ft += 0.035;
  stage2Tracker.update(makeBody(), true, ft, 6, false);
}
// Twist shoulders narrower by 18% while feet stay 100% still on the floor -> ZERO BACK/FRONT/LEFT/RIGHT!
for (let i = 0; i < 12; i++) {
  const twisted = makeBody();
  twisted[11][0] = 0.435;
  twisted[12][0] = 0.565;
  const res = stage2Tracker.update(twisted, true, (ft += 0.033), 6, false);
  assert.deepEqual(res.activePads, [], 'Shoulder twist never latches standing feet onto BACK or sides');
}

// Regression: Standing flat 6 inches farther back toward the sofa (both feet shift UP by 0.03 together!)
// MUST stay flat on HOME (0.00 lift) — NEVER permanently float onto FRONT / FL / FR!
for (let i = 0; i < 12; i++) stage2Tracker.update(makeBody(), true, (ft += 0.033), 6, false);
for (let i = 0; i < 10; i++) {
  const furtherBack = makeBody(0, -0.03, 0, -0.03, -0.02);
  const res = stage2Tracker.update(furtherBack, true, (ft += 0.033), 6, false);
  assert.deepEqual(res.activePads, [], 'Standing flat farther back stays glued on HOME (zero floating FRONT)');
  assert.equal(res.left.lift, 0, 'Planted left foot lift stays 0 when both feet shift equally');
  assert.equal(res.right.lift, 0, 'Planted right foot lift stays 0 when both feet shift equally');
}

// Fast outward snap triggers RIGHT via conservative velocity intent before crossing full static threshold!
let earlyTriggered: string[] = [];
for (let i = 1; i <= 4; i++) {
  const res = stage2Tracker.update(makeBody(0, 0, 0.011 * i, 0, 0), true, (ft += 0.033), 6, false);
  if (res.triggered.length) earlyTriggered = res.triggered;
}
assert.deepEqual(earlyTriggered, ['right'], 'Fast outward snap triggers RIGHT via velocity intent');

// Stage 2 left foot side integrity: never jumps onto RIGHT/FR.
for (let i = 0; i < 12; i++) stage2Tracker.update(makeBody(), true, (ft += 0.033), 6, false);
let liftStage2 = stage2Tracker.update(makeBody(), true, (ft += 0.033), 6, false);
for (let i = 0; i < 8; i++) {
  liftStage2 = stage2Tracker.update(makeBody(0, 0, 0, -0.06, -0.018), true, (ft += 0.033), 6, false);
}
assert.equal(liftStage2.left.pad, null, 'Stage 2 planted left foot stays pinned on HOME during right-leg lift');
assert.equal(liftStage2.right.pad, 'front', 'Stage 2 lifted right foot triggers FRONT cleanly');

console.log('PASS rhythm-core: locked baseScale, pure ankles, zero BACK latch, velocity intent & single-leg isolation');
