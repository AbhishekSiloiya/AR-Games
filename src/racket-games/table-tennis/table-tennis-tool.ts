import { Quat, type Entity } from 'playcanvas';
import { flat, lit, node, ribbon, shapes, show, tint, trailLook, type Scene } from '../../engine.ts';
import { toolRoll } from '../../gear-motion.ts';
import { players } from '../../pose.ts';
import type { ForearmMetrics } from '../../sport-input.ts';
import { TABLE, paddleFromHand, type PaddleState } from './table-tennis-rules.ts';
import { dominantHandIndex, type Handedness } from './table-tennis-settings.ts';

export type SportToolPreset = 'paddle' | 'tennis' | 'badminton' | 'putter';

export type SportToolSkin = {
  id: string;
  frontHex: string;
  backHex: string;
  edgeHex: string;
  trailHex: string;
};

const TRAIL = 12;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function buildToolGeometry(
  spinPivot: Entity,
  hand: Handedness,
  preset: SportToolPreset,
  skin: SportToolSkin,
) {
  const frontMat = lit(skin.frontHex, { fog: false });
  const backMat = lit(skin.backHex, { fog: false });
  const wood = lit('#e6bd88', { fog: false });
  const edgeMat = flat(skin.edgeHex, { fog: false });
  const handleMat = lit('#b87c4b', { fog: false });
  const gripMat = lit('#1e293b', { fog: false });
  const handleSign = hand === 'left' ? -1 : 1;

  if (preset === 'tennis') {
    const rim = node(spinPivot, shapes.ring(0.46, 0.56, 28), edgeMat, [0, 0.14, 0]);
    const net = node(spinPivot, shapes.cylinder(0.47, 0.018, 24), flat('#e2e8f0', { opacity: 0.45, fog: false }), [0, 0.14, 0]);
    net.setLocalEulerAngles(90, 0, 0);
    const shaft = node(spinPivot, shapes.box(0.09, 0.52, 0.08), handleMat, [handleSign * 0.03, -0.58, 0]);
    shaft.setLocalEulerAngles(0, 0, handleSign * 6);
    node(shaft, shapes.box(0.11, 0.22, 0.09), gripMat, [0, -0.1, 0]);
    return { edgeNode: rim };
  }

  if (preset === 'badminton') {
    const rim = node(spinPivot, shapes.ring(0.36, 0.42, 24), edgeMat, [0, 0.24, 0]);
    const mesh = node(spinPivot, shapes.cylinder(0.36, 0.012, 20), flat('#f8fafc', { opacity: 0.35, fog: false }), [0, 0.24, 0]);
    mesh.setLocalEulerAngles(90, 0, 0);
    const stem = node(spinPivot, shapes.cylinder(0.025, 0.58, 12), frontMat, [0, -0.45, 0]);
    node(stem, shapes.cylinder(0.055, 0.24, 14), gripMat, [0, -0.22, 0]);
    return { edgeNode: rim };
  }

  if (preset === 'putter') {
    const edge = node(spinPivot, shapes.box(0.56, 0.14, 0.16), frontMat, [0, -0.35, 0]);
    node(edge, shapes.box(0.06, 0.02, 0.17), edgeMat, [0, 0.075, 0]);
    const shaft = node(spinPivot, shapes.cylinder(0.03, 0.85, 12), flat('#cbd5e1', { fog: false }), [-handleSign * 0.18, 0.1, 0]);
    node(shaft, shapes.cylinder(0.055, 0.28, 12), gripMat, [0, 0.34, 0]);
    return { edgeNode: edge };
  }

  const blade = node(spinPivot, shapes.cylinder(0.42, 0.052, 28), wood);
  blade.setLocalEulerAngles(90, 0, 0);
  const edge = node(spinPivot, shapes.cylinder(TABLE.bladeRadius, 0.036, 28), edgeMat);
  edge.setLocalEulerAngles(90, 0, 0);
  const frontRubber = node(spinPivot, shapes.cylinder(0.398, 0.016, 28), frontMat, [0, 0, 0.029]);
  frontRubber.setLocalEulerAngles(90, 0, 0);
  const backRubber = node(spinPivot, shapes.cylinder(0.398, 0.016, 28), backMat, [0, 0, -0.029]);
  backRubber.setLocalEulerAngles(90, 0, 0);
  const handle = node(spinPivot, shapes.box(0.11, 0.44, 0.075), handleMat, [handleSign * 0.04, -0.49, 0]);
  handle.setLocalEulerAngles(0, 0, handleSign * 8);
  node(handle, shapes.box(0.12, 0.14, 0.082), gripMat, [0, -0.08, 0]);
  return { edgeNode: edge };
}

/**
 * Shared PlayCanvas 3D sport tool rig with quaternion-slerped wing flip, pitch/roll damping,
 * calibrated hand anchor support, and shot-tinted velocity ribbon trails.
 */
export function createTableTennisTool(
  scene: Scene,
  hand: Handedness,
  skin: SportToolSkin,
  preset: SportToolPreset = 'paddle',
) {
  const root = node(scene.root);
  root.name = `sport-tool-${preset}-${hand}`;
  const spinPivot = node(root);
  spinPivot.name = `sport-tool-spin-${preset}-${hand}`;
  const { edgeNode } = buildToolGeometry(spinPivot, hand, preset, skin);

  const guideDisc = node(scene.root, shapes.ring(0.24, 0.31, 32), flat('#7ef7df', { opacity: 0.62, fog: false }));
  guideDisc.setLocalEulerAngles(-90, 0, 0);
  guideDisc.name = `sport-tool-guide-${preset}`;

  const trail = ribbon(scene.root, TRAIL, trailLook('#7ef7df'));
  trail.entity.name = `sport-tool-trail-${preset}`;
  const pts = new Float32Array(TRAIL * 3);

  let state: PaddleState = {
    x: hand === 'left' ? -1.0 : 1.0,
    y: -0.52,
    z: TABLE.strikeZ,
    px: hand === 'left' ? -1.0 : 1.0,
    py: -0.52,
    pz: TABLE.strikeZ,
    vx: 0,
    vy: 0,
    speed: 0,
    on: false,
  };

  let roll = 0;
  let impact = 0;
  let wasOn = false;
  let holdTimer = 0;
  let lastHandT = -1;
  let heldMs = Infinity;
  let lastMeasuredSwing = { vx: 0, vy: 0, speed: 0 };
  let visVx = 0;
  let visVy = 0;
  let isBackhand = false;
  let backhandBlend = 0;
  let bladePitch = -12;
  let armTilt = 0;
  let lastEdgeHex = '';
  let lastGuideHex = '';
  let lastTrailHex = '';
  const qSpin = new Quat();
  const qTarget = new Quat();
  const qFrame = new Quat();
  const baseYaw = preset === 'putter' ? 0 : hand === 'left' ? 16 : -16;
  qSpin.setFromEulerAngles(0, baseYaw, 0);
  qFrame.setFromEulerAngles(-12, 0, hand === 'left' ? 10 : -10);

  return {
    root,
    get state() {
      return state;
    },
    hit() {
      impact = 1;
    },
    reset() {
      wasOn = false;
      holdTimer = 0;
      lastHandT = -1;
      heldMs = Infinity;
      lastMeasuredSwing = { vx: 0, vy: 0, speed: 0 };
      state.on = false;
      state.vx = 0;
      state.vy = 0;
      state.speed = 0;
      visVx = 0;
      visVy = 0;
      isBackhand = false;
      backhandBlend = 0;
      bladePitch = -12;
      armTilt = 0;
      qSpin.setFromEulerAngles(0, baseYaw, 0);
      qFrame.setFromEulerAngles(-12, 0, hand === 'left' ? 10 : -10);
    },
    update(
      dt: number,
      valid: boolean,
      motion: boolean,
      forearm: ForearmMetrics = { forearmAngle: 0, extension: 0 },
      powerReady = false,
      anchored?: { x: number; y: number },
      fresh = true,
      objectInput?: { x: number; y: number; vx: number; vy: number; ax: number; ay: number; seen: boolean; t: number },
      racketFace?: 'front' | 'back' | null,
    ) {
      const idx = dominantHandIndex(hand);
      const h = objectInput ?? players[0].hands[idx];
      const on = valid && players[0].present && h.seen;

      // Brief 220ms visual hold keeps the 3D paddle from blinking invisible during single-frame motion blur.
      if (!on) {
        if (wasOn && holdTimer < 0.22) {
          holdTimer += dt;
          state = { ...state, on: false, px: state.x, py: state.y, pz: state.z, vx: 0, vy: 0, speed: 0 };
          show(root, true);
          show(guideDisc, true);
          show(trail.entity, false);
          return state;
        }
        state = { ...state, on: false, vx: 0, vy: 0, speed: 0 };
        wasOn = false;
        holdTimer = 0;
        lastHandT = -1;
        heldMs = Infinity;
        lastMeasuredSwing = { vx: 0, vy: 0, speed: 0 };
        show(root, false);
        show(guideDisc, false);
        show(trail.entity, false);
        return state;
      }

      holdTimer = 0;
      show(root, true);
      show(guideDisc, true);

      // Real position and collider share a single trusted, measured pose.
      // Reused camera frames hold the paddle still; reacquisition cannot sweep
      // through the ball from a previous location.
      const hx = anchored ? anchored.x : h.x;
      const hy = anchored ? anchored.y : h.y;
      const sourceNew = fresh && h.t !== lastHandT;
      const rebase = !wasOn || !state.on || (sourceNew && (h.t - lastHandT > 150 || h.t < lastHandT));
      let next: PaddleState;
      if (rebase || sourceNew) {
        lastHandT = h.t;
        heldMs = 0;
        next = paddleFromHand({ x: hx, y: hy, vx: rebase ? 0 : h.vx, vy: rebase ? 0 : h.vy, extension: forearm.extension },
          hand, rebase ? { ...state, on: false } : state, dt);
        lastMeasuredSwing = { vx: next.vx, vy: next.vy, speed: next.speed };
      } else {
        // Up to 50ms of swing intent is retained at the measured centre so a
        // 30fps camera can contact a 60fps ball. No repeated sweep, prediction,
        // or stale velocity on a frozen camera.
        heldMs += dt * 1000;
        const strength = clamp(1 - Math.max(0, heldMs - 16) / 34, 0, 1);
        next = { ...state, px: state.x, py: state.y, pz: state.z,
          vx: lastMeasuredSwing.vx * strength, vy: lastMeasuredSwing.vy * strength, speed: lastMeasuredSwing.speed * strength };
      }
      state = next;

      // Damped visual velocities eliminate 30Hz/60Hz sawtooth jitter on blade pitch & roll.
      const aVel = wasOn ? 1 - Math.exp(-dt / 0.06) : 1;
      visVx += (next.vx - visVx) * aVel;
      visVy += (next.vy - visVy) * aVel;
      const visSpeed = Math.hypot(visVx, visVy);

      impact = Math.max(0, impact - dt * 6);
      roll = toolRoll(roll, visVx, visVy, dt);
      armTilt += (forearm.forearmAngle - armTilt) * (wasOn ? 1 - Math.exp(-dt / 0.09) : 1);

      // Hysteresis prevents 160° blade-flip chatter when the hand hovers near body centerline.
      const sign = hand === 'left' ? -1 : 1;
      const axisX = next.x * sign;
      if (preset !== 'putter') {
        if (racketFace === 'back') isBackhand = true;
        else if (racketFace === 'front') isBackhand = false;
        else if (!isBackhand && (axisX < -0.24 || (axisX < 0.15 && visVx * sign < -4.2))) isBackhand = true;
        else if (isBackhand && (axisX > 0.26 || (axisX > -0.2 && visVx * sign > 4.2))) isBackhand = false;
      }
      const targetBlend = preset === 'putter' ? 0 : isBackhand ? 1 : smoothstep(0.28, -0.55, axisX);
      backhandBlend += (targetBlend - backhandBlend) * (wasOn ? 1 - Math.exp(-dt / 0.085) : 1);

      const yawDeg = baseYaw * (1 - backhandBlend) + (hand === 'left' ? -144 : 144) * backhandBlend;
      qTarget.setFromEulerAngles(0, yawDeg, 0);
      qSpin.slerp(qSpin, qTarget, wasOn ? 1 - Math.exp(-dt / 0.07) : 1);
      spinPivot.setLocalRotation(qSpin);

      const deadVy = Math.abs(visVy) < 0.5 ? 0 : visVy - Math.sign(visVy) * 0.5;
      const targetPitch = clamp(-deadVy * 8.2 - Math.min(10, visSpeed * 0.8), -32, 34) - 10;
      bladePitch += (targetPitch - bladePitch) * (wasOn ? 1 - Math.exp(-dt / 0.065) : 1);

      const frameRoll = roll * 0.42 + armTilt * 0.72 + (hand === 'left' ? 10 : -10);
      qTarget.setFromEulerAngles(bladePitch - impact * 16, 0, frameRoll);
      qFrame.slerp(qFrame, qTarget, wasOn ? 1 - Math.exp(-dt / 0.06) : 1);

      root.setLocalPosition(next.x, next.y, next.z);
      root.setLocalRotation(qFrame);
      const swell = 1 + impact * 0.14;
      root.setLocalScale(swell, swell, swell);

      const edgeHex = powerReady ? '#ffd23f' : skin.edgeHex;
      if (edgeHex !== lastEdgeHex) {
        lastEdgeHex = edgeHex;
        tint(edgeNode, edgeHex);
      }
      guideDisc.setLocalPosition(clamp(next.x, -TABLE.halfW, TABLE.halfW), TABLE.topY + 0.013, TABLE.nearZ - 0.14);
      const guideHex = powerReady ? '#ffd23f' : skin.trailHex;
      if (guideHex !== lastGuideHex) {
        lastGuideHex = guideHex;
        tint(guideDisc, guideHex);
      }

      if (show(trail.entity, motion && visSpeed > 1.35)) {
        const trailHex = powerReady ? '#ffd23f' : visVy <= -1.35 ? '#7dd3fc' : visVy >= 1.35 ? '#fbbf24' : skin.trailHex;
        if (trailHex !== lastTrailHex) {
          lastTrailHex = trailHex;
          tint(trail.entity, trailHex);
        }
        if (!wasOn) {
          for (let k = 0; k < TRAIL; k++) pts.set([next.x, next.y, next.z], k * 3);
        } else {
          pts.copyWithin(3, 0, (TRAIL - 1) * 3);
          pts.set([next.x, next.y, next.z], 0);
        }
        const pos = trail.positions;
        for (let k = 0; k < TRAIL; k++) {
          const w = (1 - k / TRAIL) * Math.min(0.24, 0.05 + visSpeed * 0.014);
          const x = pts[k * 3];
          const y = pts[k * 3 + 1];
          const z = pts[k * 3 + 2];
          pos.set([x - w, y, z, x + w, y, z], k * 6);
        }
        trail.commit();
      } else {
        show(trail.entity, false);
      }
      wasOn = true;
      return state;
    },
  };
}
