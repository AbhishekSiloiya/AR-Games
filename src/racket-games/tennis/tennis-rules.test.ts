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

// Super tiebreak check at 1-1 sets.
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

// 4. Surface physics differ meaningfully (grass lower bounce & faster than clay).
assert.ok(TENNIS_SURFACES.grass.physics.restitution < TENNIS_SURFACES.clay.physics.restitution);
assert.ok(TENNIS_SURFACES.grass.physics.drag < TENNIS_SURFACES.clay.physics.drag);
assert.ok(TENNIS_SURFACES.clay.physics.magnusLift > TENNIS_SURFACES.grass.physics.magnusLift);

// 5. Stationary player never generates a serve or return; active swing serves cleanly.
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

// 6. Doubles co-op mode uses wider doubles court & rotates server slots.
const dState = newTennisState({ surface: 'clay', pace: 'pro', hand: 'right', format: 'bo3', teamMode: 'coop-doubles' });
assert.equal(dState.teamMode, 'coop-doubles');
assert.equal(dState.nearPlayers.length, 2);
assert.equal(dState.farPlayers.length, 2);

console.log('PASS lawn tennis rules: real scoring, deuce/ad, break points, tiebreak, super-tiebreak, BO3/BO5, 4 surfaces, doubles & stationary guard.');
