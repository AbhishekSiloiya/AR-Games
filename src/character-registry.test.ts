import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CHARACTER_BUDGET,
  CHARACTER_SOCKETS,
  MOON_CAST,
  castOf,
  isCastId,
  resolvePlayableModelUrl,
} from './character-registry.ts';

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
  assert.ok(
    glb.length <= CHARACTER_BUDGET.maxGlbBytes,
    `${id}: GLB ${(glb.length / 1_048_576).toFixed(2)} MB exceeds ${(CHARACTER_BUDGET.maxGlbBytes / 1_048_576).toFixed(1)} MB budget`,
  );

  const headerLen = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + headerLen).toString('utf8')) as {
    nodes?: { name?: string }[];
    animations?: { name?: string }[];
    meshes?: { primitives?: { indices?: number; attributes?: { POSITION?: number } }[] }[];
    accessors?: { count: number; min?: number[]; max?: number[] }[];
  };

  // Triangle budget: new exports must be <= 30k; legacy GLBs flagged needsRetopo cannot regress above their ceiling.
  let triangles = 0;
  let minY = Infinity;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const idx = prim.indices !== undefined ? gltf.accessors?.[prim.indices] : undefined;
      if (idx) triangles += Math.floor(idx.count / 3);
      const pos = prim.attributes?.POSITION !== undefined ? gltf.accessors?.[prim.attributes.POSITION] : undefined;
      if (pos?.min && pos.min[1] < minY) minY = pos.min[1];
    }
  }
  const triLimit = ch.assetMetrics.needsRetopo ? ch.assetMetrics.retopoCeiling : CHARACTER_BUDGET.maxTriangles;
  assert.ok(
    triangles <= triLimit,
    `${id}: ${triangles} tris exceeds ${ch.assetMetrics.needsRetopo ? 'retopo ceiling' : 'budget'} ${triLimit}`,
  );
  assert.equal(triangles, ch.assetMetrics.triangles, `${id}: assetMetrics.triangles matches GLB on disk`);

  // Sole grounding check: effective sole height must sit within ±0.01m of floor y = 0.
  const effectiveMinY = minY + ch.groundOffsetY;
  assert.ok(
    Math.abs(effectiveMinY) <= CHARACTER_BUDGET.maxSoleOffsetMeters,
    `${id}: effective sole minY=${effectiveMinY.toFixed(4)}m outside ±${CHARACTER_BUDGET.maxSoleOffsetMeters}m`,
  );

  // Required core humanoid bones + optional character bones + all 9 sockets.
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  for (const role of CHARACTER_BUDGET.requiredBoneRoles) {
    const boneName = ch.boneMap?.[role];
    assert.ok(boneName && nodeNames.has(boneName), `${id}: missing required bone "${role}" -> "${boneName}"`);
  }
  for (const [role, boneName] of Object.entries(ch.boneMap ?? {})) {
    assert.ok(nodeNames.has(boneName), `${id}: missing bone "${boneName}" for role "${role}"`);
  }
  for (const socket of CHARACTER_SOCKETS) {
    const spec = ch.sockets[socket];
    assert.ok(spec && nodeNames.has(spec.bone), `${id}: socket "${socket}" references missing bone "${spec?.bone}"`);
  }

  // Verified clip contract (minimum 6 playable clips).
  const clipNames = new Set((gltf.animations ?? []).map((a) => a.name).filter(Boolean));
  assert.ok(
    ch.verifiedClips.length >= CHARACTER_BUDGET.minClips,
    `${id}: expected >= ${CHARACTER_BUDGET.minClips} clips, found ${ch.verifiedClips.length}`,
  );
  for (const clip of ch.verifiedClips) {
    assert.ok(clipNames.has(clip), `${id}: missing verified clip "${clip}"`);
  }
}

console.log('PASS character-registry: Rizzquake, Kip & Sway GLB size, tri ceiling, sole grounding, 16 bones, 6+ clips & 9 sockets verified');
