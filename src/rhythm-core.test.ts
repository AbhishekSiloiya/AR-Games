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

// 4. Camera floor tracker: auto-calibrates HOME stance, triggers step once on entry, re-arms on return.
const tracker = createFloorTracker();
const makeBody = (axOffset = 0, ayOffset = 0, hipOffset = 0) => {
  const b = Array.from({ length: 33 }, () => [0.5, 0.5, 1]);
  b[11] = [0.42, 0.30, 1];
  b[12] = [0.58, 0.30, 1];
  b[23] = [0.44, 0.58 + hipOffset, 1];
  b[24] = [0.56, 0.58 + hipOffset, 1];
  b[27] = [0.45 + axOffset, 0.86 + ayOffset, 1];
  b[28] = [0.55 + axOffset, 0.86 + ayOffset, 1];
  return b;
};

let t = 0;
for (let i = 0; i < 14; i++) {
  t += 0.03;
  tracker.update(makeBody(0, 0, 0), true, t, 6, true);
}
const stepRight = tracker.update(makeBody(0.11, 0, 0), true, (t += 0.3), 6, true);
assert.equal(stepRight.calibrated, true);
assert.equal(stepRight.activePad, 'right');
assert.deepEqual(stepRight.triggered, ['right']);

const heldRight = tracker.update(makeBody(0.11, 0, 0), true, (t += 0.3), 6, true);
assert.deepEqual(heldRight.triggered, [], 'Holding on pad does not repeat-trigger');

tracker.update(makeBody(0, 0, 0), true, (t += 0.3), 6, true);
const jump = tracker.update(makeBody(0, -0.05, -0.08), true, (t += 0.3), 6, true);
assert.deepEqual(jump.triggered, ['jump'], 'Sharp upward rise triggers jump cue');

console.log('PASS rhythm-core: Option A 3x3 pads, 88-138 BPM charts, once-only judge & auto-calibrated floor tracker');
