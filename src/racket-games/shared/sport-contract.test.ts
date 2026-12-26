import assert from 'node:assert/strict';
import { RACKET_SPORT_CONTRACTS, createSweptContactGate } from './sport-contract.ts';

for (const contract of Object.values(RACKET_SPORT_CONTRACTS)) {
  assert.ok(contract.reuseShare >= 0.7, `${contract.id} reuse >= 70%`);
  assert.ok(contract.swingWindow.activeMs > 0 && contract.swingWindow.minSpeed > 0);
}
assert.equal(RACKET_SPORT_CONTRACTS.tennis.supportsDoubles, true);
assert.equal(RACKET_SPORT_CONTRACTS.squash.hasWalls, true);
assert.equal(RACKET_SPORT_CONTRACTS.squash.hasNet, false);

const gate = createSweptContactGate();
assert.equal(gate.consume(1, 'ball-1'), true);
assert.equal(gate.consume(1, 'ball-1'), false, 'same swing cannot double-hit');
assert.equal(gate.consume(2, 'ball-1'), true, 'new swing can hit again');
gate.reset();
assert.equal(gate.size, 0);
assert.equal(gate.consume(1, 'ball-1'), true, 'reset clears history');

console.log('PASS shared racket sport contract & once-only swept contact gate.');
