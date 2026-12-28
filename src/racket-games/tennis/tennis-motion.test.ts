import assert from 'node:assert/strict';
import {
  calibrateBodyProportions,
  detectHandRaise,
  sortDoublesPlayers,
  tennisMotionTracker,
} from './tennis-motion.ts';

/**
 * Matches `src/pose.ts` MIRRORED camera coordinates (`1 - q.x`):
 * - `x` increases left -> right on screen
 * - Odd indices (11, 15, 23, 25, 27) = screen-LEFT (player's left side in mirror)
 * - Even indices (12, 16, 24, 26, 28) = screen-RIGHT (player's right side in mirror)
 */
function poseBody(opts: {
  cx?: number;
  shoulderSpan?: number;
  torso?: number;
  hipYShift?: number;
  leftWrist?: [number, number, number];
  rightWrist?: [number, number, number];
  legs?: boolean;
}) {
  const cx = opts.cx ?? 0.5;
  const sw = opts.shoulderSpan ?? 0.22;
  const torso = opts.torso ?? 0.26;
  const shY = 0.3 + (opts.hipYShift ?? 0);
  const hipY = shY + torso;
  const b = Array.from({ length: 33 }, () => [cx, 0.5, 1]);
  b[11] = [cx - sw / 2, shY, 1];
  b[12] = [cx + sw / 2, shY, 1];
  b[15] = opts.leftWrist ?? [cx - sw * 0.75, shY + 0.14, 1];
  b[16] = opts.rightWrist ?? [cx + sw * 0.75, shY + 0.14, 1];
  b[23] = [cx - sw * 0.32, hipY, 1];
  b[24] = [cx + sw * 0.32, hipY, 1];
  const lv = opts.legs === false ? 0 : 1;
  b[25] = [cx - sw * 0.32, hipY + 0.18, lv];
  b[26] = [cx + sw * 0.32, hipY + 0.18, lv];
  b[27] = [cx - sw * 0.32, hipY + 0.34, lv];
  b[28] = [cx + sw * 0.32, hipY + 0.34, lv];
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

// 3. Mirror-faithful movement: stepping screen-RIGHT (cx increases) moves athlete RIGHT (moveX > 0)!
const stepRight = tracker.read(
  { present: true, body: poseBody({ cx: 0.68 }), aspect: 16 / 9, sequence: 2, capturedAt: 1050, receivedAt: 1055 },
  'right',
  adultCal,
  1060,
);
assert.ok(stepRight.moveX > 0.25, `stepping right must give positive moveX, got ${stepRight.moveX}`);

// 4. Mirror-faithful forehand swing: right hand sweeps RIGHT -> LEFT (screen-right to across body).
const fhStart = tracker.read(
  {
    present: true,
    body: poseBody({ rightWrist: [0.76, 0.42, 1], leftWrist: [0.34, 0.16, 1] }),
    aspect: 16 / 9,
    sequence: 3,
    capturedAt: 1100,
    receivedAt: 1105,
  },
  'right',
  adultCal,
  1110,
);
assert.ok(fhStart.hx > 0.5, `right hand held right must have positive hx, got ${fhStart.hx}`);
assert.equal(fhStart.tossUp, true, 'raised off-hand triggers toss serve');

const fhWhip = tracker.read(
  {
    present: true,
    body: poseBody({ rightWrist: [0.36, 0.24, 1], leftWrist: [0.34, 0.44, 1] }),
    aspect: 16 / 9,
    sequence: 4,
    capturedAt: 1160,
    receivedAt: 1165,
  },
  'right',
  adultCal,
  1170,
);
assert.ok(fhWhip.swingVx < -2.0, `right-to-left whip must give negative swingVx, got ${fhWhip.swingVx}`);
assert.ok(fhWhip.aimBias < -0.2, `right-to-left whip must steer aimBias left, got ${fhWhip.aimBias}`);
assert.ok(fhWhip.speed > 2.0, `fast whip must produce high speed, got ${fhWhip.speed}`);

// 5. Rolling 95ms peak stroke window preserves fast whip peak even if latest frame eased off.
const fhFollow = tracker.read(
  {
    present: true,
    body: poseBody({ rightWrist: [0.35, 0.24, 1], leftWrist: [0.34, 0.44, 1] }),
    aspect: 16 / 9,
    sequence: 5,
    capturedAt: 1210,
    receivedAt: 1215,
  },
  'right',
  adultCal,
  1220,
);
assert.ok(fhFollow.speed > 2.0, `rolling window retains recent stroke peak, got ${fhFollow.speed}`);

// 6. Jump detection relative to standing hip baseline.
const jumpRead = tracker.read(
  {
    present: true,
    body: poseBody({ hipYShift: -0.09 }),
    aspect: 16 / 9,
    sequence: 6,
    capturedAt: 1260,
    receivedAt: 1265,
  },
  'right',
  adultCal,
  1270,
);
assert.equal(jumpRead.jumping, true, 'vertical hip rise triggers jump serve');

// 7. Prefers One-Euro smoothed pose.ts hand sample when provided.
const smoothedTracker = tennisMotionTracker();
const sm = smoothedTracker.read(
  {
    present: true,
    body: poseBody({}),
    aspect: 16 / 9,
    sequence: 10,
    capturedAt: 2000,
    receivedAt: 2005,
    hand: { x: 0.72, y: 0.35, vx: 3.1, vy: 1.2, seen: true },
    steer: 0.4,
    lean: 0.2,
  },
  'right',
  adultCal,
  2010,
);
assert.ok(sm.hx > 0.65, `smoothed hand x used, got ${sm.hx}`);
assert.ok(sm.hy > 0.3, `smoothed hand y used, got ${sm.hy}`);

// 8. Duplicate sequence produces fresh: false.
const dup = tracker.read(
  { present: true, body: poseBody({ hipYShift: -0.09 }), aspect: 16 / 9, sequence: 6, capturedAt: 1260, receivedAt: 1265 },
  'right',
  adultCal,
  1280,
);
assert.equal(dup.fresh, false);

// 9. Stale frame rejected safely.
const stale = tracker.read(
  { present: true, body: poseBody({}), aspect: 16 / 9, sequence: 7, capturedAt: 1000, receivedAt: 1000 },
  'right',
  adultCal,
  1500,
);
assert.equal(stale.valid, false);

// 10. 2-player local co-op doubles anti-swap lane sorting (mirrored coords: lower X = screen-left P1).
const pLeft = { id: 'p1', present: true, body: poseBody({ cx: 0.28 }) };
const pRight = { id: 'p2', present: true, body: poseBody({ cx: 0.72 }) };
const [slot0, slot1] = sortDoublesPlayers([pRight, pLeft]);
assert.equal(slot0?.id, 'p1');
assert.equal(slot1?.id, 'p2');

// 11. Hands-free raise-hand detector (mirrored: left wrist 15 is screen-left, right wrist 16 is screen-right).
assert.equal(detectHandRaise(poseBody({ leftWrist: [0.34, 0.14, 1] })), 'left');
assert.equal(detectHandRaise(poseBody({ rightWrist: [0.66, 0.14, 1] })), 'right');

// 12. 3D forward depth swing (MediaPipe z negative = toward camera) generates real stroke speed even with zero X/Y drift!
const depthTracker = tennisMotionTracker();
const bDepth0 = poseBody({ rightWrist: [0.66, 0.44, 1] });
bDepth0[16] = [0.66, 0.44, 1, -0.05];
const bDepth1 = poseBody({ rightWrist: [0.66, 0.44, 1] });
bDepth1[16] = [0.66, 0.44, 1, -0.45];
depthTracker.read({ present: true, body: bDepth0, aspect: 16 / 9, sequence: 20, capturedAt: 3000, receivedAt: 3005 }, 'right', adultCal, 3010);
const depthHit = depthTracker.read({ present: true, body: bDepth1, aspect: 16 / 9, sequence: 21, capturedAt: 3060, receivedAt: 3065 }, 'right', adultCal, 3070);
assert.ok(depthHit.vz > 4, `forward depth punch must produce positive vz, got ${depthHit.vz}`);
assert.ok(depthHit.speed > 1.2, `forward depth punch must register strong stroke speed, got ${depthHit.speed}`);

// 13. Comfortable body tilt/lean drives strong left/right court coverage.
const leanTracker = tennisMotionTracker();
const leanR = leanTracker.read(
  { present: true, body: poseBody({}), aspect: 16 / 9, sequence: 30, capturedAt: 4000, receivedAt: 4005, lean: 0.48, steer: 0.5 },
  'right',
  adultCal,
  4010,
);
assert.ok(leanR.moveX > 0.6, `comfortable right lean must cover court right, got ${leanR.moveX}`);

// 14. Upward dominant-hand lift triggers tossLift cleanly.
const liftTracker = tennisMotionTracker();
liftTracker.read({ present: true, body: poseBody({ rightWrist: [0.66, 0.58, 1] }), aspect: 16 / 9, sequence: 40, capturedAt: 5000, receivedAt: 5005 }, 'right', adultCal, 5010);
const liftR = liftTracker.read({ present: true, body: poseBody({ rightWrist: [0.66, 0.24, 1] }), aspect: 16 / 9, sequence: 41, capturedAt: 5060, receivedAt: 5065 }, 'right', adultCal, 5070);
assert.equal(liftR.tossLift, true, 'upward racket lift triggers serve toss');

// 15. Regression for close-up laptop framing (Screenshot 15.28.43): clipped/hallucinated hips NEVER trigger floating jump!
const closeUpBody = poseBody({ cx: 0.5, shoulderSpan: 0.36, legs: false });
closeUpBody[23] = [0.42, 0.96, 0.7]; // hallucinated near bottom edge
closeUpBody[24] = [0.58, 0.96, 0.7];
const closeTracker = tennisMotionTracker();
const closeCal = calibrateBodyProportions(closeUpBody)!;
assert.equal(closeCal.legsVisible, false, 'bottom-edge hips do not count as legs visible');
const closeShifted = poseBody({ cx: 0.5, shoulderSpan: 0.36, legs: false });
closeShifted[23] = [0.42, 0.72, 0.8]; // sudden upward hip jump glitch while knees missing
closeShifted[24] = [0.58, 0.72, 0.8];
const c1 = closeTracker.read({ present: true, body: closeShifted, aspect: 16 / 9, sequence: 50, capturedAt: 6000, receivedAt: 6005 }, 'right', closeCal, 6010);
assert.equal(c1.jumping, false, 'upper-body close-up must NEVER float in the air');
assert.equal(c1.upperBodyOnly, true);

// 16. Live camera-distance rescaling: starting close-up (sw=0.40) and stepping back (sw=0.18) still moves cleanly!
const distTracker = tennisMotionTracker();
const closeStart = calibrateBodyProportions(poseBody({ cx: 0.5, shoulderSpan: 0.40 }))!;
for (let i = 0; i < 8; i++) {
  distTracker.read({ present: true, body: poseBody({ cx: 0.5, shoulderSpan: 0.18 }), aspect: 16 / 9, sequence: 60 + i, capturedAt: 7000 + i * 60, receivedAt: 7005 + i * 60 }, 'right', closeStart, 7010 + i * 60);
}
const movedBack = distTracker.read({ present: true, body: poseBody({ cx: 0.62, shoulderSpan: 0.18 }), aspect: 16 / 9, sequence: 70, capturedAt: 7540, receivedAt: 7545 }, 'right', closeStart, 7550);
assert.ok(movedBack.moveX > 0.35, `live shoulder rescale keeps sidesteps responsive after stepping back, got ${movedBack.moveX}`);

// 17. Stepping back from close-up Start (synthetic hipY) into full-body view does NOT trigger a false jump!
const transitionTracker = tennisMotionTracker();
const closeNoLegsCal = calibrateBodyProportions(poseBody({ cx: 0.5, shoulderSpan: 0.40, legs: false }))!;
const fullBodyBack = poseBody({ cx: 0.5, shoulderSpan: 0.18, legs: true });
const tBack = transitionTracker.read({ present: true, body: fullBodyBack, aspect: 16 / 9, sequence: 80, capturedAt: 8000, receivedAt: 8005 }, 'right', closeNoLegsCal, 8010);
assert.equal(tBack.jumping, false, 'stepping back from close-up Start into full-body view must stay grounded');

console.log('PASS lawn tennis motion: mirror-faithful tracking, grounded jump gate, live rescale, 3D depth punch, lean movement, backhand fairness, toss lift, kid/adult scaling, upper-body fallback, peak swing window, dedupe, stale & doubles lane sorting.');

// Regression: a frozen camera frame cannot replay a previously fast swing.
const stalePeak = tennisMotionTracker();
const sample0 = {present:true,body:poseBody({rightWrist:[0.74,0.44,1]}),aspect:16/9,sequence:90,capturedAt:9000,receivedAt:9005};
const sample1 = {...sample0,body:poseBody({rightWrist:[0.38,0.25,1]}),sequence:91,capturedAt:9050,receivedAt:9055};
stalePeak.read(sample0,'right',adultCal,9010);
assert.ok(stalePeak.read(sample1,'right',adultCal,9060).speed>2);
const held = stalePeak.read(sample1,'right',adultCal,9120);
assert.equal(held.speed,0);assert.equal(held.fresh,false);
assert.equal(stalePeak.read(sample1,'right',adultCal,9270).valid,false);
const resumed = stalePeak.read({...sample1,sequence:92,capturedAt:9300,receivedAt:9305},'right',adultCal,9310);
assert.equal(resumed.speed,0,'reacquisition does not create a stroke');

// Stable body centre when hips leave/re-enter the image during a stationary stroke.
const hipTransition = tennisMotionTracker();
const hipsVisible=poseBody({cx:.52});
hipsVisible[23][0]-=.06;hipsVisible[24][0]-=.06;
const t0=hipTransition.read({present:true,body:hipsVisible,aspect:16/9,sequence:101,capturedAt:10000,receivedAt:10005},'right',adultCal,10010);
const hipsMissing=poseBody({cx:.52,legs:false});hipsMissing[23][2]=0;hipsMissing[24][2]=0;
const t1=hipTransition.read({present:true,body:hipsMissing,aspect:16/9,sequence:102,capturedAt:10050,receivedAt:10055},'right',adultCal,10060);
assert.ok(Math.abs(t1.moveX-t0.moveX)<.24,'occlusion must not send the athlete across court');
assert.ok(Number.isFinite(t1.offHx+t1.handDepth));
