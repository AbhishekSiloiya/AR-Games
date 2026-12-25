import { flat, lit, node, ribbon, show, shapes, trailLook, type Scene } from '../../engine.ts';
import type { TennisAthleteProfile } from './tennis-cast.ts';
import type { RacketSkin } from './tennis-progression.ts';

export type AthleteVisualState = {
  x: number;
  z: number;
  swing: number; // 0..1 active swing pulse
  jumping?: boolean;
  running?: number; // lateral speed for leg stride
  celebrating?: boolean;
  facingAway?: boolean; // true for near-side hero looking toward far court
};

/**
 * Stylized Wii-Sports-style articulated 3D tennis athlete built directly in PlayCanvas.
 * Uses the exact same hand_r / hand_l attachment concept so future rigged GLBs can drop in cleanly.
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
  const frameMat = lit(skin.frameHex || profile.racketHex, { fog: false });
  const stringMat = flat(skin.stringHex, { opacity: 0.55, fog: false, twoSided: true });
  const gripMat = lit('#1e293b', { fog: false });

  // Ground contact shadow disc keeps players planted visibly on every court.
  const shadow = node(scene.root, shapes.circle(0.58, 20), flat('#0b1320', { opacity: 0.34, fog: false }));
  shadow.setLocalEulerAngles(-90, 0, 0);

  const bodyRig = node(root);

  // Legs (articulated hip pivots for snappy stride animation).
  const hipL = node(bodyRig, undefined, undefined, [-0.15, 0.78, 0]);
  node(hipL, shapes.capsule(0.085, 0.44), skinMat, [0, -0.26, 0]);
  node(hipL, shapes.box(0.19, 0.12, 0.32), shoeMat, [0, -0.62, 0.06]);
  node(hipL, shapes.box(0.195, 0.04, 0.16), trimMat, [0, -0.6, 0.06]);

  const hipR = node(bodyRig, undefined, undefined, [0.15, 0.78, 0]);
  node(hipR, shapes.capsule(0.085, 0.44), skinMat, [0, -0.26, 0]);
  node(hipR, shapes.box(0.19, 0.12, 0.32), shoeMat, [0, -0.62, 0.06]);
  node(hipR, shapes.box(0.195, 0.04, 0.16), trimMat, [0, -0.6, 0.06]);

  // Shorts or pleated tennis skirt.
  if (profile.bottomStyle === 'skirt') {
    node(bodyRig, shapes.cone(0.36, 0.36, 16), bottomMat, [0, 0.84, 0]);
    node(bodyRig, shapes.cylinder(0.27, 0.06, 16), trimMat, [0, 0.99, 0]);
  } else {
    node(bodyRig, shapes.box(0.5, 0.28, 0.34), bottomMat, [0, 0.84, 0]);
    node(bodyRig, shapes.box(0.52, 0.05, 0.35), trimMat, [0, 0.97, 0]);
  }

  // Torso athletic jersey + side trim (ensure capsule height > 2 * radius!).
  node(bodyRig, shapes.capsule(0.22, 0.62), shirtMat, [0, 1.24, 0]);
  node(bodyRig, shapes.box(0.45, 0.08, 0.34), trimMat, [0, 1.44, 0]);

  // Head + joyful arcade face + hair + optional visor.
  const head = node(bodyRig, shapes.sphere(0.27, 16), skinMat, [0, 1.76, 0]);
  // Simple readable eyes on front face (+Z in local space).
  const eyeMat = flat('#1e293b', { fog: false });
  node(head, shapes.sphere(0.032, 8), eyeMat, [-0.09, 0.03, 0.24]);
  node(head, shapes.sphere(0.032, 8), eyeMat, [0.09, 0.03, 0.24]);

  // Hair styles matching the 4 boy/girl concept athletes.
  node(head, shapes.sphere(0.285, 14), hairMat, [0, 0.08, -0.05]);
  if (profile.hairStyle === 'ponytail') {
    const tail = node(head, shapes.capsule(0.08, 0.34), hairMat, [0, -0.02, -0.3]);
    tail.setLocalEulerAngles(-38, 0, 0);
  } else if (profile.hairStyle === 'bob') {
    node(head, shapes.box(0.52, 0.28, 0.36), hairMat, [0, -0.05, -0.06]);
  } else if (profile.hairStyle === 'spiky') {
    const spike = node(head, shapes.cone(0.14, 0.22, 8), hairMat, [0, 0.31, 0.02]);
    spike.setLocalEulerAngles(20, 0, 0);
  }
  if (profile.visor) {
    node(head, shapes.cylinder(0.295, 0.06, 16), trimMat, [0, 0.14, 0.02]);
    node(head, shapes.box(0.32, 0.03, 0.22), trimMat, [0, 0.12, 0.25]);
  }

  // Arms + sweatbands.
  const domSign = handedness === 'left' ? -1 : 1;
  const shoulderOff = node(bodyRig, undefined, undefined, [-domSign * 0.31, 1.44, 0]);
  node(shoulderOff, shapes.capsule(0.065, 0.42), skinMat, [-domSign * 0.04, -0.22, 0]);
  node(shoulderOff, shapes.cylinder(0.072, 0.08, 10), trimMat, [-domSign * 0.04, -0.4, 0]);

  const shoulderDom = node(bodyRig, undefined, undefined, [domSign * 0.31, 1.44, 0]);
  node(shoulderDom, shapes.capsule(0.068, 0.44), skinMat, [domSign * 0.06, -0.2, 0.06]);
  node(shoulderDom, shapes.cylinder(0.075, 0.09, 10), trimMat, [domSign * 0.06, -0.36, 0.12]);

  // Virtual tennis racket attached to dominant hand socket (`hand_r` / `hand_l`).
  const racketSocket = node(shoulderDom, undefined, undefined, [domSign * 0.08, -0.44, 0.18]);
  node(racketSocket, shapes.cylinder(0.032, 0.3, 10), gripMat, [0, 0.06, 0.1]);
  const headCenter = node(racketSocket, undefined, undefined, [0, 0.06, 0.56]);
  const rim = node(headCenter, shapes.ring(0.24, 0.295, 22), frameMat);
  rim.setLocalEulerAngles(90, 0, 0);
  const strings = node(headCenter, shapes.circle(0.245, 20), stringMat);
  strings.setLocalEulerAngles(90, 0, 0);

  // Flowing racket swing ribbon arc (gold / cyan depending on court & character).
  const TRAIL = 10;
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

      const jumpY = st.jumping ? 0.42 : st.celebrating ? Math.abs(Math.sin(tClock * 9)) * 0.35 : 0;
      const idleBob = Math.sin(tClock * 4.2 + (facingAway ? 0 : 1.7)) * 0.035;
      root.setLocalPosition(st.x, jumpY, st.z);
      shadow.setLocalPosition(st.x, 0.025, st.z);
      const shScale = Math.max(0.65, 1 - jumpY * 0.45);
      shadow.setLocalScale(shScale, shScale, 1);

      bodyRig.setLocalPosition(0, idleBob, 0);
      bodyRig.setLocalEulerAngles(0, (moveVel * (facingAway ? -1 : 1)) * 2.5, 0);

      // Running leg swing.
      const stride = Math.sin(tClock * 14) * (speed * 34);
      hipL.setLocalEulerAngles(stride, 0, 0);
      hipR.setLocalEulerAngles(-stride, 0, 0);

      // Dynamic racket swing animation!
      if (st.celebrating) {
        shoulderDom.setLocalEulerAngles(-135 + Math.sin(tClock * 10) * 16, 0, domSign * 18);
        shoulderOff.setLocalEulerAngles(-120, 0, -domSign * 20);
      } else if (st.swing > 0.01) {
        const s = st.swing;
        shoulderDom.setLocalEulerAngles(-38 - s * 88, domSign * (1 - s) * -75, domSign * (24 + s * 30));
        shoulderOff.setLocalEulerAngles(-24, 0, -domSign * 22);
      } else {
        shoulderDom.setLocalEulerAngles(-26, 0, domSign * 16);
        shoulderOff.setLocalEulerAngles(-20, 0, -domSign * 14);
      }

      // Crisp curved racket swing arc trail during active swings.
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
          const w = (1 - k / TRAIL) * 0.24 * st.swing;
          pos.set([pts[k * 3], pts[k * 3 + 1] - w, pts[k * 3 + 2], pts[k * 3], pts[k * 3 + 1] + w, pts[k * 3 + 2]], k * 6);
        }
        trail.commit();
      } else {
        trailPrimed = false;
      }
    },
  };
}
