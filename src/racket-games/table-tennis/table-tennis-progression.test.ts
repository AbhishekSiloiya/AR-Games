import assert from 'node:assert/strict';
import {
  PADDLE_SKINS,
  activePaddleSkin,
  defaultTableTennisProgress,
  normalizeProgress,
  recordTableTennisMatch,
  selectPaddleSkin,
  tableTennisProgress,
  tableTennisQuests,
} from './table-tennis-progression.ts';

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  },
});

const initial = tableTennisProgress();
assert.deepEqual(initial, defaultTableTennisProgress());
assert.equal(activePaddleSkin(initial).id, 'classic');

// Attempting to equip a locked paddle safely stays on classic.
assert.equal(selectPaddleSkin('ice').selectedSkin, 'classic');

// Corrupted JSON recovers cleanly.
store.set('air.racket.tabletennis.progress.v1', '{not-json');
assert.deepEqual(tableTennisProgress(), defaultTableTennisProgress());

// Recording skill shots unlocks Neon Ice & Solar Spin and equips the latest unlock.
const r1 = recordTableTennisMatch({ stage: 1, won: false, serves: 2, slices: 2, topspins: 1, backhands: 0, aces: 0, bestStreak: 3 });
assert.ok(r1.progress.unlocked.includes('ice'));
assert.ok(!r1.progress.unlocked.includes('solar'));
assert.equal(r1.newlyUnlocked.map((s) => s.id).join(','), 'ice');
assert.equal(r1.progress.selectedSkin, 'ice');

// Winning a set + completing remaining spins/backhands unlocks Shadow Carbon, Solar Spin & Royal Champion.
const r2 = recordTableTennisMatch({ stage: 2, won: true, serves: 3, slices: 0, topspins: 2, backhands: 2, aces: 1, bestStreak: 5 });
assert.equal(PADDLE_SKINS.length, 5);
assert.equal(r2.progress.unlocked.length, 5);
assert.ok(r2.progress.stagesWon.includes(2));

// Switching between unlocked paddles persists cleanly.
assert.equal(selectPaddleSkin('carbon').selectedSkin, 'carbon');
assert.equal(activePaddleSkin().id, 'carbon');

// Quests reflect completion progress accurately.
const quests = tableTennisQuests(tableTennisProgress());
assert.equal(quests.length, 4);
assert.ok(quests.every((q) => q.done && q.current === q.target));
assert.deepEqual(normalizeProgress({ unlocked: ['ice'] as never }).unlocked, ['classic', 'ice']);

console.log('PASS table tennis progression: skill unlocks, First-to-5 victory badges, skin selection and quests.');
