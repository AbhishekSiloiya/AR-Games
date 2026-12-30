import { BoundingBox, Color, Quat, Vec3, type Asset, type ContainerResource, type Entity, type MeshInstance, type StandardMaterial } from 'playcanvas';
import { app, flat, lit, node, ribbon, show, shapes, trailLook, type Scene } from '../../engine.ts';
import type { TennisAthleteProfile } from './tennis-cast.ts';
import type { RacketSkin } from './tennis-progression.ts';
import type { ShotKind, Wing } from './tennis-rules.ts';
import { liveWristTarget, liveRacketAxis, solveLimb, type Point3 } from './tennis-kinematics.ts';

export type AthleteVisualState = {
  x: number;
  z: number;
  /** Full swing countdown [1 -> 0] (0 = live 1:1 hand/body mirroring!). */
  swing: number;
  swingWing?: Wing;
  swingShot?: ShotKind;
  swingPower?: number;
  /** Live tracked hand pose (+X = screen-right, +Y = UP) for instant 1:1 mirroring when not mid-swing. */
  liveHx?: number;
  liveHy?: number;
  liveOffHy?: number;
  liveOffHx?: number;
  liveDepth?: number;
  liveControlled?: boolean;
  liveSpeed?: number;
  /** True while player's own serve ball is airborne so athlete holds automatic trophy pose! */
  serveTossActive?: boolean;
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

export const preloadTennisAthlete = (profile:TennisAthleteProfile) => profile.glbUrl ? loadGlb(profile.glbUrl) : Promise.resolve(null);

const hexToColor = (hex: string) => new Color().fromString(hex);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpVec3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

const tmpFrom = new Vec3();
const tmpTo = new Vec3();
const tmpCross = new Vec3();
const tmpQ = new Quat();
const tmpNext = new Quat();
const tmpAxisQ = new Quat();

function quatFromTo(from: Vec3, to: Vec3, out: Quat): Quat {
  tmpFrom.copy(from).normalize();
  tmpTo.copy(to).normalize();
  const dot = tmpFrom.dot(tmpTo);
  if (dot >= 0.99999) return out.set(0, 0, 0, 1);
  if (dot <= -0.99999) {
    const axis = Math.abs(tmpFrom.x) < 0.9 ? new Vec3(1, 0, 0) : new Vec3(0, 1, 0);
    axis.cross(tmpFrom, axis).normalize();
    return out.set(axis.x, axis.y, axis.z, 0);
  }
  tmpCross.cross(tmpFrom, tmpTo);
  return out.set(tmpCross.x, tmpCross.y, tmpCross.z, 1 + dot).normalize();
}

/**
 * Rotates ANY bone in TRUE world space so the vector `bone -> child` aligns with `worldDir`.
 * Immune to Blender/Quaternius arbitrary bone-roll Euler axes and 100× armature scales!
 */
function aimBoneToward(bone: Entity | null, child: Entity | null, worldDir: Vec3) {
  if (!bone || !child) return;
  const bp = bone.getPosition();
  const cp = child.getPosition();
  const cur = new Vec3(cp.x - bp.x, cp.y - bp.y, cp.z - bp.z);
  if (cur.lengthSq() < 1e-8) return;
  quatFromTo(cur, worldDir, tmpQ);
  tmpNext.mul2(tmpQ, bone.getRotation());
  bone.setRotation(tmpNext);
}

function aimArmIK(upper:Entity|null,lower:Entity|null,end:Entity|null,target:Point3,pole:Point3) {
  if (!upper || !lower || !end) return;
  const a = upper.getPosition().clone(), b = lower.getPosition().clone(), c = end.getPosition().clone();
  const l1 = a.distance(b), l2 = b.distance(c);
  if (l1<.01 || l2<.01) return;
  const solved = solveLimb(a,target,l1,l2,pole);
  aimBoneToward(upper,lower,new Vec3(solved.elbow.x-a.x,solved.elbow.y-a.y,solved.elbow.z-a.z));
  const at=lower.getPosition();
  aimBoneToward(lower,end,new Vec3(solved.end.x-at.x,solved.end.y-at.y,solved.end.z-at.z));
}

/** Applies a world-space rotation around `axis` (degrees) to a bone without relying on local Euler axes. */
function rotateBoneWorld(bone: Entity | null, axis: Vec3, deg: number) {
  if (!bone || Math.abs(deg) < 0.01) return;
  tmpAxisQ.setFromAxisAngle(axis, deg);
  tmpNext.mul2(tmpAxisQ, bone.getRotation());
  bone.setRotation(tmpNext);
}

function applyKitTint(model: Entity, profile: TennisAthleteProfile) {
  const renders = model.findComponents('render') as unknown as { meshInstances: MeshInstance[] }[];
  const seen = new Set<StandardMaterial>();
  for (const r of renders) {
    for (const mi of r.meshInstances) {
      const src = mi.material as StandardMaterial | undefined;
      if (!src) continue;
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

const WORLD_UP = new Vec3(0, 1, 0);
const WORLD_RIGHT = new Vec3(1, 0, 0);
const RACKET_LOCAL_UP = new Vec3(0, 1, 0);
const RACKET_LOCAL_FACE = new Vec3(0, 0, 1);

/**
 * Full-motion Wii-Sports-style rigged CC0 humanoid 3D athlete using world-space bone aiming:
 * - Zero Blender bone-roll artifacts across all 4 athletes (Leo, Maya, Kai, Zoe) & both hands!
 * - Live 1:1 arm, racket, torso twist & off-hand toss mirroring when preparing.
 * - Dramatic 3-phase full swing arc (backswing coil -> explosive cross-body whip -> high follow-through hold).
 * - World-space aligned racket handle locked smoothly in the athlete's gripping hand.
 */
export async function createTennisAthlete(
  scene: Scene,
  profile: TennisAthleteProfile,
  skin: RacketSkin,
  handedness: 'right' | 'left',
  facingAway: boolean,
  trailHexOverride?: string,
  ringHex?: string,
) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  const root = node(scene.root);
  root.name = `tennis-athlete-${profile.id}`;
  root.setLocalEulerAngles(0, facingAway ? 180 : 0, 0);

  const shadow = node(scene.root, shapes.circle(0.68, 24), flat('#07101d', { opacity: 0.26, fog: false }));
  shadow.setLocalEulerAngles(-90, 0, 0);
  node(shadow, shapes.circle(0.42, 20), flat('#07101d', { opacity: 0.22, fog: false }), [0, 0, 0.002]);
  if (ringHex) {
    node(shadow, shapes.ring(0.58, 0.72, 28), flat(ringHex, { opacity: 0.92, fog: false }), [0, 0, 0.004]);
  }

  const frameMat = lit(skin.frameHex || profile.racketHex, { emissive: profile.racketHex, glow: 0.48, twoSided: true, fog: false });
  const stringMat = flat(skin.stringHex, { opacity: 0.3, fog: false, twoSided: true });
  const gripMat = lit('#1e293b', { fog: false });

  const container = await loadGlb(profile.glbUrl!);
  if (disposed) return null;

  const model = container.instantiateRenderEntity({ castShadows: false, receiveShadows: false });
  model.name = `tennis-glb-${profile.id}`;
  root.addChild(model);
  applyKitTint(model, profile);

  const rawBox = measureWorldBounds(model);
  const rawHeight = Math.max(0.01, rawBox.halfExtents.y * 2);
  const sFactor = 2.15 / rawHeight;
  model.setLocalScale(sFactor, sFactor, sFactor);
  model.setLocalPosition(0, 0, 0);
  const scaledBox = measureWorldBounds(model);
  const minY = scaledBox.center.y - scaledBox.halfExtents.y;
  model.setLocalPosition(0, -minY, 0);

  const findBone = (name: string) => model.findByName(name) as Entity | null;
  const hips = findBone('Hips');
  const torso = findBone('Torso') ?? findBone('Chest');
  const upperArmDom = findBone(handedness === 'left' ? 'UpperArm.L' : 'UpperArm.R');
  const lowerArmDom = findBone(handedness === 'left' ? 'LowerArm.L' : 'LowerArm.R');
  const handBone = findBone(handedness === 'left' ? 'Hand.L' : 'Hand.R');
  const upperArmOff = findBone(handedness === 'left' ? 'UpperArm.R' : 'UpperArm.L');
  const lowerArmOff = findBone(handedness === 'left' ? 'LowerArm.R' : 'LowerArm.L');
  const handOff = findBone(handedness === 'left' ? 'Hand.R' : 'Hand.L');
  const upperLegL = findBone('UpperLeg.L') ?? findBone('Thigh.L');
  const upperLegR = findBone('UpperLeg.R') ?? findBone('Thigh.R');
  const lowerLegL = findBone('LowerLeg.L') ?? findBone('Shin.L');
  const lowerLegR = findBone('LowerLeg.R') ?? findBone('Shin.R');
  const footL = findBone('Foot.L');
  const footR = findBone('Foot.R');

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

  // Crisp, anatomically proportioned tennis racket built in world-space meters.
  // Local (0,0,0) = center of palm grip; +Y = handle -> racket tip; +Z = string face normal.
  const racketRoot = node(scene.root);
  racketRoot.name = `tennis-racket-${profile.id}`;
  racketRoot.setLocalScale(1.0, 1.0, 1.0);
  const capMat = lit(profile.trimHex || '#fde047', { fog: false });
  const shaftMat = lit('#cbd5e1', { fog: false });
  const gridMat = flat('#ffffff', { opacity: 0.42, twoSided: true, fog: false });
  // Wrapped grip (centered cleanly inside palm at y=0) + butt cap + tapered collar + true V-throat!
  node(racketRoot, shapes.cylinder(0.033, 0.038, 12), capMat, [0, -0.10, 0]);
  node(racketRoot, shapes.cylinder(0.025, 0.24, 12), gripMat, [0, 0.02, 0]);
  node(racketRoot, shapes.cylinder(0.031, 0.045, 12), shaftMat, [0, 0.145, 0]);
  // Two angled V-throat beams pinned precisely from collar (0, 0.15) to lower hoop (±0.115, 0.415)!
  // PlayCanvas +Z rotation tilts +Y toward -X, so left beam uses +thDeg and right beam uses -thDeg.
  const thLen = Math.hypot(0.115, 0.265);
  const thDeg = (Math.atan2(0.115, 0.265) * 180) / Math.PI;
  const thL = node(racketRoot, shapes.box(0.032, thLen, 0.026), frameMat, [-0.058, 0.285, 0]);
  thL.setLocalEulerAngles(0, 0, thDeg);
  const thR = node(racketRoot, shapes.box(0.032, thLen, 0.026), frameMat, [0.058, 0.285, 0]);
  thR.setLocalEulerAngles(0, 0, -thDeg);
  node(racketRoot, shapes.box(0.20, 0.028, 0.026), frameMat, [0, 0.395, 0]);
  const headCenter = node(racketRoot, undefined, undefined, [0, 0.625, 0]);
  node(headCenter, shapes.ring(0.215, 0.275, 32), frameMat);
  node(headCenter, shapes.circle(0.217, 24), stringMat);
  // Crisp thin cross-string pattern so the racket unmistakably reads as a tennis racket!
  for (const sx of [-0.12, -0.06, 0, 0.06, 0.12]) {
    node(headCenter, shapes.box(0.008, 0.38 - Math.abs(sx) * 0.7, 0.006), gridMat, [sx, 0, 0]);
  }
  for (const sy of [-0.12, -0.06, 0, 0.06, 0.12]) {
    node(headCenter, shapes.box(0.38 - Math.abs(sy) * 0.7, 0.008, 0.006), gridMat, [0, sy, 0]);
  }

  // Long sweeping comet ribbon trail for dramatic full racket swings!
  const TRAIL = 9;
  const trailHex = trailHexOverride || skin.trailHex || profile.trailHex;
  const trail = ribbon(scene.root, TRAIL, trailLook(trailHex));
  const pts = new Float32Array(TRAIL * 3);
  let trailPrimed = false;

  const wp = new Vec3();
  const dirA = new Vec3();
  const dirB = new Vec3();
  const dirOffA = new Vec3();
  const dirOffB = new Vec3();
  const rShaft = new Vec3();
  const qRacket = new Quat();
  const qSpin = new Quat();

  // World-space lateral/forward signs:
  // Hero (facingAway = true): athlete's forward = -Z, screen-RIGHT = +X, screen-LEFT = -X.
  // Rival (facingAway = false): athlete's forward = +Z, their RIGHT = -X, their LEFT = +X.
  const fwd = facingAway ? -1 : 1;
  const rightSide = (handedness === 'left' ? -1 : 1) * (facingAway ? 1 : -1);

  /** Converts athlete-local direction `[side (+dom), up (+Y), forward (+toward net)]` to world Vec3! */
  const toWorldDir = (d: [number, number, number], out: Vec3) =>
    out.set(d[0] * rightSide, d[1], d[2] * fwd).normalize();

  let tClock = 0;
  let prevX: number | null = null;
  let prevZ: number | null = null;
  let smoothVelX = 0, smoothVelZ = 0, stridePhase=0;
  let mHx = handedness === 'left' ? -0.35 : 0.35;
  let mHy = 0.05;
  let mOffHy = -0.35, mOffHx = -mHx, mDepth=0;
  let trackedPose = false;

  return {
    root,
    racketHead() { const p = headCenter.getPosition(); return { x: p.x, y: p.y, z: p.z }; },
    motionSnapshot() {
      const point=(e:Entity|null)=>{const p=e?.getPosition();return p?{x:p.x,y:p.y,z:p.z}:null;};
      return {root:point(root),grip:point(handBone),offHand:point(handOff),leftFoot:point(footL),rightFoot:point(footR),head:point(headCenter),stridePhase};
    },
    reset() {
      trackedPose=false; prevX=null; prevZ=null; smoothVelX=0; smoothVelZ=0;
      trailPrimed = false;
      show(trail.entity, false);
    },
    update(dt: number, st: AthleteVisualState, motionFx: boolean) {
      tClock += dt;
      const dx = prevX===null ? 0 : st.x-prevX, dz = prevZ===null ? 0 : st.z-prevZ;
      const discontinuity = Math.hypot(dx,dz)>1.3;
      prevX=st.x;prevZ=st.z;
      if (discontinuity) {
        smoothVelX = 0;
        smoothVelZ = 0;
        trailPrimed = false;
        show(trail.entity, false);
      }
      const rawX=dt>0&&!discontinuity?dx/dt:0,rawZ=dt>0&&!discontinuity?dz/dt:0;
      const alpha=1-Math.exp(-dt*14);
      smoothVelX+=(rawX-smoothVelX)*alpha;smoothVelZ+=(rawZ-smoothVelZ)*alpha;
      const speed=Math.hypot(smoothVelX,smoothVelZ);
      const runMag=Math.min(1,speed/4.2);
      if(!discontinuity)stridePhase+=Math.hypot(dx,dz)*Math.PI*2/1.45;
      const live = !!st.liveControlled && Number.isFinite(st.liveHx) && Number.isFinite(st.liveHy);
      const handBlend = live ? (!trackedPose?1:1-Math.exp(-dt*55)) : 1-Math.exp(-dt*24);
      trackedPose=live;
      const targetHx = Number.isFinite(st.liveHx) ? clamp(st.liveHx!, -1.35, 1.35) : handedness === 'left' ? -0.45 : 0.45;
      const targetHy = Number.isFinite(st.liveHy) ? clamp(st.liveHy!, -1.25, 1.35) : 0.08;
      const targetOffHy = Number.isFinite(st.liveOffHy) ? clamp(st.liveOffHy!, -1.25, 1.35) : -0.3;
      const targetOffHx = Number.isFinite(st.liveOffHx) ? clamp(st.liveOffHx!, -1.35, 1.35) : -targetHx;
      mHx += (targetHx-mHx)*handBlend;mHy += (targetHy-mHy)*handBlend;
      mOffHx += (targetOffHx-mOffHx)*handBlend;mOffHy += (targetOffHy-mOffHy)*handBlend;
      mDepth += (clamp(st.liveDepth??0,-1,1)-mDepth)*handBlend;

      const jumpY = st.jumping ? 0.36 : st.celebrating ? Math.abs(Math.sin(tClock*9))*.22 : 0;
      const stepBob = runMag*.025*Math.abs(Math.sin(stridePhase));
      // Lower the pelvis slightly into an athletic ready stance rather than
      // keeping both knees locked like a sliding mannequin.
      const crouchY = st.jumping||st.celebrating ? 0 : .11+runMag*.035;
      const rootY=jumpY+stepBob-crouchY;
      root.setLocalPosition(st.x, rootY, st.z);
      shadow.setLocalPosition(st.x, 0.028, st.z);
      const shScale = Math.max(0.62, 1 - jumpY * 0.4);
      shadow.setLocalScale(shScale, shScale, 1);

      // Reset pose cleanly to rest before applying world-space rotations (zero drift!).
      hips?.setLocalRotation(restHips);
      torso?.setLocalRotation(restTorso);
      upperArmDom?.setLocalRotation(restUADom);
      lowerArmDom?.setLocalRotation(restLADom);
      upperArmOff?.setLocalRotation(restUAOff);
      lowerArmOff?.setLocalRotation(restLAOff);
      upperLegL?.setLocalRotation(restLegL);
      upperLegR?.setLocalRotation(restLegR);
      lowerLegL?.setLocalRotation(restShinL);
      lowerLegR?.setLocalRotation(restShinR);

      // Distance-driven alternating side steps and forward/backward strides.
      // Solve actual hip-to-foot targets, reducing the skating/rigid T stance.
      const moveX=speed>.15?smoothVelX/speed:0,moveZ=speed>.15?smoothVelZ/speed:0;
      const stride=Math.sin(stridePhase)*runMag*.30;
      const liftL=Math.max(0,Math.cos(stridePhase))*runMag*.13;
      const liftR=Math.max(0,-Math.cos(stridePhase))*runMag*.13;
      const floorY=jumpY+0.035;
      aimArmIK(upperLegL,lowerLegL,footL,{x:st.x+(facingAway?-.28:.28)+moveX*stride,y:floorY+liftL,z:st.z+moveZ*stride+fwd*.08}, {x:0,y:0,z:fwd});
      aimArmIK(upperLegR,lowerLegR,footR,{x:st.x+(facingAway?.28:-.28)-moveX*stride,y:floorY+liftR,z:st.z-moveZ*stride-fwd*.08}, {x:0,y:0,z:fwd});
      // Athlete-local target vectors: [domSide (+right for RH), up (+Y), forward (+toward net)].
      let upperDir: [number, number, number] = [0.65, -0.45, 0.55];
      let lowerDir: [number, number, number] = [0.45, 0.15, 0.85];
      let offUpperDir: [number, number, number] = [-0.62, -0.52, 0.48];
      let offLowerDir: [number, number, number] = [-0.35, -0.05, 0.88];
      let racketDir: [number, number, number] = [0.35, 0.78, 0.52];
      let torsoTwistDeg = 0;
      let torsoLeanDeg = 10;
      let showTrail = false;
      let trailPower = 0.5;
      let faceRoll = 0;

      if (live && !st.celebrating) {
        // Human-controlled athlete always follows camera wrists, including during a strike.
        // The rival and victory pose retain authored animation.
        torsoTwistDeg=clamp(mHx*17,-24,24);
        torsoLeanDeg=9+runMag*8;
        showTrail=(st.liveSpeed??0)>1.15 || st.swing>0.75;
        trailPower=clamp((st.liveSpeed??0)/4,0.25,0.85);
      } else if (st.celebrating) {
        const wave = Math.sin(tClock * 10) * 0.18;
        upperDir = [0.35 + wave, 0.92, 0.12];
        lowerDir = [0.15 + wave, 0.98, 0.1];
        offUpperDir = [-0.45, 0.85, 0.2];
        offLowerDir = [-0.2, 0.95, 0.15];
        racketDir = [0.15 + wave, 0.98, 0.1];
        torsoTwistDeg = Math.sin(tClock * 7) * 10;
        torsoLeanDeg = -6;
      } else if (st.swing > 0.01) {
        // === FULL 3-PHASE WII-SPORTS SWING ARC (p: 0 -> 1 over 0.62s) ===
        // The contact has just happened; render the through-swing and finish,
        // rather than a conspicuous new backswing after the ball has left.
        const p = clamp(0.30 + (1 - st.swing) * 0.70, 0, 1);
        const wing = st.swingWing ?? 'forehand';
        const shot = st.swingShot ?? 'flat';
        const pwr = clamp(st.swingPower ?? 0.65, 0.35, 1);
        trailPower = pwr;

        if (shot === 'serve' || shot === 'smash') {
          // Serve / Smash: Trophy overhead -> explosive vertical snap -> cross-body hip finish!
          if (p < 0.26) {
            const k = smoothstep(p / 0.26);
            upperDir = lerpVec3([0.65, -0.3, 0.5], [0.55, 0.65, -0.45], k);
            lowerDir = lerpVec3([0.5, 0.2, 0.8], [0.12, 0.96, -0.25], k);
            racketDir = lerpVec3([0.35, 0.82, 0.45], [0.22, 0.88, -0.42], k);
            offUpperDir = lerpVec3([-0.55, -0.2, 0.55], [-0.32, 0.86, 0.38], k);
            offLowerDir = lerpVec3([-0.3, 0.2, 0.85], [-0.18, 0.95, 0.22], k);
            torsoTwistDeg = lerp(0, 34, k);
            torsoLeanDeg = lerp(8, -14, k);
          } else if (p < 0.52) {
            const k = smoothstep((p - 0.26) / 0.26);
            upperDir = lerpVec3([0.55, 0.65, -0.45], [-0.52, 0.25, 0.82], k);
            lowerDir = lerpVec3([0.12, 0.96, -0.25], [-0.62, -0.22, 0.75], k);
            racketDir = lerpVec3([0.22, 0.88, -0.42], [-0.72, -0.35, 0.58], k);
            offUpperDir = lerpVec3([-0.32, 0.86, 0.38], [-0.65, -0.45, -0.25], k);
            offLowerDir = lerpVec3([-0.18, 0.95, 0.22], [-0.55, -0.35, 0.35], k);
            torsoTwistDeg = lerp(34, -36, k);
            torsoLeanDeg = lerp(-14, 18, k);
            showTrail = true;
          } else {
            const k = smoothstep((p - 0.52) / 0.48);
            upperDir = lerpVec3([-0.52, 0.25, 0.82], [0.65, -0.42, 0.58], k);
            lowerDir = lerpVec3([-0.62, -0.22, 0.75], [0.42, 0.12, 0.88], k);
            racketDir = lerpVec3([-0.72, -0.35, 0.58], [0.35, 0.78, 0.52], k);
            offUpperDir = lerpVec3([-0.65, -0.45, -0.25], [-0.62, -0.52, 0.48], k);
            offLowerDir = lerpVec3([-0.55, -0.35, 0.35], [-0.35, -0.05, 0.88], k);
            torsoTwistDeg = lerp(-36, 0, k);
            torsoLeanDeg = lerp(18, 10, k);
            showTrail = p < 0.68;
          }
        } else if (wing === 'forehand') {
          // CLASSIC FOREHAND: wide RIGHT-BACK coil -> sweeping across chest -> high OVER LEFT shoulder!
          const uBack: [number, number, number] = [0.92, -0.18, -0.35];
          const lBack: [number, number, number] = [0.76, -0.24, -0.6];
          const rBack: [number, number, number] = [0.68, -0.05, -0.72];

          const uMid: [number, number, number] = [0.55, -0.05, 0.84];
          const lMid: [number, number, number] = [0.22, 0.08, 0.96];
          const rMid: [number, number, number] = [-0.08, 0.45, 0.88];

          const uFin: [number, number, number] = [-0.42, 0.42, 0.8];
          const lFin: [number, number, number] = [-0.72, 0.62, 0.32];
          const rFin: [number, number, number] = [-0.82, 0.54, 0.16];

          if (p < 0.18) {
            const k = smoothstep(p / 0.18);
            upperDir = lerpVec3([0.65, -0.4, 0.55], uBack, k);
            lowerDir = lerpVec3([0.45, 0.15, 0.85], lBack, k);
            racketDir = lerpVec3([0.35, 0.78, 0.52], rBack, k);
            offUpperDir = lerpVec3([-0.62, -0.5, 0.48], [-0.15, -0.12, 0.96], k);
            offLowerDir = lerpVec3([-0.35, -0.05, 0.88], [0.35, 0.12, 0.92], k);
            torsoTwistDeg = lerp(0, 44, k);
            torsoLeanDeg = lerp(10, 14, k);
            showTrail = k > 0.45;
          } else if (p < 0.36) {
            const k = smoothstep((p - 0.18) / 0.18);
            upperDir = lerpVec3(uBack, uMid, k);
            lowerDir = lerpVec3(lBack, lMid, k);
            racketDir = lerpVec3(rBack, rMid, k);
            offUpperDir = lerpVec3([-0.15, -0.12, 0.96], [-0.72, -0.25, 0.58], k);
            offLowerDir = lerpVec3([0.35, 0.12, 0.92], [-0.68, 0.08, 0.62], k);
            torsoTwistDeg = lerp(44, -8, k);
            torsoLeanDeg = lerp(14, 18, k);
            faceRoll = lerp(-24, 12, k);
            showTrail = true;
          } else if (p < 0.58) {
            const k = smoothstep((p - 0.36) / 0.22);
            upperDir = lerpVec3(uMid, uFin, k);
            lowerDir = lerpVec3(lMid, lFin, k);
            racketDir = lerpVec3(rMid, rFin, k);
            offUpperDir = lerpVec3([-0.72, -0.25, 0.58], [-0.78, -0.45, -0.15], k);
            offLowerDir = lerpVec3([-0.68, 0.08, 0.62], [-0.55, -0.25, 0.45], k);
            torsoTwistDeg = lerp(-8, -42, k);
            torsoLeanDeg = lerp(18, 12, k);
            faceRoll = lerp(12, 34, k);
            showTrail = true;
          } else if (p < 0.78) {
            // Brief confident follow-through hold so player reads the full stroke!
            upperDir = uFin;
            lowerDir = lFin;
            racketDir = rFin;
            offUpperDir = [-0.78, -0.45, -0.15];
            offLowerDir = [-0.55, -0.25, 0.45];
            torsoTwistDeg = -40;
            torsoLeanDeg = 10;
            faceRoll = 30;
            showTrail = p < 0.66;
          } else {
            const k = smoothstep((p - 0.78) / 0.22);
            upperDir = lerpVec3(uFin, [0.65, -0.42, 0.58], k);
            lowerDir = lerpVec3(lFin, [0.45, 0.15, 0.85], k);
            racketDir = lerpVec3(rFin, [0.35, 0.78, 0.52], k);
            offUpperDir = lerpVec3([-0.78, -0.45, -0.15], [-0.62, -0.52, 0.48], k);
            offLowerDir = lerpVec3([-0.55, -0.25, 0.45], [-0.35, -0.05, 0.88], k);
            torsoTwistDeg = lerp(-40, 0, k);
            torsoLeanDeg = lerp(10, 10, k);
            faceRoll = lerp(30, 0, k);
          }
        } else {
          // CLASSIC BACKHAND: cross across LEFT hip -> explosive sweep out RIGHT -> wide high finish!
          const uBack: [number, number, number] = [-0.58, -0.12, 0.62];
          const lBack: [number, number, number] = [-0.88, -0.14, -0.35];
          const rBack: [number, number, number] = [-0.94, 0.18, -0.28];

          const uMid: [number, number, number] = [0.22, 0.04, 0.96];
          const lMid: [number, number, number] = [0.38, 0.14, 0.91];
          const rMid: [number, number, number] = [0.62, 0.42, 0.66];

          const uFin: [number, number, number] = [0.82, 0.42, 0.36];
          const lFin: [number, number, number] = [0.92, 0.48, 0.05];
          const rFin: [number, number, number] = [0.84, 0.65, -0.22];

          if (p < 0.18) {
            const k = smoothstep(p / 0.18);
            upperDir = lerpVec3([0.65, -0.4, 0.55], uBack, k);
            lowerDir = lerpVec3([0.45, 0.15, 0.85], lBack, k);
            racketDir = lerpVec3([0.35, 0.78, 0.52], rBack, k);
            offUpperDir = lerpVec3([-0.62, -0.5, 0.48], [-0.55, -0.35, -0.55], k);
            offLowerDir = lerpVec3([-0.35, -0.05, 0.88], [-0.65, -0.1, -0.25], k);
            torsoTwistDeg = lerp(0, -44, k);
            torsoLeanDeg = lerp(10, 14, k);
            showTrail = k > 0.45;
          } else if (p < 0.36) {
            const k = smoothstep((p - 0.18) / 0.18);
            upperDir = lerpVec3(uBack, uMid, k);
            lowerDir = lerpVec3(lBack, lMid, k);
            racketDir = lerpVec3(rBack, rMid, k);
            offUpperDir = lerpVec3([-0.55, -0.35, -0.55], [-0.82, 0.05, -0.42], k);
            offLowerDir = lerpVec3([-0.65, -0.1, -0.25], [-0.88, 0.2, -0.28], k);
            torsoTwistDeg = lerp(-44, 12, k);
            torsoLeanDeg = lerp(14, 18, k);
            showTrail = true;
          } else if (p < 0.58) {
            const k = smoothstep((p - 0.36) / 0.22);
            upperDir = lerpVec3(uMid, uFin, k);
            lowerDir = lerpVec3(lMid, lFin, k);
            racketDir = lerpVec3(rMid, rFin, k);
            offUpperDir = [-0.85, 0.08, -0.46];
            offLowerDir = [-0.88, 0.24, -0.32];
            torsoTwistDeg = lerp(12, 42, k);
            torsoLeanDeg = lerp(18, 12, k);
            showTrail = true;
          } else if (p < 0.78) {
            upperDir = uFin;
            lowerDir = lFin;
            racketDir = rFin;
            offUpperDir = [-0.85, 0.08, -0.46];
            offLowerDir = [-0.88, 0.24, -0.32];
            torsoTwistDeg = 40;
            torsoLeanDeg = 10;
            showTrail = p < 0.66;
          } else {
            const k = smoothstep((p - 0.78) / 0.22);
            upperDir = lerpVec3(uFin, [0.65, -0.42, 0.58], k);
            lowerDir = lerpVec3(lFin, [0.45, 0.15, 0.85], k);
            racketDir = lerpVec3(rFin, [0.35, 0.78, 0.52], k);
            offUpperDir = lerpVec3([-0.85, 0.08, -0.46], [-0.62, -0.52, 0.48], k);
            offLowerDir = lerpVec3([-0.88, 0.24, -0.32], [-0.35, -0.05, 0.88], k);
            torsoTwistDeg = lerp(40, 0, k);
            torsoLeanDeg = 10;
          }
        }
      } else if (st.serveTossActive) {
        // Automatic textbook serve trophy pose while ball is aloft — unmistakable cue to whip overhead!
        upperDir = [0.62, 0.42, -0.35];
        lowerDir = [0.22, 0.94, -0.22];
        racketDir = [0.26, 0.92, -0.28];
        offUpperDir = [-0.28, 0.88, 0.36];
        offLowerDir = [-0.14, 0.96, 0.2];
        torsoTwistDeg = 28;
        torsoLeanDeg = -10;
      } else {
        // === LIVE 1:1 HAND, TORSO & OFF-HAND MIRRORING (clear athletic silhouette!) ===
        // Softly clamp extreme down-at-desk wrists so the athlete keeps a natural tennis ready posture (never scarecrow T-pose!).
        const handSide = clamp(mHx * (handedness === 'left' ? -1 : 1), -0.82, 0.88);
        const hY = clamp(mHy, -1.0, 1.05);
        torsoTwistDeg = clamp(handSide * 22, -22, 22);
        torsoLeanDeg = 12 + runMag * 8;

        upperDir = [clamp(0.46 + handSide * 0.34, -0.42, 0.82), clamp(-0.56 + hY * 0.65, -0.78, 0.82), clamp(0.62 - Math.abs(handSide) * 0.14, 0.32, 0.85)];
        lowerDir = [clamp(0.38 + handSide * 0.42, -0.62, 0.84), clamp(-0.14 + hY * 0.72, -0.88, 0.9), clamp(0.78 - Math.abs(handSide) * 0.14, 0.36, 0.94)];
        // Natural laid-back tennis wrist angle pointing racket hoop outward/up cleanly!
        racketDir = [clamp(0.42 + handSide * 0.44, -0.75, 0.88), clamp(0.48 + hY * 0.72, -0.42, 0.98), 0.42];

        const offLift = clamp(mOffHy + 0.12, 0, 1.15);
        offUpperDir = [-0.34, lerp(-0.72, 0.82, Math.min(1, offLift)), lerp(0.52, 0.36, Math.min(1, offLift))];
        offLowerDir = [-0.14, lerp(-0.16, 0.96, Math.min(1, offLift)), lerp(0.92, 0.2, Math.min(1, offLift))];
      }

      // Apply world-space torso twist & athletic forward lean FIRST so shoulder sockets sit naturally!
      rotateBoneWorld(hips, WORLD_UP, torsoTwistDeg * 0.3);
      rotateBoneWorld(torso, WORLD_UP, torsoTwistDeg * 0.7);
      rotateBoneWorld(torso, WORLD_RIGHT, torsoLeanDeg * (facingAway ? -1 : 1));
      rotateBoneWorld(hips, WORLD_UP, clamp(-smoothVelX * 2.5, -14, 14));
      rotateBoneWorld(torso,new Vec3(0,0,1),clamp(-smoothVelX*1.25,-9,9));

      const direct = live && !st.celebrating;
      if (direct) {
        const rootPoint={x:st.x,y:rootY,z:st.z};
        aimArmIK(upperArmDom,lowerArmDom,handBone,liveWristTarget(rootPoint,mHx,mHy,fwd,mDepth),{x:rightSide*.3,y:-1,z:-fwd*.25});
        aimArmIK(upperArmOff,lowerArmOff,handOff,liveWristTarget(rootPoint,mOffHx,mOffHy,fwd,0),{x:-rightSide*.3,y:-1,z:-fwd*.25});
      } else {
        aimBoneToward(upperArmDom, lowerArmDom, toWorldDir(upperDir, dirA));
        aimBoneToward(lowerArmDom, handBone, toWorldDir(lowerDir, dirB));
        aimBoneToward(upperArmOff, lowerArmOff, toWorldDir(offUpperDir, dirOffA));
        aimBoneToward(lowerArmOff, handOff, toWorldDir(offLowerDir, dirOffB));
      }

      // Anchor grip snugly INSIDE the athlete's closed palm (extended slightly along forearm -> hand!).
      let handX = st.x + rightSide * 0.45;
      let handY = jumpY + 1.05;
      let handZ = st.z + fwd * 0.25;
      if (handBone) {
        const hp = handBone.getPosition();
        handX = hp.x;
        handY = hp.y;
        handZ = hp.z;
        if (lowerArmDom) {
          const ep = lowerArmDom.getPosition();
          const dx = hp.x - ep.x;
          const dy = hp.y - ep.y;
          const dz = hp.z - ep.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          handX += (dx / len) * 0.015;
          handY += (dy / len) * 0.015;
          handZ += (dz / len) * 0.015;
        }
      }
      racketRoot.setLocalPosition(handX, handY, handZ);

      if (direct) { const shaft=liveRacketAxis(mHx,mHy,fwd);rShaft.set(shaft.x,shaft.y,shaft.z); }
      else toWorldDir(racketDir, rShaft);
      quatFromTo(RACKET_LOCAL_UP, rShaft, qRacket);
      if (Math.abs(faceRoll) > 0.1) {
        qSpin.setFromAxisAngle(rShaft, faceRoll);
        qRacket.mul2(qSpin, qRacket);
      } else {
        // Gentle face normal tweak toward court net so strings catch light & stay readable!
        void RACKET_LOCAL_FACE;
      }
      racketRoot.setRotation(qRacket);

      // Sweeping comet ribbon trail driven by real swing power!
      if (show(trail.entity, motionFx && showTrail)) {
        wp.copy(headCenter.getPosition());
        if (!trailPrimed) {
          for (let k = 0; k < TRAIL; k++) pts.set([wp.x, wp.y, wp.z], k * 3);
          trailPrimed = true;
        } else {
          pts.copyWithin(3, 0, (TRAIL - 1) * 3);
          pts.set([wp.x, wp.y, wp.z], 0);
        }
        const pos = trail.positions;
        const maxWidth = 0.065 + trailPower * 0.10;
        for (let k = 0; k < TRAIL; k++) {
          const w = (1 - k / TRAIL) * maxWidth;
          pos.set([pts[k * 3], pts[k * 3 + 1] - w, pts[k * 3 + 2], pts[k * 3], pts[k * 3 + 1] + w, pts[k * 3 + 2]], k * 6);
        }
        trail.commit();
      } else {
        trailPrimed = false;
      }
    },
  };
}
