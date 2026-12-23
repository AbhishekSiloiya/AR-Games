import assert from 'node:assert/strict';
import { SPORT_CONTRACTS, createSweptContactGate } from './sport-contract.ts';
import { SPORT_PHYSICS, type SportId } from './sport-physics.ts';

const ids: SportId[] = ['tabletennis', 'tennis', 'badminton', 'golf'];
for (const id of ids) {
  const c = SPORT_CONTRACTS[id];
  assert.equal(c.id, id);
  assert.equal(c.physics, SPORT_PHYSICS[id], `${id}: contract binds directly to SPORT_PHYSICS`);
  assert.ok(c.reuseShare >= 0.7, `${id}: reuse share ${c.reuseShare} must meet >= 70% target`);
  assert.equal(c.sharedModules.length, 5, `${id}: wires all 5 shared core modules`);
  assert.ok(c.swingWindow.startupMs > 0 && c.swingWindow.activeMs > 0 && c.swingWindow.recoveryMs > 0);
  assert.ok(c.swingWindow.rearmRatio > 0 && c.swingWindow.rearmRatio < 1);
  assert.equal(c.hudSlots.cue, 'top-center');
  assert.equal(c.hudSlots.brand, 'top-left');
}

// Sport-specific invariants
assert.equal(SPORT_CONTRACTS.golf.grip, 'dual-hand-midpoint');
assert.equal(SPORT_CONTRACTS.golf.hasNet, false);
assert.equal(SPORT_CONTRACTS.badminton.supportsSpin, false);
assert.equal(SPORT_CONTRACTS.tabletennis.supportsTossServe, true);
assert.equal(SPORT_CONTRACTS.tennis.supportsTossServe, true);

// Once-only swept contact gate blocks double-hits on the same swing + target pair
const gate = createSweptContactGate();
assert.equal(gate.consume(1, 'ball-a'), true);
assert.equal(gate.consume(1, 'ball-a'), false, 'second contact on same swing/ball must be rejected');
assert.equal(gate.has(1, 'ball-a'), true);
assert.equal(gate.consume(2, 'ball-a'), true, 'next swing can hit the same ball again');
assert.equal(gate.size, 2);
gate.reset();
assert.equal(gate.size, 0);
assert.equal(gate.consume(1, 'ball-a'), true, 'reset clears prior swing contact records');

console.log('PASS sport-contract: Table Tennis, Tennis, Badminton & Mini-Golf contracts, >=70% reuse & once-only swept contact gate.');
