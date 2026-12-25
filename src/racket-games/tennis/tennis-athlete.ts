import { BoundingBox, Color, Quat, Vec3, type Asset, type ContainerResource, type Entity, type MeshInstance, type StandardMaterial } from 'playcanvas';
import { app, flat, lit, node, ribbon, show, shapes, trailLook, type Scene } from '../../engine.ts';
import type { TennisAthleteProfile } from './tennis-cast.ts';
import type { RacketSkin } from './tennis-progression.ts';

export type AthleteVisualState = {
  x: number;
  z: number;
  swing: number;
  jumping?: boolean;
  running?: number;
  celebrating?: boolean;
  facingAway?: boolean;
};

const modelCache = new Map<string, Promise<ContainerResource>>();
function loadGlb(url: string): Promise<ContainerResource> {
  let pending = modelCache.get(url);
  if (!pending) {
    pending = new Promise<ContainerResource>((resolve, reject) => {
      app.assets.loadFromUrl(url, 'container', (err, asset?: Asset) => {
        if (err || !asset?.resource) reject(err ?? Error(`Failed to load ${url}`));
        else resolve(asset.resource as ContainerResource);
      });
    });
    modelCache.set(url, pending);
    pending.catch(() => modelCache.delete(url));
  }
  return pending;
}

const hexToColor = (hex: string) => new Color().fromString(hex);

function applyKitTint(model: Entity, profile: TennisAthleteProfile) {
  const renders = model.findComponents('render') as unknown as { meshInstances: MeshInstance[] }[];
  const seen = new Set<StandardMaterial>();
  for (const r of renders) {
    for (const mi of r.meshInstances) {
      const src = mi.material as StandardMaterial | undefined;
      if (!src) continue;
      // Clone per athlete instance so two characters never mutate each other's jersey colors.
      const mat = src.clone();
      mi.material = mat;
      if (seen.has(mat)) continue;
      seen.add(mat);
      const name = (src.name || '').toLowerCase();
      if (name === 'skin') mat.diffuse = hexToColor(profile.skinHex);
      else if (name.includes('hair') && !name.includes('eyebrow')) mat.diffuse = hexToColor(profile.hairHex);
      else if (name === 'purple' || name === 'lightbrown' || name === 'red_dark' || name === 'green' || name === 'brown_02') {
        mat.diffuse = hexToColor(profile.shirtHex);
      } else if (name === 'orange' || name === 'grey' || name === 'lightblue' || name === 'lightgreen' || name === 'gold' || name === 'brown2') {
        mat.diffuse = hexToColor(profile.bottomHex);
      } else if (name === 'white') {
        mat.diffuse = hexToColor(profile.id === 'maya' || profile.id === 'zoe' ? profile.shirtHex : profile.shoeHex);
      }
      mat.gloss = 0.25;
      mat.useMetalness = false;
      mat.useFog = false;
      mat.update();
    }
  }
}

function measureWorldBounds(entity: Entity): BoundingBox {
  const box = new BoundingBox();
  let has = false;
  const renders = entity.findComponents('render') as unknown as { meshInstances: MeshInstance[] }[];
  for (const r of renders) {
    for (const mi of r.meshInstances) {
      if (!has) {
        box.copy(mi.aabb);
        has = true;
      } else {
        box.add(mi.aabb);
      }
    }
  }
  return box;
}

/**
 * Real sculpted, rigged CC0 humanoid 3D athlete (Quaternius Modular Men / Women)
 * dynamically kitted in each player's team colors, grounded via BoundingBox,
 * with a virtual tennis racket attached directly to the Hand.R / Hand.L bone.
 */
export async function createTennisAthlete(
  scene: Scene,
  profile: TennisAthleteProfile,
  skin: RacketSkin,
  handedness: 'right' | 'left',
  facingAway: boolean,
  trailHexOverride?: string,
) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  const root = node(scene.root);
  root.name = `tennis-athlete-${profile.id}`;
  // Quaternius models face +Z; hero near side faces -Z (away from camera toward far court).
  root.setLocalEulerAngles(0, facingAway ? 180 : 0, 0);

  // Dual-layer grounded contact shadow beneath the athlete's sneakers.
  const shadow = node(scene.root, shapes.circle(0.68, 24), flat('#07101d', { opacity: 0.26, fog: false }));
  shadow.setLocalEulerAngles(-90, 0, 0);
  node(shadow, shapes.circle(0.42, 20), flat('#07101d', { opacity: 0.22, fog: false }), [0, 0, 0.002]);

  const frameMat = lit(skin.frameHex || profile.racketHex, { emissive: profile.racketHex, glow: 0.45, twoSided: true, fog: false });
  const stringMat = flat(skin.stringHex, { opacity: 0.22, fog: false, twoSided: true });
  const gripMat = lit('#1e293b', { fog: false });

  const container = await loadGlb(profile.glbUrl!);
  if (disposed) return null;

  const model = container.instantiateRenderEntity({ castShadows: false, receiveShadows: false });
  model.name = `tennis-glb-${profile.id}`;
  root.addChild(model);
  applyKitTint(model, profile);

  // Normalize height dynamically to ~2.05m athletic arcade scale & ground shoes cleanly at y = 0.
  const rawBox = measureWorldBounds(model);
  const rawHeight = Math.max(0.01, rawBox.halfExtents.y * 2);
  const targetHeight = 2.15;
  const sFactor = targetHeight / rawHeight;
  model.setLocalScale(sFactor, sFactor, sFactor);
  model.setLocalPosition(0, 0, 0);
  // Re-measure after scaling so soles sit flush at y = 0.
  const scaledBox = measureWorldBounds(model);
  const minY = scaledBox.center.y - scaledBox.halfExtents.y;
  model.setLocalPosition(0, -minY, 0);

  // Grab real skeleton bones for smooth procedural tennis animation & racket attachment!
  const findBone = (name: string) => model.findByName(name) as Entity | null;
  const hips = findBone('Hips');
  const torso = findBone('Torso') ?? findBone('Chest');
  const upperArmDom = findBone(handedness === 'left' ? 'UpperArm.L' : 'UpperArm.R');
  const lowerArmDom = findBone(handedness === 'left' ? 'LowerArm.L' : 'LowerArm.R');
  const handBone = findBone(handedness === 'left' ? 'Hand.L' : 'Hand.R');
  const upperArmOff = findBone(handedness === 'left' ? 'UpperArm.R' : 'UpperArm.L');
  const lowerArmOff = findBone(handedness === 'left' ? 'LowerArm.R' : 'LowerArm.L');
  const upperLegL = findBone('UpperLeg.L') ?? findBone('Thigh.L');
  const upperLegR = findBone('UpperLeg.R') ?? findBone('Thigh.R');
  const lowerLegL = findBone('LowerLeg.L') ?? findBone('Shin.L');
  const lowerLegR = findBone('LowerLeg.R') ?? findBone('Shin.R');

  const saveRest = (e: Entity | null) => (e ? e.getLocalRotation().clone() : new Quat());
  const restHips = saveRest(hips);
  const restTorso = saveRest(torso);
  const restUADom = saveRest(upperArmDom);
  const restLADom = saveRest(lowerArmDom);
  const restUAOff = saveRest(upperArmOff);
  const restLAOff = saveRest(lowerArmOff);
  const restLegL = saveRest(upperLegL);
  const restLegR = saveRest(upperLegR);
  const restShinL = saveRest(lowerLegL);
  const restShinR = saveRest(lowerLegR);

  // Build tennis racket in TRUE world-scale meters (zero gaps, crisp rim, translucent strings).
  const racketRoot = node(scene.root);
  racketRoot.name = `tennis-racket-${profile.id}`;
  racketRoot.setLocalScale(0.84, 0.84, 0.84);
  node(racketRoot, shapes.cylinder(0.026, 0.32, 12), gripMat, [0, 0.08, 0]);
  const thL = node(racketRoot, shapes.box(0.028, 0.26, 0.026), frameMat, [-0.075, 0.33, 0]);
  thL.setLocalEulerAngles(0, 0, -28);
  const thR = node(racketRoot, shapes.box(0.028, 0.26, 0.026), frameMat, [0.075, 0.33, 0]);
  thR.setLocalEulerAngles(0, 0, 28);
  node(racketRoot, shapes.box(0.24, 0.028, 0.028), frameMat, [0, 0.44, 0]);
  const headCenter = node(racketRoot, undefined, undefined, [0, 0.68, 0]);
  node(headCenter, shapes.ring(0.22, 0.285, 28), frameMat);
  node(headCenter, shapes.circle(0.222, 24), stringMat);

  // Flowing racket swing ribbon trail.
  const TRAIL = 12;
  const trailHex = trailHexOverride || skin.trailHex || profile.trailHex;
  const trail = ribbon(scene.root, TRAIL, trailLook(trailHex));
  const pts = new Float32Array(TRAIL * 3);
  let trailPrimed = false;

  const qDelta = new Quat();
  const qOut = new Quat();
  const wp = new Vec3();
  const domSign = handedness === 'left' ? -1 : 1;

  const poseBone = (e: Entity | null, rest: Quat, rx: number, ry: number, rz: number) => {
    if (!e) return;
    qDelta.setFromEulerAngles(rx, ry, rz);
    qOut.mul2(rest, qDelta);
    e.setLocalRotation(qOut);
  };

  let tClock = 0;
  let prevX = 0;

  return {
    root,
    reset() {
      trailPrimed = false;
      show(trail.entity, false);
    },
    update(dt: number, st: AthleteVisualState, motionFx: boolean) {
      tClock += dt;
      const moveVel = dt > 0 ? (st.x - prevX) / dt : 0;
      prevX = st.x;
      const speed = Math.min(1, Math.abs(st.running ?? moveVel) / 4.2);

      const jumpY = st.jumping ? 0.44 : st.celebrating ? Math.abs(Math.sin(tClock * 9)) * 0.36 : 0;
      const readyBounce = Math.abs(Math.sin(tClock * 4.4 + (facingAway ? 0 : 1.5))) * 0.045;
      root.setLocalPosition(st.x, jumpY + readyBounce, st.z);
      shadow.setLocalPosition(st.x, 0.028, st.z);
      const shScale = Math.max(0.65, 1 - jumpY * 0.4);
      shadow.setLocalScale(shScale, shScale, 1);

      // Lean slightly into lateral movement & torso twist on swing!
      poseBone(hips, restHips, 8, (moveVel * (facingAway ? -1 : 1)) * 2.2, 0);
      poseBone(torso, restTorso, 6, domSign * st.swing * -32, 0);

      // Leg stride when moving across baseline; athletic ready bend when stationary.
      const stride = Math.sin(tClock * 14) * (speed * 28);
      poseBone(upperLegL, restLegL, -10 + stride, 0, 0);
      poseBone(upperLegR, restLegR, -10 - stride, 0, 0);
      poseBone(lowerLegL, restShinL, 14 + Math.max(0, -stride * 0.6), 0, 0);
      poseBone(lowerLegR, restShinR, 14 + Math.max(0, stride * 0.6), 0, 0);

      // Athletic arms & crisp racket swing arc (natural tucked elbows, never T/A-pose)!
      if (st.celebrating) {
        poseBone(upperArmDom, restUADom, -95 + Math.sin(tClock * 10) * 14, 0, domSign * 14);
        poseBone(lowerArmDom, restLADom, -30, 0, 0);
        poseBone(upperArmOff, restUAOff, -90, 0, -domSign * 18);
        poseBone(lowerArmOff, restLAOff, -25, 0, 0);
      } else if (st.swing > 0.02) {
        const s = st.swing;
        poseBone(upperArmDom, restUADom, -42 - s * 42, domSign * (1 - s * 1.6) * 44, domSign * 16);
        poseBone(lowerArmDom, restLADom, -36 - s * 24, 0, 0);
        poseBone(upperArmOff, restUAOff, -24, 0, -domSign * 12);
        poseBone(lowerArmOff, restLAOff, -34, 0, 0);
      } else {
        // Athletic ready-stance holding racket out front!
        poseBone(upperArmDom, restUADom, -32, domSign * -18, domSign * -8);
        poseBone(lowerArmDom, restLADom, -65, 0, 0);
        poseBone(upperArmOff, restUAOff, -26, domSign * 14, -domSign * -8);
        poseBone(lowerArmOff, restLAOff, -56, 0, 0);
      }

      // Track racket cleanly in true world space anchored right inside the sculpted athlete's hand!
      const handWorld = handBone ? handBone.getPosition() : new Vec3(st.x + domSign * 0.45, jumpY + 1.05, st.z + (facingAway ? -0.25 : 0.25));
      racketRoot.setLocalPosition(handWorld.x, handWorld.y - 0.02, handWorld.z + (facingAway ? -0.06 : 0.06));
      const baseYaw = facingAway ? 180 : 0;
      const swingPitch = st.celebrating ? -18 : st.swing > 0.02 ? 25 + st.swing * 55 : 28;
      const swingRoll = st.swing > 0.02 ? domSign * (1 - st.swing * 1.4) * 38 : domSign * -22;
      racketRoot.setLocalEulerAngles(swingPitch, baseYaw + domSign * st.swing * 48, swingRoll);

      if (show(trail.entity, motionFx && st.swing > 0.08)) {
        wp.copy(headCenter.getPosition());
        if (!trailPrimed) {
          for (let k = 0; k < TRAIL; k++) pts.set([wp.x, wp.y, wp.z], k * 3);
          trailPrimed = true;
        } else {
          pts.copyWithin(3, 0, (TRAIL - 1) * 3);
          pts.set([wp.x, wp.y, wp.z], 0);
        }
        const pos = trail.positions;
        for (let k = 0; k < TRAIL; k++) {
          const w = (1 - k / TRAIL) * 0.28 * st.swing;
          pos.set([pts[k * 3], pts[k * 3 + 1] - w, pts[k * 3 + 2], pts[k * 3], pts[k * 3 + 1] + w, pts[k * 3 + 2]], k * 6);
        }
        trail.commit();
      } else {
        trailPrimed = false;
      }
    },
  };
}
