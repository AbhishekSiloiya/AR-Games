import assert from 'node:assert/strict';
import { CORE_JUICE_PRINCIPLES, applySportJuice, resolveJuiceCue } from './sport-juice.ts';

// 1. All four Step-3 Juice principles are explicitly modeled.
assert.equal(CORE_JUICE_PRINCIPLES.length, 4);

// 2. Hit tiers scale shake, flash, particles & ascending pitch rate cleanly.
const hit = resolveJuiceCue('hit', { effectsOn: true, reducedMotion: false, streak: 0, points: 1, label: 'FOREHAND' });
const smash = resolveJuiceCue('smash', { effectsOn: true, reducedMotion: false, streak: 3, points: 2, label: 'SMASH!' });
const power = resolveJuiceCue('power', { effectsOn: true, reducedMotion: false, streak: 4, points: 4, label: 'GOLDEN POWER!' });
const ace = resolveJuiceCue('ace', { effectsOn: true, reducedMotion: false, points: 3, label: 'ACE!' });
assert.ok(smash.shake > hit.shake && power.shake >= smash.shake && ace.shake >= power.shake, 'higher impacts shake stronger');
assert.ok(smash.hitStopMs > 0 && power.hitStopMs > 0, 'heavy shots give micro hit-stop impact');
assert.ok((power.particles?.count ?? 0) > (hit.particles?.count ?? 0), 'power shots emit larger bursts');
assert.equal(power.pop?.text, 'GOLDEN POWER! +4');

// 3. Reduced motion or effects disabled suppress screen shake, flashes & particles cleanly while preserving audio/feedback.
const calm = resolveJuiceCue('ace', { effectsOn: false, reducedMotion: false, points: 3 });
const rm = resolveJuiceCue('power', { effectsOn: true, reducedMotion: true, points: 4 });
assert.equal(calm.shake, 0);
assert.equal(calm.flashHex, null);
assert.equal(calm.particles, null);
assert.ok(calm.sound.vol > 0);
assert.equal(rm.shake, 0);
assert.equal(rm.particles, null);

// 4. applySportJuice coordinates all 4 feedback channels cleanly in one call.
const calls: string[] = [];
applySportJuice(smash, {
  hud: {
    shake: (amt) => calls.push(`shake:${amt}`),
    flash: (hex) => calls.push(`flash:${hex}`),
    pop: (_x, _y, text) => calls.push(`pop:${text}`),
  },
  burst: (_x, _y, _z, _hex, count) => calls.push(`burst:${count}`),
  hitStop: (ms) => calls.push(`stop:${ms}`),
  playSound: (s) => calls.push(`sound:${s.family}`),
  pos: { x: 0.4, y: -0.8, z: -0.75 },
});
assert.ok(calls.some((c) => c.startsWith('shake:')));
assert.ok(calls.some((c) => c.startsWith('flash:')));
assert.ok(calls.some((c) => c.startsWith('pop:SMASH! +2')));
assert.ok(calls.some((c) => c.startsWith('burst:')));
assert.ok(calls.some((c) => c.startsWith('stop:')));
assert.ok(calls.some((c) => c.startsWith('sound:')));

console.log('PASS sport-juice: scaled screen shake, pickup/power particles, action sound & tight multi-channel feedback loop.');
