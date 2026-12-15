import assert from 'node:assert/strict';
import {
  SLICE_STAGE_NOTES,
  SLICE_TUNING,
  normalizeSliceSettings,
  sliceSettings,
  sliceStageNote,
} from './slice-settings.ts';

assert.deepEqual(normalizeSliceSettings(null), { difficulty: 'sport', blitzBounty: true });
assert.deepEqual(normalizeSliceSettings({ difficulty: 'invalid', blitzBounty: false }), {
  difficulty: 'sport',
  blitzBounty: false,
});
assert.deepEqual(normalizeSliceSettings({ difficulty: 'pro', blitzBounty: false }), {
  difficulty: 'pro',
  blitzBounty: false,
});

assert.ok(SLICE_TUNING.chill.sliceSpeed < SLICE_TUNING.sport.sliceSpeed);
assert.ok(SLICE_TUNING.sport.sliceSpeed < SLICE_TUNING.pro.sliceSpeed);
assert.ok(SLICE_TUNING.chill.spawnScale < SLICE_TUNING.sport.spawnScale);
assert.ok(SLICE_TUNING.sport.spawnScale < SLICE_TUNING.pro.spawnScale);
assert.ok(SLICE_TUNING.chill.bombRate < SLICE_TUNING.sport.bombRate);
assert.ok(SLICE_TUNING.sport.bombRate < SLICE_TUNING.pro.bombRate);
assert.ok(SLICE_TUNING.chill.reachMult > SLICE_TUNING.pro.reachMult);

assert.equal(SLICE_STAGE_NOTES.length, 5);
assert.equal(sliceStageNote(1), SLICE_STAGE_NOTES[0]);
assert.equal(sliceStageNote(5), SLICE_STAGE_NOTES[4]);
assert.equal(sliceStageNote(99), SLICE_STAGE_NOTES[4]);

assert.deepEqual(sliceSettings(), { difficulty: 'sport', blitzBounty: true });
console.log('PASS slice settings normalization, monotonic tuning tiers, and stage notes');
