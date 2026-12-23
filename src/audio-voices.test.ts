import assert from 'node:assert/strict';
import { MAX_SFX_VOICES, createVoicePool, defaultSfxPriority } from './audio-voices.ts';

assert.equal(MAX_SFX_VOICES, 8);
assert.equal(defaultSfxPriority('impactMetal_heavy'), 'critical');
assert.equal(defaultSfxPriority('confirmation'), 'critical');
assert.equal(defaultSfxPriority('jingle_win'), 'critical');
assert.equal(defaultSfxPriority('powerUp'), 'high');
assert.equal(defaultSfxPriority('impactWood_heavy'), 'high');
assert.equal(defaultSfxPriority('select'), 'normal');
assert.equal(defaultSfxPriority('laser'), 'normal');
assert.equal(defaultSfxPriority('tick'), 'low');

const pool = createVoicePool(8);
const stopped: string[] = [];

// Fill pool with 8 low-priority coin/hover ticks.
const lowIds: number[] = [];
for (let i = 0; i < 8; i++) {
  const id = pool.acquire('low', () => stopped.push(`low-${i}`));
  assert.ok(id !== null);
  lowIds.push(id);
}
assert.equal(pool.diagnostics().active, 8);
assert.equal(pool.diagnostics().peak, 8);

// Incoming critical damage cue must steal oldest low-priority tick.
const critId = pool.acquire('critical', () => stopped.push('crit'));
assert.ok(critId !== null);
assert.equal(pool.diagnostics().active, 8);
assert.equal(pool.diagnostics().peak, 8);
assert.equal(pool.diagnostics().stolen, 1);
assert.deepEqual(stopped, ['low-0']);

// Replace remaining low/normal voices with critical voices; low incoming must be dropped.
for (let i = 0; i < 7; i++) {
  assert.ok(pool.acquire('critical', () => stopped.push(`crit-${i}`)) !== null);
}
assert.equal(pool.acquire('low', () => stopped.push('never')), null);
assert.equal(pool.acquire('high', () => stopped.push('never-high')), null);
assert.equal(pool.diagnostics().dropped, 2);
assert.equal(pool.diagnostics().peak, 8);
assert.ok(!stopped.includes('crit'), 'critical voice must survive low/high preemption attempts');

// stopAll clears every active voice cleanly on round end.
pool.stopAll();
assert.equal(pool.diagnostics().active, 0);
assert.equal(pool.diagnostics().peak, 8);
assert.ok(stopped.includes('crit'));

console.log('PASS audio-voices: 8-voice cap, priority preemption, dropped low ticks & clean round-end stopAll.');
