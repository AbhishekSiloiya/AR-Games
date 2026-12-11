import assert from 'node:assert/strict';
import { createSportLockerStore, type SportProgressBase, type SportSkinEntry } from './sport-progression.ts';

type PutterId = 'wood' | 'brass' | 'neon';
type PutterSkin = SportSkinEntry<PutterId>;
type GolfProgress = SportProgressBase<PutterId> & { holesInOne: number; bankShots: number };

const GOLF_SKINS: readonly PutterSkin[] = [
  { id: 'wood', name: 'Classic Putter', unlockHint: 'Starter' },
  { id: 'brass', name: 'Golden Brass', unlockHint: 'Sink 2 Bank Putts' },
  { id: 'neon', name: 'Arcade Neon', unlockHint: 'Score a Hole-in-One' },
];

const store = createSportLockerStore<PutterId, PutterSkin, GolfProgress>({
  storageKey: 'moon.test.golf.v1',
  skins: GOLF_SKINS,
  defaultProgress: () => ({ v: 1, selectedSkin: 'wood', unlocked: ['wood'], holesInOne: 0, bankShots: 0 }),
  normalizeFields: (raw) => ({
    holesInOne: typeof raw.holesInOne === 'number' && raw.holesInOne >= 0 ? Math.floor(raw.holesInOne) : 0,
    bankShots: typeof raw.bankShots === 'number' && raw.bankShots >= 0 ? Math.floor(raw.bankShots) : 0,
  }),
  evaluateUnlocks: (p) => {
    const ids: PutterId[] = ['wood', ...p.unlocked];
    if (p.bankShots >= 2) ids.push('brass');
    if (p.holesInOne >= 1) ids.push('neon');
    return ids;
  },
  questRules: [
    { id: 'bank', label: 'Sink 2 Bank Putts', target: 2, reward: 'Golden Brass', value: (p) => p.bankShots },
    { id: 'ace', label: 'Score a Hole-in-One', target: 1, reward: 'Arcade Neon', value: (p) => p.holesInOne },
  ],
});

const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
    removeItem: (k: string) => mem.delete(k),
  },
});

const bad = store.normalize({ selectedSkin: 'hacked' as PutterId, unlocked: ['brass'], holesInOne: -5 });
assert.deepEqual(bad.unlocked, ['wood', 'brass']);
assert.equal(bad.selectedSkin, 'wood');
assert.equal(bad.holesInOne, 0);

const res = store.applyProgressUpdate((cur) => ({ ...cur, bankShots: cur.bankShots + 2 }));
assert.equal(res.newlyUnlocked.length, 1);
assert.equal(res.newlyUnlocked[0].id, 'brass');
assert.equal(store.activeSkin().id, 'brass');
assert.equal(store.quests(res.progress)[0].done, true);

console.log('PASS sport-progression: generic multi-sport locker normalization, skin unlock & quests.');
