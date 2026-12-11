import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHARACTER_SOCKETS, MOON_CAST, castOf, isCastId, resolvePlayableModelUrl } from './character-registry.ts';

assert.deepEqual(
  MOON_CAST.map((c) => c.id),
  ['rizzquake', 'kip', 'sway'],
  'canonical starter cast contains Rizzquake, Kip and Sway',
);

const rizz = castOf('rizzquake');
assert.equal(rizz.readiness.modelReady, true);
assert.equal(rizz.modelUrl, '/assets/moon/jab/rizzquake.glb');
assert.ok(CHARACTER_SOCKETS.every((s) => !!rizz.sockets[s]), 'Rizzquake defines all 9 contract sockets');

// Verify Rizzquake GLB on disk contains every bone and clip listed in the registry.
const glb = fs.readFileSync('public' + rizz.modelUrl);
const headerLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.subarray(20, 20 + headerLen).toString('utf8')) as {
  nodes?: { name?: string }[];
  animations?: { name?: string }[];
};
const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
for (const [role, boneName] of Object.entries(rizz.boneMap ?? {})) {
  assert.ok(nodeNames.has(boneName), `missing bone "${boneName}" for role "${role}" in rizzquake.glb`);
}
for (const socket of CHARACTER_SOCKETS) {
  const spec = rizz.sockets[socket];
  assert.ok(spec && nodeNames.has(spec.bone), `socket "${socket}" references missing bone "${spec?.bone}"`);
}
const clipNames = new Set((gltf.animations ?? []).map((a) => a.name).filter(Boolean));
for (const clip of rizz.verifiedClips) {
  assert.ok(clipNames.has(clip), `missing verified clip "${clip}" in rizzquake.glb`);
}

// Kip and Sway must remain honestly un-rigged until GLBs exist.
for (const pendingId of ['kip', 'sway'] as const) {
  const c = castOf(pendingId);
  assert.equal(isCastId(pendingId), true);
  assert.equal(c.readiness.modelReady, false);
  assert.equal(resolvePlayableModelUrl(pendingId), null);
  assert.equal(c.power.detail.includes('no'), true);
}

console.log('PASS character-registry: Rizzquake GLB bones/clips/sockets audited & Kip/Sway readiness explicit');
