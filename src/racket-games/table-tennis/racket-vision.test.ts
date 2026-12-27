import assert from 'node:assert/strict';
import { calibrateRacket, calibrateRacketFace, findRacket, findRacketFace, type RacketFrame } from './racket-vision.ts';
import { freshRacket, racketInput } from './racket-input.ts';

function image(shapes: Array<{ x: number; y: number; rx: number; ry: number; color?: number[]; rectangle?: boolean }>): RacketFrame {
  const width = 320;
  const height = 180;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const shape = shapes.find((s) =>
        s.rectangle ? Math.abs(x - s.x) <= s.rx && Math.abs(y - s.y) <= s.ry : ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 <= 1,
      );
      const rgb = shape?.color ?? (shape ? [220, 35, 50] : [60, 72, 90]);
      pixels.set([...rgb, 255], (y * width + x) * 4);
    }
  }
  return { pixels, width, height };
}

const face = { x: 160, y: 81, rx: 15, ry: 18 };
const wrist = { x: 0.5, y: 0.59 };
const profile = calibrateRacket(image([face]), wrist, 0.16).profile;
assert.ok(profile, 'colored face calibrates inside target near hand');
const found = findRacket(image([face]), profile.hue!, wrist, profile);
assert.ok(found && Math.abs(found.x - 0.5) < 0.01);

assert.equal(calibrateRacket(image([{ ...face, rx: 35, ry: 30, color: [51, 92, 103] }]), wrist, 0.16).profile, null, 'muted clothing must not calibrate');
assert.equal(calibrateRacket(image([]), wrist, 0.16).profile, null, 'no-racket background rejected');
assert.equal(calibrateRacket(image([{ ...face, color: [20, 20, 20] }]), wrist, 0.16).profile, null, 'black front face rejected without front color');
assert.equal(findRacket(image([face]), profile.hue!, null, profile), null, 'missing selected hand rejects object');
assert.equal(findRacket(image([face]), profile.hue!, { x: 0.05, y: 0.9 }, profile), null, 'unheld distant object rejected');
assert.equal(findRacket(image([{ ...face, rectangle: true }]), profile.hue!, wrist, profile), null, 'rectangular color patch rejected');
assert.equal(findRacket(image([{ ...face, rx: 2 }]), profile.hue!, wrist, profile), null, 'edge-on face rejected');
assert.equal(findRacket(image([{ ...face, rx: 100, ry: 65 }]), profile.hue!, wrist, profile), null, 'large shirt/region rejected');
assert.equal(findRacket(image([{ ...face, x: 140, rx: 10, ry: 13 }, { ...face, x: 180, rx: 10, ry: 13 }]), profile.hue!, wrist, profile), null, 'two plausible faces are ambiguous');
assert.ok(calibrateRacket(image([{ ...face, color: [25, 70, 230] }]), wrist, 0.16).profile, 'blue face calibrates without a model or marker');

// Tilted red blade with lower saturation due to indoor glare stays tracked after calibration.
const tiltedGlare = image([{ x: 162, y: 82, rx: 7, ry: 17, color: [200, 96, 86] }]); // sat ~0.57, narrow ratio ~0.41
const glareHit = findRacketFace(tiltedGlare, profile, wrist, 0.16);
assert.ok(glareHit && glareHit.face === 'front', 'tilted glare-washed red blade stays tracked');

// Dual-face: black backhand side calibrates once front is set, detects near wrist, ignores distant dark shapes.
const blackBack = image([{ ...face, color: [22, 24, 26] }]);
const dual = calibrateRacketFace(blackBack, 'back', wrist, 0.16, profile).profile;
assert.ok(dual && dual.back?.kind === 'dark', 'black rubber back face calibrates as dark profile');
const backHit = findRacketFace(blackBack, dual, wrist, 0.16);
assert.ok(backHit && backHit.face === 'back', 'black back face detected near wrist');
const farDark = image([{ x: 40, y: 40, rx: 15, ry: 18, color: [20, 20, 20] }]);
assert.equal(findRacketFace(farDark, dual, wrist, 0.16), null, 'distant dark object ignored by wrist-gated back detector');

// Dual-face: colored (blue) backhand side detects and distinguishes front vs back.
const blueBack = image([{ ...face, color: [25, 70, 230] }]);
const dualColor = calibrateRacketFace(blueBack, 'back', wrist, 0.16, profile).profile;
assert.ok(dualColor && dualColor.back?.kind === 'color', 'colored back face calibrates');
assert.equal(findRacketFace(image([face]), dualColor, wrist, 0.16)?.face, 'front');
assert.equal(findRacketFace(blueBack, dualColor, wrist, 0.16)?.face, 'back');

// Reproduce a laptop view with the blade slightly offset from the oval and the grip below it.
const closeBlade = image([{ x: 152, y: 82, rx: 25, ry: 27, color: [246, 78, 54] }]);
const gripWrist = { x: 0.395, y: 0.69 };
assert.ok(calibrateRacket(closeBlade, gripWrist, 0.27).profile, 'a near-camera face covering the oval can lock with a wrist below the handle');
assert.equal(calibrateRacket(closeBlade, null, 0.27).issue, 'wrist', 'a visible blade has distinct missing wrist guidance');
assert.equal(calibrateRacket(closeBlade, { x: 0.1, y: 0.85 }, 0.27).issue, 'grip', 'a distant selected wrist has distinct grip guidance');
assert.equal(calibrateRacket(image([{ ...face, rx: 70, ry: 45 }]), wrist, 0.16).issue, 'shape', 'an oversized patch is still rejected');

// Edge-clipped face during play still tracks once calibrated.
const edgeFace = image([{ x: 314, y: 81, rx: 14, ry: 18 }]);
const edgeHit = findRacketFace(edgeFace, profile, { x: 0.94, y: 0.56 }, 0.16);
assert.ok(edgeHit && edgeHit.face === 'front', 'edge-clipped face keeps tracking during wide swings');

// Strict object-only input tests.
const input = racketInput();
const observation = { ...found!, face: 'front' as const, sequence: 1, capturedAt: 1000, receivedAt: 1010 };
assert.ok(freshRacket(observation, 1020));
assert.equal(freshRacket({ ...observation, confidence: 0.2 }, 1020), false);
assert.equal(freshRacket(observation, 1400), false, 'stale capture rejected');
assert.equal(freshRacket({ ...observation, capturedAt: 9000 }, 1020), false, 'future clock rejected');
assert.equal(input.read(observation, profile, true, 1020).hand.vx, 0, 'first lock never creates a swing');
const moved = input.read({ ...observation, x: 0.46, sequence: 2, capturedAt: 1050, receivedAt: 1060 }, profile, true, 1070);
assert.ok(moved.hand.x > 0 && moved.hand.vx > 0, 'camera-left maps once into mirrored screen-right');
const repeated = input.read({ ...observation, x: 0.46, sequence: 2, capturedAt: 1050, receivedAt: 1060 }, profile, true, 1075);
assert.equal(repeated.fresh, false);
assert.equal(repeated.hand.vx, 0, 'duplicate cannot sustain a swing');
assert.equal(input.read(null, profile, false, 1100).valid, false, 'unready state invalid');
assert.equal(input.read({ ...observation, x: 0.65, sequence: 3, capturedAt: 1150, receivedAt: 1160 }, profile, true, 1170).hand.vx, 0, 'reacquisition rebases velocity');

// Hybrid hand+racket continuity: edge-on / occluded face seamlessly stays locked to gripping wrist.
const hybrid = racketInput();
const lock = hybrid.read(observation, dual!, true, 1020, { wrist, shoulderSpan: 0.16, handTime: 1020, handValid: true, allowHandFallback: true });
assert.equal(lock.source, 'face-front');
const fallback = hybrid.read(null, dual!, true, 1070, { wrist, shoulderSpan: 0.16, handTime: 1070, handValid: true, allowHandFallback: true });
assert.ok(fallback.valid && fallback.source === 'hand', 'missing face falls back seamlessly to hand+offset');
assert.ok(Math.abs(fallback.hand.x - lock.hand.x) < 0.08, 'hand fallback preserves neutral blade position without jump');
const backObs = { ...backHit!, face: 'back' as const, sequence: 4, capturedAt: 1120, receivedAt: 1125 };
const backRead = hybrid.read(backObs, dual!, true, 1130, { wrist, shoulderSpan: 0.16, handTime: 1130, handValid: true, allowHandFallback: true });
assert.equal(backRead.source, 'face-back');
assert.equal(backRead.face, 'back');
assert.equal(backRead.hand.vx, 0, 'source switch rebases rather than creating a hit');
assert.equal(fallback.hand.vx, 0, 'hand fallback does not invent a swing');
const totalLoss = hybrid.read(null, dual!, true, 1200, { wrist: null, shoulderSpan: 0.16, handTime: 1200, handValid: false, allowHandFallback: true });
assert.equal(totalLoss.valid, false, 'losing both face and hand reports lost');

console.log('PASS racket pixels, dual-face calibration, tilted glare, wrist-gated dark back, edge tracking, hybrid continuity, freshness, dedupe and recovery.');
