import { flat, lit, node, ribbon, show, shapes, trailLook, type Scene } from '../../engine.ts';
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

/**
 * Stylized articulated Wii-Sports / Switch-Sports tennis athlete built directly in PlayCanvas.
 * Uses a clean hand_r / hand_l socket so future custom rigged GLBs can drop in cleanly via profile.glbUrl.
 */
export function createTennisAthlete(
  scene: Scene,
  profile: TennisAthleteProfile,
  skin: RacketSkin,
  handedness: 'right' | 'left',
  facingAway: boolean,
  trailHexOverride?: string,
) {
  const root = node(scene.root);
  root.name = `tennis-athlete-${profile.id}`;
  root.setLocalEulerAngles(0, facingAway ? 180 : 0, 0);

  const skinMat = lit(profile.skinHex, { fog: false });
  const hairMat = lit(profile.hairHex, { fog: false });
  const shirtMat = lit(profile.shirtHex, { fog: false });
  const trimMat = lit(profile.trimHex, { fog: false });
  const bottomMat = lit(profile.bottomHex, { fog: false });
  const shoeMat = lit(profile.shoeHex, { fog: false });
  const soleMat = lit('#334155', { fog: false });
  const sockMat = lit('#f8fafc', { fog: false });
  const frameMat = lit(skin.frameHex || profile.racketHex, { fog: false });
  const stringMat = flat(skin.stringHex, { opacity: 0.42, fog: false, twoSided: true });
  const gripMat = lit('#1e293b', { fog: false });

  // Soft dual-layer contact shadow grounds the athlete naturally on sunlit grass, clay, hard & night courts.
  const shadow = node(scene.root, shapes.circle(0.66, 24), flat('#07101d', { opacity: 0.24, fog: false }));
  shadow.setLocalEulerAngles(-90, 0, 0);
  const shadowCore = node(shadow, shapes.circle(0.42, 20), flat('#07101d', { opacity: 0.24, fog: false }), [0, 0, 0.002]);
  void shadowCore;

  const bodyRig = node(root);

  // Articulated legs with socks + sculpted sneakers + trim stripe.
  const makeLeg = (x: number) => {
    const hip = node(bodyRig, undefined, undefined, [x, 0.8, 0]);
    node(hip, shapes.capsule(0.088, 0.48), skinMat, [0, -0.24, 0]);
    node(hip, shapes.cylinder(0.082, 0.16, 12), sockMat, [0, -0.5, 0]);
    const shoe = node(hip, shapes.capsule(0.095, 0.28), shoeMat, [0, -0.62, 0.07]);
    shoe.setLocalEulerAngles(90, 0, 0);
    node(hip, shapes.box(0.18, 0.035, 0.3), soleMat, [0, -0.68, 0.06]);
    node(hip, shapes.box(0.19, 0.038, 0.14), trimMat, [0, -0.62, 0.04]);
    return hip;
  };
  const hipL = makeLeg(-0.155);
  const hipR = makeLeg(0.155);

  // Shorts or pleated skirt with waistband trim.
  if (profile.bottomStyle === 'skirt') {
    node(bodyRig, shapes.cone(0.39, 0.4, 22), bottomMat, [0, 0.83, 0]);
    node(bodyRig, shapes.cylinder(0.24, 0.065, 22), trimMat, [0, 1.0, 0]);
  } else {
    node(bodyRig, shapes.cylinder(0.26, 0.28, 18), bottomMat, [0, 0.86, 0]);
    node(bodyRig, shapes.cylinder(0.27, 0.06, 18), trimMat, [0, 0.99, 0]);
  }

  // Smooth rounded athletic torso jersey + collar trim.
  node(bodyRig, shapes.capsule(0.245, 0.62), shirtMat, [0, 1.25, 0]);
  node(bodyRig, shapes.cylinder(0.248, 0.07, 18), trimMat, [0, 1.49, 0]);
  // Neck.
  node(bodyRig, shapes.cylinder(0.09, 0.14, 12), skinMat, [0, 1.56, 0]);

  // Expressive head + sculpted hair + bright eyes + visor.
  const head = node(bodyRig, shapes.sphere(0.285, 20), skinMat, [0, 1.81, 0]);
  const scleraMat = flat('#ffffff', { fog: false });
  const eyeMat = flat('#1e293b', { fog: false });
  const smileMat = flat('#c24155', { fog: false });
  for (const ex of [-0.095, 0.095]) {
    node(head, shapes.sphere(0.048, 10), scleraMat, [ex, 0.03, 0.245]);
    node(head, shapes.sphere(0.028, 8), eyeMat, [ex, 0.03, 0.275]);
    const brow = node(head, shapes.box(0.085, 0.018, 0.02), hairMat, [ex, 0.1, 0.265]);
    brow.setLocalEulerAngles(0, 0, ex < 0 ? 6 : -6);
  }
  const smile = node(head, shapes.box(0.11, 0.022, 0.02), smileMat, [0, -0.075, 0.26]);
  void smile;

  // Rounded layered hair cap matching each boy/girl silhouette.
  node(head, shapes.sphere(0.3, 18), hairMat, [0, 0.075, -0.055]);
  if (profile.hairStyle === 'ponytail') {
    const tail = node(head, shapes.capsule(0.085, 0.36), hairMat, [0, -0.01, -0.32]);
    tail.setLocalEulerAngles(-36, 0, 0);
  } else if (profile.hairStyle === 'bob') {
    node(head, shapes.capsule(0.24, 0.56), hairMat, [0, -0.04, -0.09]);
  } else if (profile.hairStyle === 'spiky') {
    for (const [sx, rz] of [[-0.08, 18], [0.0, 0], [0.08, -18]]) {
      const spike = node(head, shapes.cone(0.1, 0.24, 8), hairMat, [sx, 0.32, 0.02]);
      spike.setLocalEulerAngles(24, 0, rz);
    }
  } else {
    node(head, shapes.sphere(0.22, 12), hairMat, [0, 0.18, 0.1]);
  }
  if (profile.visor) {
    node(head, shapes.cylinder(0.312, 0.065, 22), trimMat, [0, 0.135, 0.02]);
    const brim = node(head, shapes.cylinder(0.26, 0.025, 18), trimMat, [0, 0.115, 0.22]);
    brim.setLocalScale(1.05, 1, 0.72);
  }

  // Arms + sweatbands + hand_r / hand_l virtual racket socket.
  const domSign = handedness === 'left' ? -1 : 1;
  const shoulderOff = node(bodyRig, undefined, undefined, [-domSign * 0.32, 1.46, 0]);
  node(shoulderOff, shapes.capsule(0.068, 0.44), skinMat, [-domSign * 0.05, -0.22, 0]);
  node(shoulderOff, shapes.cylinder(0.074, 0.085, 12), trimMat, [-domSign * 0.05, -0.4, 0]);

  const shoulderDom = node(bodyRig, undefined, undefined, [domSign * 0.32, 1.46, 0]);
  node(shoulderDom, shapes.capsule(0.07, 0.46), skinMat, [domSign * 0.06, -0.2, 0.06]);
  node(shoulderDom, shapes.cylinder(0.076, 0.09, 12), trimMat, [domSign * 0.06, -0.36, 0.12]);

  const racketSocket = node(shoulderDom, undefined, undefined, [domSign * 0.09, -0.44, 0.18]);
  node(racketSocket, shapes.cylinder(0.03, 0.34, 12), gripMat, [0, 0.06, 0.11]);
  // Throat V-frame connecting grip to head.
  const thL = node(racketSocket, shapes.box(0.024, 0.024, 0.24), frameMat, [-0.07, 0.06, 0.3]);
  thL.setLocalEulerAngles(0, 22, 0);
  const thR = node(racketSocket, shapes.box(0.024, 0.024, 0.24), frameMat, [0.07, 0.06, 0.3]);
  thR.setLocalEulerAngles(0, -22, 0);
  const headCenter = node(racketSocket, undefined, undefined, [0, 0.06, 0.62]);
  const rim = node(headCenter, shapes.ring(0.245, 0.305, 28), frameMat);
  rim.setLocalEulerAngles(90, 0, 0);
  const strings = node(headCenter, shapes.circle(0.25, 24), stringMat);
  strings.setLocalEulerAngles(90, 0, 0);

  // Flowing racket swing ribbon arc (gold / cyan depending on court & character).
  const TRAIL = 12;
  const trailHex = trailHexOverride || skin.trailHex || profile.trailHex;
  const trail = ribbon(scene.root, TRAIL, trailLook(trailHex));
  const pts = new Float32Array(TRAIL * 3);
  let trailPrimed = false;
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

      const jumpY = st.jumping ? 0.44 : st.celebrating ? Math.abs(Math.sin(tClock * 9)) * 0.38 : 0;
      const idleBob = Math.sin(tClock * 4.2 + (facingAway ? 0 : 1.7)) * 0.035;
      root.setLocalPosition(st.x, jumpY, st.z);
      shadow.setLocalPosition(st.x, 0.028, st.z);
      const shScale = Math.max(0.65, 1 - jumpY * 0.42);
      shadow.setLocalScale(shScale, shScale, 1);

      bodyRig.setLocalPosition(0, idleBob, 0);
      bodyRig.setLocalEulerAngles(0, (moveVel * (facingAway ? -1 : 1)) * 2.5, 0);

      const stride = Math.sin(tClock * 14) * (speed * 34);
      hipL.setLocalEulerAngles(stride, 0, 0);
      hipR.setLocalEulerAngles(-stride, 0, 0);

      if (st.celebrating) {
        shoulderDom.setLocalEulerAngles(-135 + Math.sin(tClock * 10) * 16, 0, domSign * 18);
        shoulderOff.setLocalEulerAngles(-120, 0, -domSign * 20);
      } else if (st.swing > 0.01) {
        const s = st.swing;
        shoulderDom.setLocalEulerAngles(-38 - s * 88, domSign * (1 - s) * -75, domSign * (24 + s * 30));
        shoulderOff.setLocalEulerAngles(-24, 0, -domSign * 22);
      } else {
        shoulderDom.setLocalEulerAngles(-24, 0, domSign * 15);
        shoulderOff.setLocalEulerAngles(-18, 0, -domSign * 13);
      }

      if (show(trail.entity, motionFx && st.swing > 0.08)) {
        const wp = headCenter.getPosition();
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
