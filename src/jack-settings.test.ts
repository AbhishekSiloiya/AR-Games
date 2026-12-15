import assert from 'node:assert/strict';
import {
  JACK_STAGE_NOTES,
  JACK_TUNING,
  jackSettings,
  jackStageNote,
  normalizeJackSettings,
} from './jack-settings.ts';

assert.deepEqual(normalizeJackSettings(null), { difficulty: 'sport', bountyDuel: true });
assert.deepEqual(normalizeJackSettings({ difficulty: 'invalid', bountyDuel: false }), {
  difficulty: 'sport',
  bountyDuel: false,
});
assert.deepEqual(normalizeJackSettings({ difficulty: 'pro', bountyDuel: false }), {
  difficulty: 'pro',
  bountyDuel: false,
});

assert.ok(JACK_TUNING.chill.descentScale < JACK_TUNING.sport.descentScale);
assert.ok(JACK_TUNING.sport.descentScale < JACK_TUNING.pro.descentScale);
assert.ok(JACK_TUNING.chill.diveDuration > JACK_TUNING.sport.diveDuration);
assert.ok(JACK_TUNING.sport.diveDuration > JACK_TUNING.pro.diveDuration);

assert.equal(JACK_STAGE_NOTES.length, 5);
assert.equal(jackStageNote(1), JACK_STAGE_NOTES[0]);
assert.equal(jackStageNote(5), JACK_STAGE_NOTES[4]);
assert.equal(jackStageNote(99), JACK_STAGE_NOTES[4]);

assert.deepEqual(jackSettings(), { difficulty: 'sport', bountyDuel: true });
console.log('PASS jack settings normalization, monotonic wave/dive tiers, and stage notes');
