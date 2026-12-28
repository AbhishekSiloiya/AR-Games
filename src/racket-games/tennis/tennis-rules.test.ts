import assert from 'node:assert/strict';
import {
  awardTennisPoint,
  createMatchScore,
  createTennisController,
  formatTennisGameCall,
  isBreakPoint,
  newTennisState,
} from './tennis-rules.ts';
import { TENNIS_SURFACES } from './tennis-surfaces.ts';

// 1. Real tennis point call sequence + Deuce / Advantage.
const m = createMatchScore('bo3', false);
assert.equal(formatTennisGameCall(m), 'LOVE ALL');
awardTennisPoint(m, 'player');
assert.equal(formatTennisGameCall(m), '15 – 0');
awardTennisPoint(m, 'opponent');
assert.equal(formatTennisGameCall(m), '15 ALL');
awardTennisPoint(m, 'player');
awardTennisPoint(m, 'player');
assert.equal(formatTennisGameCall(m), '40 – 15');
awardTennisPoint(m, 'opponent');
awardTennisPoint(m, 'opponent');
assert.equal(formatTennisGameCall(m), 'DEUCE');
awardTennisPoint(m, 'opponent');
assert.equal(formatTennisGameCall(m), 'ADV RIVAL');
assert.equal(isBreakPoint(m), true, 'opponent advantage on player serve is break point');
awardTennisPoint(m, 'player');
assert.equal(formatTennisGameCall(m), 'DEUCE');
awardTennisPoint(m, 'player');
const wonGame = awardTennisPoint(m, 'player');
assert.equal(wonGame.gameWon, true);
assert.equal(m.games[0], 1);
assert.equal(m.server, 'opponent', 'server rotates each game');

// 2. Tiebreak at 6-6 in BO3 and 10-point Super Tiebreak final set.
const tb = createMatchScore('bo3', true);
tb.games = [6, 5];
tb.server = 'player';
tb.points = [0, 3];
awardTennisPoint(tb, 'opponent');
assert.equal(tb.inTiebreak, true, '6-6 triggers 7-pt tiebreak');
assert.equal(tb.tiebreakTarget, 7);
for (let i = 0; i < 7; i++) awardTennisPoint(tb, 'player');
assert.equal(tb.setsWon[0], 1);
assert.equal(tb.sets[0].tbPlayer, 7);

tb.setsWon = [1, 0];
tb.games = [0, 5];
tb.points = [0, 3];
const toFinal = awardTennisPoint(tb, 'opponent');
assert.equal(toFinal.setWon, true);
assert.equal(tb.inTiebreak, true, '1-1 with super tiebreak enabled starts 10-pt match tiebreak');
assert.equal(tb.tiebreakTarget, 10);

// 3. Best-of-5 match win requires 3 sets.
const bo5 = createMatchScore('bo5', false);
bo5.setsWon = [2, 1];
bo5.games = [5, 2];
bo5.points = [3, 0];
const matchEnd = awardTennisPoint(bo5, 'player');
assert.equal(matchEnd.matchWon, true);
assert.equal(bo5.winner, 'player');

// 4. Surface physics differ meaningfully.
assert.ok(TENNIS_SURFACES.grass.physics.restitution < TENNIS_SURFACES.clay.physics.restitution);
assert.ok(TENNIS_SURFACES.grass.physics.drag < TENNIS_SURFACES.clay.physics.drag);
assert.ok(TENNIS_SURFACES.clay.physics.magnusLift > TENNIS_SURFACES.grass.physics.magnusLift);

// 5. Stationary player never serves; active swing serves cleanly with full 0.62s swing arc.
const state = newTennisState({ surface: 'grass', pace: 'club', hand: 'right', format: 'quick', teamMode: 'singles' });
const ctrl = createTennisController(state);
const idleEv = ctrl.step(state, 1 / 60, [
  { slot: 0, x: 1.3, hx: 0, hy: 0, vx: 0, vy: 0, speed: 0.1, jumping: false, tossUp: false, aimBias: 0, on: true },
]);
assert.equal(idleEv, null, 'stationary hand never serves');
assert.equal(state.phase, 'serveHold');

const serveEv = ctrl.step(state, 1 / 60, [
  { slot: 0, x: 1.3, hx: 0.2, hy: 0.5, vx: 1.2, vy: 1.1, speed: 1.6, jumping: true, tossUp: false, aimBias: 0.2, on: true },
]);
assert.ok(serveEv && serveEv.kind === 'hit' && serveEv.shot === 'serve', 'active swing serves');
assert.equal(state.phase, 'toOpponent');
assert.ok(state.ball.vz < 0, 'player serve flies toward far court');
assert.equal(state.nearPlayers[0].swing, 1, 'full swing starts at 1.0');
for (let i = 0; i < 19; i++) ctrl.step(state, 1 / 60, []);
assert.ok(state.nearPlayers[0].swing > 0.35, `swing arc holds past 0.3s (no tap-tap!), got ${state.nearPlayers[0].swing}`);

// 6. Directional aiming: swing LEFT sends ball LEFT, swing RIGHT sends ball RIGHT (no straight-line lock!).
const setupRally = () => {
  const s = newTennisState({ surface: 'grass', pace: 'club', hand: 'right', format: 'quick', teamMode: 'singles' });
  const c = createTennisController(s);
  s.phase = 'toStrike';
  s.ball = { x: 0, y: 1.15, z: 9.8, vx: 0, vy: 0.5, vz: 2.0, spinY: 0, spinX: 0, bouncesNear: 1, bouncesFar: 0, netHit: false };
  s.legalLanding = true;
  s.nearPlayers[0].x = 0.2;
  s.swingArmed = true;
  return { s, c };
};

const leftTest = setupRally();
const leftEv = leftTest.c.step(leftTest.s, 1 / 60, [
  { slot: 0, x: 0.2, racket: { x: 0, y: 1.15, z: 9.8 }, hx: 0.55, hy: 0.2, vx: -4.2, vy: 0.8, speed: 4.3, jumping: false, tossUp: false, aimBias: -0.7, on: true },
]);
assert.ok(leftEv && leftEv.kind === 'hit', 'left swing connects');
assert.equal(leftEv.wing, 'forehand', 'right hand on right side pulling left is forehand');
assert.ok(leftTest.s.targetX < -1.5, `left swing must aim left side of court, got ${leftTest.s.targetX}`);

const rightTest = setupRally();
const rightEv = rightTest.c.step(rightTest.s, 1 / 60, [
  { slot: 0, x: -0.2, racket: { x: 0, y: 1.15, z: 9.8 }, hx: -0.5, hy: 0.2, vx: 4.2, vy: 0.8, speed: 4.3, jumping: false, tossUp: false, aimBias: 0.7, on: true },
]);
assert.ok(rightEv && rightEv.kind === 'hit', 'right swing connects');
assert.equal(rightEv.wing, 'backhand', 'right hand across left side pushing right is backhand');
assert.ok(rightTest.s.targetX > 1.5, `right swing must aim right side of court, got ${rightTest.s.targetX}`);

// 7. Swing-speed power scaling: hard whip is strictly faster & deeper than a gentle tap!
const softTest = setupRally();
const softEv = softTest.c.step(softTest.s, 1 / 60, [
  { slot: 0, x: 0, racket: { x: 0, y: 1.15, z: 9.8 }, hx: 0.1, hy: 0.1, vx: 0, vy: 0.3, speed: 0.95, jumping: false, tossUp: false, aimBias: 0, on: true },
]);
const hardTest = setupRally();
const hardEv = hardTest.c.step(hardTest.s, 1 / 60, [
  { slot: 0, x: 0, racket: { x: 0, y: 1.15, z: 9.8 }, hx: 0.1, hy: 0.1, vx: 0, vy: 0.3, speed: 4.8, jumping: false, tossUp: false, aimBias: 0, on: true },
]);
assert.ok(softEv?.kind === 'hit' && hardEv?.kind === 'hit');
assert.ok(hardEv.kmh > softEv.kmh + 25, `hard swing kmh (${hardEv.kmh}) >> soft (${softEv.kmh})`);
assert.ok(Math.abs(hardTest.s.ball.vz) > Math.abs(softTest.s.ball.vz) + 3, 'hard swing launches noticeably faster ball');
assert.ok(hardTest.s.targetZ < softTest.s.targetZ - 1.5, `hard swing drives deeper (${hardTest.s.targetZ}) than soft (${softTest.s.targetZ})`);

// 8. Doubles co-op mode uses wider doubles court & 4 athletes.
const dState = newTennisState({ surface: 'clay', pace: 'pro', hand: 'right', format: 'bo3', teamMode: 'coop-doubles' });
assert.equal(dState.teamMode, 'coop-doubles');
assert.equal(dState.nearPlayers.length, 2);
assert.equal(dState.farPlayers.length, 2);

// 9. Hybrid auto-footwork assist moves athlete toward incoming ball even with neutral input.
const assistS = newTennisState({ surface: 'grass', pace: 'club', hand: 'right', format: 'quick', teamMode: 'singles' });
const assistC = createTennisController(assistS);
assistS.phase = 'toStrike';
assistS.nearPlayers[0].x = -1.5;
assistS.ball.x = 3.2;
assistS.targetX = 3.2;
assistS.ball.z = 5.0;
assistS.ball.y=1.2;assistS.ball.vz=2.0;assistS.legalLanding=true;
for (let i = 0; i < 20; i++) {
  assistC.step(assistS, 1 / 60, [{ slot: 0, x: 0, hx: 0, hy: 0, vx: 0, vy: 0, speed: 0, jumping: false, tossUp: false, aimBias: 0, on: true }]);
}
assert.ok(assistS.nearPlayers[0].x > -0.9 && assistS.nearPlayers[0].x < 2.5, `acceleration-limited assist moves toward ball line without snapping, got ${assistS.nearPlayers[0].x}`);

// 10. Direction-first backhand: centered swing pushing left-to-right MUST classify as backhand!
const bhCenter = setupRally();
const bhCenterEv = bhCenter.c.step(bhCenter.s, 1 / 60, [
  { slot: 0, x: 0, racket: { x: 0, y: 1.15, z: 9.8 }, hx: 0.0, hy: 0.1, vx: 2.8, vy: 0.4, speed: 2.9, jumping: false, tossUp: false, aimBias: 0.6, on: true },
]);
assert.equal(bhCenterEv?.kind === 'hit' ? bhCenterEv.wing : '', 'backhand', 'centered left-to-right sweep is backhand');

// 11. Serve toss enters high-arc golden apex and awards PERFECT SERVE!
const srvS = newTennisState({ surface: 'grass', pace: 'club', hand: 'right', format: 'quick', teamMode: 'singles' });
const srvC = createTennisController(srvS);
const tossEv = srvC.step(srvS, 1 / 60, [
  { slot: 0, x: 0, hx: 0.2, hy: 0.6, vx: 0, vy: 2.2, speed: 2.2, jumping: false, tossUp: false, tossLift: true, aimBias: 0, on: true },
]);
assert.equal(tossEv?.kind, 'toss');
assert.equal(srvS.phase, 'tossFlight');
assert.equal(srvS.swingArmed, false, 'racket-lift toss must disarm so the same lift cannot hit the serve');
// Verify continuing the same lift right after tossing does NOT accidentally serve.
for (let i = 0; i < 12; i++) {
  const acc = srvC.step(srvS, 1 / 60, [{ slot: 0, x: 0, hx: 0.2, hy: 0.7, vx: 0, vy: 2.2, speed: 2.2, jumping: false, tossUp: false, tossLift: true, aimBias: 0, on: true }]);
  assert.equal(acc, null, 'same upward lift must not immediately serve');
}
for (let i = 0; i < 18; i++) {
  srvC.step(srvS, 1 / 60, [{ slot: 0, x: 0, hx: 0.2, hy: 0.3, vx: 0, vy: 0, speed: 0, jumping: false, tossUp: false, aimBias: 0, on: true }]);
}
assert.equal(srvS.serveQuality, 'perfect', `ball at apex (y=${srvS.ball.y.toFixed(2)}) must be in golden perfect window`);
const linedUpTargetX = srvS.targetX;
const perfEv = srvC.step(srvS, 1 / 60, [
  { slot: 0, x: 0, hx: 0.2, hy: 0.8, vx: 0, vy: -1.2, speed: 2.2, jumping: false, tossUp: false, aimBias: 0, on: true },
]);
assert.ok(perfEv?.kind === 'hit' && srvS.lastOutcome.includes('PERFECT SERVE'), `expected PERFECT SERVE, got ${srvS.lastOutcome}`);
assert.ok(Math.abs(srvS.targetX - linedUpTargetX) < 0.25, `serve preserves live lined-up targetX (${linedUpTargetX} -> ${srvS.targetX})`);

console.log('PASS lawn tennis rules: real scoring, deuce/ad, break points, tiebreak, super-tiebreak, BO3/BO5, 4 surfaces, directional aiming, swing-speed power, hybrid footwork, direction-first backhand, golden serve apex, full swing arc, doubles & stationary guard.');
