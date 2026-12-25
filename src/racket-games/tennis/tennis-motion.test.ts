import assert from 'node:assert/strict';
import {
  calibrateBodyProportions,
  detectHandRaise,
  sortDoublesPlayers,
  tennisMotionTracker,
} from './tennis-motion.ts';

function poseBody(opts: {
  cx?: number;
  shoulderSpan?: number;
  torso?: number;
  hipYShift?: number;
  rightWrist?: [number, number, number];
  leftWrist?: [number, number, number];
  legs?: boolean;
}) {
  const cx = opts.cx ?? 0.5;
  const sw = opts.shoulderSpan ?? 0.22;
  const torso = opts.torso ?? 0.26;
  const shY = 0.3 + (opts.hipYShift ?? 0);
  const hipY = shY + torso;
  const b = Array.from({ length: 33 }, () => [cx, 0.5, 1]);
  b[11] = [cx + sw / 2, shY, 1];
  b[12] = [cx - sw / 2, shY, 1];
  b[15] = opts.leftWrist ?? [cx + sw * 0.75, shY + 0.14, 1];
  b[16] = opts.rightWrist ?? [cx - sw * 0.75, shY + 0.14, 1];
  b[23] = [cx + sw * 0.32, hipY, 1];
  b[24] = [cx - sw * 0.32, hipY, 1];
  const lv = opts.legs === false ? 0 : 1;
  b[25] = [cx + sw * 0.32, hipY + 0.18, lv];
  b[26] = [cx - sw * 0.32, hipY + 0.18, lv];
  b[27] = [cx + sw * 0.32, hipY + 0.34, lv];
  b[28] = [cx - sw * 0.32, hipY + 0.34, lv];
  return b;
}

// 1. Kid vs adult calibration scales fairly.
const adultCal = calibrateBodyProportions(poseBody({ shoulderSpan: 0.22, torso: 0.28 }))!;
const kidCal = calibrateBodyProportions(poseBody({ shoulderSpan: 0.12, torso: 0.16 }))!;
assert.ok(kidCal.scale > adultCal.scale, 'smaller shoulder span gets larger fairness scale');
assert.equal(adultCal.legsVisible, true);

// 2. Tight-room fallback when legs leave view.
const upperOnlyCal = calibrateBodyProportions(poseBody({ legs: false }))!;
assert.equal(upperOnlyCal.legsVisible, false);
const tracker = tennisMotionTracker();
const r1 = tracker.read(
  { present: true, body: poseBody({ legs: false }), aspect: 16 / 9, sequence: 1, capturedAt: 1000, receivedAt: 1005 },
  'right',
  upperOnlyCal,
  1010,
);
assert.equal(r1.valid, true, 'upper-body-only room stays playable');
assert.equal(r1.upperBodyOnly, true);

// 3. Swing velocity & toss serve detection.
const r2 = tracker.read(
  {
    present: true,
    body: poseBody({ rightWrist: [0.22, 0.26, 1], leftWrist: [0.64, 0.16, 1] }),
    aspect: 16 / 9,
    sequence: 2,
    capturedAt: 1060,
    receivedAt: 1065,
  },
  'right',
  adultCal,
  1070,
);
assert.ok(r2.speed > 0.5, 'active swing computes positive speed');
assert.equal(r2.tossUp, true, 'raised off-hand triggers toss serve');

// 4. Jump detection relative to standing hip baseline.
const jumpRead = tracker.read(
  {
    present: true,
    body: poseBody({ hipYShift: -0.09 }),
    aspect: 16 / 9,
    sequence: 3,
    capturedAt: 1120,
    receivedAt: 1125,
  },
  'right',
  adultCal,
  1130,
);
assert.equal(jumpRead.jumping, true, 'vertical hip rise triggers jump serve');

// 5. Duplicate sequence produces fresh: false.
const dup = tracker.read(
  {
    present: true,
    body: poseBody({ hipYShift: -0.09 }),
    aspect: 16 / 9,
    sequence: 3,
    capturedAt: 1120,
    receivedAt: 1125,
  },
  'right',
  adultCal,
  1140,
);
assert.equal(dup.fresh, false);

// 6. Stale frame rejected safely.
const stale = tracker.read(
  { present: true, body: poseBody({}), aspect: 16 / 9, sequence: 4, capturedAt: 1000, receivedAt: 1000 },
  'right',
  adultCal,
  1500,
);
assert.equal(stale.valid, false);

// 7. 2-player local co-op doubles anti-swap lane sorting.
const pLeft = { id: 'p1', present: true, body: poseBody({ cx: 0.72 }) }; // mirrored screen-left
const pRight = { id: 'p2', present: true, body: poseBody({ cx: 0.28 }) }; // mirrored screen-right
const [slot0, slot1] = sortDoublesPlayers([pRight, pLeft]);
assert.equal(slot0?.id, 'p1');
assert.equal(slot1?.id, 'p2');

// 8. Hands-free raise-hand detector.
assert.equal(detectHandRaise(poseBody({ leftWrist: [0.64, 0.14, 1] })), 'left');
assert.equal(detectHandRaise(poseBody({ rightWrist: [0.36, 0.14, 1] })), 'right');

console.log('PASS lawn tennis motion: kid/adult scaling, upper-body fallback, swing, toss, jump, dedupe, stale & doubles lane sorting.');
