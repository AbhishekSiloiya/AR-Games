import assert from 'node:assert/strict';
import { TABLE_TENNIS_STAGES, tableTennisFeed, tableTennisStage } from './table-tennis-stages.ts';

assert.equal(TABLE_TENNIS_STAGES.length, 5);
assert.equal(tableTennisStage(0).stage, 1);
assert.equal(tableTennisStage(99).stage, 5);
assert.ok(TABLE_TENNIS_STAGES.every((st) => st.rivalName && st.rivalColor && st.rivalTag));

// Stage 1 onboarding: feeds stay primarily on the player's forehand side, mirrored cleanly by handedness.
for (let i = 0; i < 6; i++) {
  const rightFeed = tableTennisFeed(1, i, 10, false, 'right');
  const leftFeed = tableTennisFeed(1, i, 10, false, 'left');
  assert.ok(rightFeed.x >= 0.4, `right-handed stage 1 feed ${i} should land on forehand (+x), got ${rightFeed.x}`);
  assert.ok(leftFeed.x <= -0.4, `left-handed stage 1 feed ${i} should land on forehand (-x), got ${leftFeed.x}`);
  assert.equal(Math.round((rightFeed.x + leftFeed.x) * 1000), 0, 'stage 1 feeds mirror across center');
}

// Stage 2 crosses wings; Stage 3 adds corner targets; Stage 4 introduces curve and lobs.
const stage2 = Array.from({ length: 6 }, (_, i) => tableTennisFeed(2, i, 15, false, 'right').x);
assert.ok(stage2.some((x) => x > 0.5) && stage2.some((x) => x < -0.5), 'stage 2 mixes forehand and backhand');

const stage3 = Array.from({ length: 6 }, (_, i) => tableTennisFeed(3, i, 15, false, 'right'));
assert.ok(stage3.some((f) => f.targetZone !== null), 'stage 3 exposes glowing target zones');

const stage4 = Array.from({ length: 8 }, (_, i) => tableTennisFeed(4, i, 15, false, 'right'));
assert.ok(stage4.some((f) => f.lob) && stage4.some((f) => Math.abs(f.bend) > 0.2), 'stage 4 includes high lobs and spin curves');

// Practice uses steady predictable forehand feeds for the chosen hand.
const pRight = tableTennisFeed(5, 0, 5, true, 'right');
const pLeft = tableTennisFeed(5, 0, 5, true, 'left');
assert.ok(pRight.x > 0 && pLeft.x < 0);
assert.equal(pRight.lob, false);

console.log('PASS table tennis stages: 5 authored stages, mirrored forehand onboarding, target zones, lobs and curves.');
