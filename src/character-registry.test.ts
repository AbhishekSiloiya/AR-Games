import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHARACTER_SOCKETS, MOON_CAST, castOf, isCastId, resolvePlayableModelUrl } from './character-registry.ts';

assert.deepEqual(
  MOON_CAST.map((c) => c.id),
  ['rizzquake', 'kip', 'sway'],
  'canonical starter cast contains Rizzquake, Kip and Sway',
);

for (const id of ['rizzquake', 'kip', 'sway'] as const) {
  const ch = castOf(id);
  assert.equal(isCastId(id), true);
  assert.equal(ch.readiness.modelReady, true);
  assert.ok(ch.modelUrl, `${id} has modelUrl`);
  assert.equal(resolvePlayableModelUrl(id), ch.modelUrl);
  assert.ok(CHARACTER_SOCKETS.every((s) => !!ch.sockets[s]), `${id} defines all 9 contract sockets`);

  const glb = fs.readFileSync('public' + ch.modelUrl);
  const headerLen = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + headerLen).toString('utf8')) as {
    nodes?: { name?: string }[];
    animations?: { name?: string }[];
  };
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  for (const [role, boneName] of Object.entries(ch.boneMap ?? {})) {
    assert.ok(nodeNames.has(boneName), `${id}: missing bone "${boneName}" for role "${role}"`);
  }
  for (const socket of CHARACTER_SOCKETS) {
    const spec = ch.sockets[socket];
    assert.ok(spec && nodeNames.has(spec.bone), `${id}: socket "${socket}" references missing bone "${spec?.bone}"`);
  }
  const clipNames = new Set((gltf.animations ?? []).map((a) => a.name).filter(Boolean));
  for (const clip of ch.verifiedClips) {
    assert.ok(clipNames.has(clip), `${id}: missing verified clip "${clip}"`);
  }
}

console.log('PASS character-registry: Rizzquake, Kip & Sway GLB bones, clips & 9 sockets verified on disk');
