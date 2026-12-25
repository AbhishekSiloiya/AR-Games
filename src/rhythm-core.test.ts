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

// 1. Option 2 pad contract: 6 clean webcam-native controls (NO squats, NO FL/FR/BACK!).
const ids = new Set(STEP_PADS.map((p) => p.id));
assert.equal(STEP_PADS.length, 6);
for (const expected of ['left', 'right', 'lhand', 'rhand', 'clap', 'jump']) {
  assert.ok(ids.has(expected as never), `Option 2 defines pad ${expected}`);
}

// 2. Stage progression: S1 hands+feet (88 BPM), S3 adds clap, S4+ adds jump, all strictly sorted!
const s1 = buildStepGridChart(1);
assert.equal(s1.song.bpm, 88);
assert.ok(s1.events.length >= 16);
assert.ok(s1.events.some((e) => e.pad === 'lhand' || e.pad === 'rhand'), 'Stage 1 includes air hands');
assert.ok(s1.events.every((e) => !['clap', 'jump'].includes(e.pad)), 'Stage 1 omits clap & jump');

const s3 = buildStepGridChart(3);
assert.ok(s3.events.some((e) => e.pad === 'clap'), 'Stage 3 adds CLAP');
assert.ok(!s3.events.some((e) => e.pad === 'jump'), 'Stage 3 keeps jump for Stage 4+');

const s4 = buildStepGridChart(4);
assert.ok(s4.events.some((e) => e.pad === 'jump'), 'Stage 4 adds JUMP');

for (let st = 1; st <= 5; st++) {
  const c = buildStepGridChart(st);
  for (let i = 1; i < c.events.length; i++) {
    assert.ok(c.events[i].timeSec > c.events[i - 1].timeSec, `Stage ${st} events strictly increase`);
  }
}

// 3. Timing judgements, Early/Late cue, multiplier ramp & once-only hit gating.
assert.equal(judgeTiming(0.02), 'perfect');
assert.equal(timingCue(0.02), 'spot');
assert.equal(timingCue(-0.18), 'early');
assert.equal(timingCue(0.18), 'late');
assert.equal(judgeTiming(-0.16), 'great');
assert.equal(judgeTiming(0.26), 'good');
assert.equal(judgeTiming(RHYTHM_WINDOWS.good + 0.05), 'miss');
assert.equal(multiplierFor(28), 8);
assert.equal(grooveLabel(95).label, 'OVERDRIVE');

const session = createRhythmSession([
  { id: 'e1', beat: 4, timeSec: 2.0, pad: 'clap', zone: 'air', section: 'drop' },
  { id: 'e2', beat: 5, timeSec: 2.5, pad: 'jump', zone: 'wave', section: 'drop' },
]);
assert.equal(session.hit('clap', 2.02)?.judgement, 'perfect');
assert.equal(session.hit('clap', 2.04), null, 'Same clap cannot score twice');
assert.equal(session.sweepMisses(2.95)[0]?.pad, 'jump');
assert.equal(session.stats.miss, 1);

// 4. Full 3-tap personal reach onboarding + all 6 moves with ZERO cross-talk!
const tracker = createFloorTracker();
const makeBody = (opts: {
  lx?: number; ly?: number; rx?: number; ry?: number;
  hipX?: number; hipY?: number;
  lw?: [number, number]; rw?: [number, number];
} = {}) => {
  const b = Array.from({ length: 33 }, () => [0.5, 0.5, 1]);
  const hipX = opts.hipX ?? 0;
  const hipY = opts.hipY ?? 0;
  b[11] = [0.42 + hipX, 0.30 + hipY, 1];
  b[12] = [0.58 + hipX, 0.30 + hipY, 1];
  b[15] = opts.lw ? [opts.lw[0], opts.lw[1], 1] : [0.38 + hipX, 0.54 + hipY, 1];
  b[16] = opts.rw ? [opts.rw[0], opts.rw[1], 1] : [0.62 + hipX, 0.54 + hipY, 1];
  b[23] = [0.44 + hipX, 0.58 + hipY, 1];
  b[24] = [0.56 + hipX, 0.58 + hipY, 1];
  b[27] = [0.45 + (opts.lx ?? 0), 0.86 + (opts.ly ?? 0), 1];
  b[28] = [0.55 + (opts.rx ?? 0), 0.86 + (opts.ry ?? 0), 1];
  return b;
};

let t = 0;
// Partial foot badge readiness
const partial = makeBody();
partial[28][2] = 0.05;
const ps = tracker.update(partial, true, (t += 0.035), true, true);
assert.equal(ps.leftInSpot, true);
assert.equal(ps.rightInSpot, false);
assert.equal(ps.homeLocked, false);

// Step 0: Hold HOME steady 1.5s -> locks HOME, advances to tapLeft
for (let i = 0; i < 46; i++) tracker.update(makeBody(), true, (t += 0.035), true, true);
const atTapL = tracker.update(makeBody(), true, (t += 0.035), true, true);
assert.equal(atTapL.homeLocked, true);
assert.equal(atTapL.calStage, 'tapLeft');
assert.equal(atTapL.calibrated, false);

// Step 1/3: Tap LEFT foot out (personalized reach recorded!)
for (let i = 0; i < 8; i++) tracker.update(makeBody({ lx: -0.06 }), true, (t += 0.035), true, true);
const atTapR = tracker.update(makeBody(), true, (t += 0.035), true, true);
assert.equal(atTapR.calStage, 'tapRight');

// Step 2/3: Tap RIGHT foot out
for (let i = 0; i < 8; i++) tracker.update(makeBody({ rx: 0.06 }), true, (t += 0.035), true, true);
const atClap = tracker.update(makeBody(), true, (t += 0.035), true, true);
assert.equal(atClap.calStage, 'clap');

// Step 3/3: High clap completes personalized calibration!
let done = atClap;
for (let i = 0; i < 5; i++) done = tracker.update(makeBody({ lw: [0.49, 0.22], rw: [0.51, 0.22] }), true, (t += 0.035), true, true);
assert.equal(done.calibrated, true);
assert.equal(done.calStage, 'ready');

// Return neutral -> ZERO phantom triggers
for (let i = 0; i < 12; i++) done = tracker.update(makeBody(), true, (t += 0.035), true, true);
assert.deepEqual(done.activePads, [], 'Standing calm produces zero phantom triggers');

// Weight-transfer LEFT foot step: ONLY L -> LEFT, planted R stays at HOME!
let leftTrig: string[] = [];
let leftState = done;
for (let i = 0; i < 8; i++) {
  leftState = tracker.update(makeBody({ lx: -0.06, hipX: -0.04 }), true, (t += 0.035), true, true);
  if (leftState.triggered.length) leftTrig = leftState.triggered;
}
assert.deepEqual(leftTrig, ['left']);
assert.equal(leftState.right.pad, null, 'Planted right foot stays glued on HOME');

// Return home, test Air L HAND only
for (let i = 0; i < 12; i++) tracker.update(makeBody(), true, (t += 0.035), true, true);
const lHandRes = tracker.update(makeBody({ lw: [0.30, 0.18] }), true, (t += 0.035), true, true);
assert.deepEqual(lHandRes.triggered, ['lhand'], 'Raised left wrist triggers L HAND');

// Non-sticky release: dropping wrist slightly back to comfortable chest height releases immediately!
let relState = lHandRes;
for (let i = 0; i < 6; i++) relState = tracker.update(makeBody({ lw: [0.30, 0.34] }), true, (t += 0.035), true, true);
assert.equal(relState.lhand.active, false, 'Lowering hand slightly below shoulder releases without sticking');
assert.ok(relState.lhand.x > 0.2 && relState.lhand.x < 0.4, 'Exposes smoothed wrist X for free-flowing drumstick');

// Return home, test Air R HAND only
for (let i = 0; i < 12; i++) tracker.update(makeBody(), true, (t += 0.035), true, true);
const rHandRes = tracker.update(makeBody({ rw: [0.70, 0.18] }), true, (t += 0.035), true, true);
assert.deepEqual(rHandRes.triggered, ['rhand'], 'Raised right wrist triggers R HAND');

// Return home, test CLAP (does NOT trigger lhand, rhand, or jump!)
for (let i = 0; i < 12; i++) tracker.update(makeBody(), true, (t += 0.035), true, true);
const clapRes = tracker.update(makeBody({ lw: [0.49, 0.22], rw: [0.51, 0.22] }), true, (t += 0.035), true, true);
assert.deepEqual(clapRes.triggered, ['clap'], 'High clap triggers CLAP only (no hand/jump cross-fire)');

// Return home, test JUMP (both feet rise + hips rise -> ONLY jump!)
for (let i = 0; i < 12; i++) tracker.update(makeBody(), true, (t += 0.035), true, true);
let jumpTrig: string[] = [];
for (let i = 0; i < 10; i++) {
  const res = tracker.update(makeBody({ ly: -0.09, ry: -0.09, hipY: -0.06 }), true, (t += 0.035), true, true);
  if (res.triggered.length) jumpTrig = res.triggered;
}
assert.deepEqual(jumpTrig, ['jump'], 'Two-foot hop triggers JUMP only');

console.log('PASS rhythm-core V2: 3-tap personal reach, hands L/R, clap, jump & zero cross-talk');
