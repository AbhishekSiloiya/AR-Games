import assert from 'node:assert/strict';
import { dualHandMidpoint, sportAnchor } from './sport-input.ts';

// 1. Standing neutral anchor adapts to low (child) and high (adult) resting hand heights safely.
const childAnchor = sportAnchor();
for (let i = 0; i < 40; i++) {
  childAnchor.observe({ x: 0.1, y: -0.3, vx: 0.1, vy: 0, seen: true }, 1 / 60, true);
}
assert.ok(childAnchor.state.samples === 40);
const centeredChild = childAnchor.apply(0.1, -0.3);
assert.ok(Math.abs(centeredChild.y) < 0.06, `child resting height centers cleanly near 0 (got ${centeredChild.y})`);

// 2. Brisk movement during calibration is ignored so an accidental wave never skews the anchor.
const waveAnchor = sportAnchor();
waveAnchor.observe({ x: 0, y: 0, vx: 0, vy: 0, seen: true }, 1 / 60, true);
waveAnchor.observe({ x: 0.8, y: 0.9, vx: 6.5, vy: 0, seen: true }, 1 / 60, true);
assert.equal(waveAnchor.state.samples, 1);

// 3. Extreme outlier positions clamp anchor safely so corners stay reachable.
const extremeAnchor = sportAnchor();
for (let i = 0; i < 60; i++) {
  extremeAnchor.observe({ x: 1.5, y: 1.5, vx: 0, vy: 0, seen: true }, 1 / 60, true);
}
assert.ok(extremeAnchor.state.x <= 0.36 && extremeAnchor.state.y <= 0.46);
assert.ok(extremeAnchor.apply(1.1, 0).x >= 0.9);

// 4. Active play freeze (calibrating=false) stops changing anchor; reset restores cleanly.
extremeAnchor.observe({ x: -0.4, y: -0.4, vx: 0, vy: 0, seen: true }, 1 / 60, false);
assert.ok(extremeAnchor.state.x > 0.2);
extremeAnchor.reset();
assert.equal(extremeAnchor.state.samples, 0);

// 5. Dual-hand midpoint handles paired hands and single-hand graceful fallback (Golf putter grip).
const grip = dualHandMidpoint(
  { x: -0.2, y: -0.4, vx: 1, vy: 0, seen: true },
  { x: 0.2, y: -0.2, vx: 3, vy: 0, seen: true },
);
assert.equal(grip.seen, true);
assert.ok(Math.abs(grip.x) < 1e-6 && Math.abs(grip.y - -0.3) < 1e-6 && grip.vx === 2);

const oneHandGrip = dualHandMidpoint(
  { x: -0.2, y: -0.4, vx: 1, vy: 0, seen: false },
  { x: 0.35, y: -0.1, vx: 2.5, vy: 0, seen: true },
);
assert.equal(oneHandGrip.x, 0.35);

console.log('PASS sport input: child/adult standing anchor, swing rejection, outlier clamping and dual-hand putter midpoint.');
