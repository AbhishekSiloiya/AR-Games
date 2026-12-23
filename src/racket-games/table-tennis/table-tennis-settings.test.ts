import assert from 'node:assert/strict';
import {
  dominantHandIndex,
  dominantJoints,
  normalizeTableTennisSettings,
  offHandIndex,
  paceFactor,
  saveTableTennisSettings,
  tableTennisSettings,
} from './table-tennis-settings.ts';

const defaults = normalizeTableTennisSettings(null);
assert.deepEqual(defaults, { hand: null, input: 'hand', pace: 'sport', matchMode: 'set', circles: true, practice: true });

assert.deepEqual(
  normalizeTableTennisSettings({ hand: 'left', pace: 'chill', matchMode: 'arcade', circles: false, practice: false }),
  { hand: 'left', input: 'hand', pace: 'chill', matchMode: 'arcade', circles: false, practice: false },
);
assert.deepEqual(
  normalizeTableTennisSettings({ hand: 'invalid' as never, pace: 'nope' as never, matchMode: 'bogus' as never }),
  { hand: null, input: 'hand', pace: 'sport', matchMode: 'set', circles: true, practice: true },
);

assert.equal(dominantHandIndex('left'), 0);
assert.equal(dominantHandIndex('right'), 1);
assert.equal(offHandIndex('left'), 1);
assert.equal(offHandIndex('right'), 0);
assert.deepEqual(dominantJoints('left'), { shoulder: 11, elbow: 13, wrist: 15 });
assert.deepEqual(dominantJoints('right'), { shoulder: 12, elbow: 14, wrist: 16 });
assert.ok(paceFactor('chill') < paceFactor('sport') && paceFactor('sport') < paceFactor('pro'));

// Simulated storage persistence round-trip
const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  },
});
assert.equal(tableTennisSettings().hand, null);
saveTableTennisSettings({ hand: 'left', pace: 'pro', matchMode: 'arcade', circles: false, practice: false });
assert.deepEqual(tableTennisSettings(), { hand: 'left', input: 'hand', pace: 'pro', matchMode: 'arcade', circles: false, practice: false });
store.set('air.racket.tabletennis.settings.v1', '{broken-json');
assert.deepEqual(tableTennisSettings(), defaults);

console.log('PASS table tennis settings: unset hand prompt, validation, joint mapping and safe storage.');

assert.equal(saveTableTennisSettings({ input: 'racket' }).input, 'racket');
assert.equal(normalizeTableTennisSettings({ input: 'invalid' as never }).input, 'hand');
