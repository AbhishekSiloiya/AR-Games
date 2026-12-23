import assert from 'node:assert/strict';
import {
  detectHandRaise,
  forearmPoseMetrics,
  forearmSmoother,
  offHandTossSample,
  tableTennisMotion,
  tableTennisSampleStatus,
  type TableTennisSample,
} from './table-tennis-motion.ts';
import { tableTennisRecovery } from './table-tennis-recovery.ts';

const pose = () => {
  const b = Array.from({ length: 33 }, () => [0.5, 0.5, 1]);
  for (const [j, x, y] of [
    [0, 0.5, 0.16],
    [11, 0.4, 0.34],
    [12, 0.6, 0.34],
    [13, 0.34, 0.48],
    [14, 0.66, 0.48],
    [15, 0.32, 0.56],
    [16, 0.68, 0.56],
    [23, 0.44, 0.62],
    [24, 0.56, 0.62],
    [27, 0.44, 0.92],
    [28, 0.56, 0.92],
  ]) b[j] = [x, y, 1];
  return b;
};

const mkSample = (at: number, b = pose(), seq = at, handOverrides: Partial<TableTennisSample['hand']> = {}): TableTennisSample => ({
  present: true,
  body: b,
  aspect: 16 / 9,
  hand: { x: 0.4, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, seen: true, t: at, ...handOverrides },
  sequence: seq,
  capturedAt: at,
  receivedAt: at,
});

// Upper-body only: missing feet never invalidate Table Tennis.
const noFeet = pose();
noFeet[27][2] = noFeet[28][2] = 0;
assert.equal(tableTennisSampleStatus(mkSample(1000, noFeet), 'right', 1000), '');

// Non-dominant hand leaving view must not block play.
const leftHidden = pose();
leftHidden[15][2] = 0;
assert.equal(tableTennisSampleStatus(mkSample(1100, leftHidden), 'right', 1100), '');
assert.notEqual(tableTennisSampleStatus(mkSample(1100, leftHidden), 'left', 1100), '');

const rightHidden = pose();
rightHidden[16][2] = 0;
assert.equal(tableTennisSampleStatus(mkSample(1200, rightHidden), 'left', 1200), '');
assert.notEqual(tableTennisSampleStatus(mkSample(1200, rightHidden), 'right', 1200), '');

// Stale capture rejected even with recent receipt.
assert.notEqual(tableTennisSampleStatus({ ...mkSample(1000), receivedAt: 1320 }, 'right', 1320), '');

// Sequence deduplication & gap rebase.
const motion = tableTennisMotion();
const first = motion.read(mkSample(2000), 'right', 2000);
assert.equal(first.valid, true);
assert.equal(first.fresh, true);
assert.equal(motion.read(mkSample(2000), 'right', 2016).fresh, false);

const swung = pose();
swung[16][0] -= 0.16;
const second = motion.read(mkSample(2050, swung, 2050, { x: 0.1, vx: -4.2 }), 'right', 2050);
assert.ok(second.speed > 2.5, `expected brisk swing speed, got ${second.speed}`);

// Long gap rebases cleanly without phantom jump velocity.
const afterGap = motion.read(mkSample(2600, pose(), 2600, { x: 0.5, vx: 0 }), 'right', 2600);
assert.equal(afterGap.speed, 0);

// Malformed non-finite coordinate rejected safely without poisoning later frames.
const bad = pose();
bad[16][0] = NaN;
const badRead = motion.read(mkSample(2650, bad, 2650), 'right', 2650);
assert.equal(badRead.valid, false);
assert.ok(Number.isFinite(badRead.speed));
assert.equal(motion.read(mkSample(2700, pose(), 2700), 'right', 2700).valid, true);

// Hands-free raise-hand detection for pre-play handedness prompt.
const leftUp = pose();
leftUp[15][1] = 0.18; // raised above left shoulder (0.34)
assert.equal(detectHandRaise(leftUp), 'left');
const rightUp = pose();
rightUp[16][1] = 0.18; // raised above right shoulder (0.34)
assert.equal(detectHandRaise(rightUp), 'right');
const bothUp = pose();
bothUp[15][1] = 0.18;
bothUp[16][1] = 0.18;
assert.equal(detectHandRaise(bothUp), null, 'ambiguous both hands up picks neither');
assert.equal(detectHandRaise(pose()), null);

// Non-blocking compact recovery cadence: 350ms steady framing to return.
const rec = tableTennisRecovery();
assert.equal(rec.active, false);
rec.start(1000);
assert.equal(rec.active, true);
assert.equal(rec.update(true, 1100), false);
assert.equal(rec.update(false, 1200), false);
assert.equal(rec.update(true, 1300), false);
assert.equal(rec.update(true, 1660), true);
assert.equal(rec.active, false);

// Forearm tilt & arm extension metrics stay bounded and respond to tilt/reach.
const tiltedRight = pose();
tiltedRight[14] = [0.64, 0.48, 1];
tiltedRight[16] = [0.76, 0.36, 1]; // tilted outward right
const metricsRight = forearmPoseMetrics(tiltedRight, 'right', 16 / 9);
assert.ok(metricsRight.forearmAngle > 25 && metricsRight.forearmAngle <= 56);
assert.ok(metricsRight.extension >= 0 && metricsRight.extension <= 1);

// Forearm smoother damps single-frame spikes cleanly instead of snapping instantaneously.
const smoother = forearmSmoother();
assert.equal(smoother.update({ forearmAngle: 0, extension: 0 }, 1 / 60).forearmAngle, 0);
const damped = smoother.update({ forearmAngle: 50, extension: 1 }, 1 / 60);
assert.ok(damped.forearmAngle > 1 && damped.forearmAngle < 20, `expected damped forearm step, got ${damped.forearmAngle}`);

// Off-hand toss sensor detects gentle upward throw cleanly and stays safe when unseen.
const idleToss = offHandTossSample({ x: -0.35, y: -0.1, vx: 0, vy: 0.2, seen: true }, 'right');
assert.equal(idleToss.seen, true);
assert.equal(idleToss.tossing, false);
const liftedToss = offHandTossSample({ x: -0.35, y: 0.2, vx: 0, vy: 2.2, seen: true }, 'right');
assert.equal(liftedToss.tossing, true);
const hiddenToss = offHandTossSample({ x: 0, y: 0, vx: 0, vy: 5, seen: false }, 'right');
assert.equal(hiddenToss.seen, false);
assert.equal(hiddenToss.tossing, false);

console.log('PASS table tennis motion & recovery: handed joint checks, non-dominant immunity, dedupe, raise-hand detect, forearm smoothing, off-hand toss and compact recovery.');
