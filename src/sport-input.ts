import { dominantJoints, type Handedness } from './table-tennis-settings.ts';

export type ForearmMetrics = {
  forearmAngle: number;
  extension: number;
};

export type TossHandState = {
  seen: boolean;
  worldX: number;
  worldY: number;
  worldZ: number;
  vy: number;
  tossing: boolean;
};

export type SportAnchorState = {
  x: number;
  y: number;
  samples: number;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const jointOk = (q: number[] | undefined, margin = -0.06) =>
  !!q &&
  q.length >= 3 &&
  q.slice(0, 3).every(Number.isFinite) &&
  q[2] >= 0.35 &&
  q[0] >= margin &&
  q[0] <= 1 - margin &&
  q[1] >= margin &&
  q[1] <= 1 - margin;

/**
 * Learns a player's natural resting wrist home position during pre-play countdown/setup so both 6-year-old
 * children and standing adults map comfortably into the center strike zone without losing table corner reach.
 */
export function sportAnchor() {
  let x = 0;
  let y = 0;
  let samples = 0;

  return {
    get state(): SportAnchorState {
      return { x, y, samples };
    },
    reset() {
      x = 0;
      y = 0;
      samples = 0;
    },
    observe(hand: { x: number; y: number; vx: number; vy: number; seen: boolean }, dt: number, calibrating: boolean) {
      if (!calibrating || !hand.seen || !Number.isFinite(hand.x + hand.y + hand.vx + hand.vy)) return;
      if (Math.hypot(hand.vx, hand.vy) > 1.35) return;
      const targetX = clamp(hand.x, -0.35, 0.35);
      const targetY = clamp(hand.y, -0.45, 0.45);
      if (samples === 0 || dt <= 0) {
        x = targetX;
        y = targetY;
      } else {
        const a = 1 - Math.exp(-dt / 0.25);
        x += (targetX - x) * a;
        y += (targetY - y) * a;
      }
      samples++;
    },
    apply(rawX: number, rawY: number): { x: number; y: number } {
      if (!Number.isFinite(rawX + rawY)) return { x: 0, y: 0 };
      return {
        x: clamp(rawX - x * 0.45, -1.35, 1.35),
        y: clamp(rawY - y * 0.85, -1.35, 1.35),
      };
    },
  };
}

/** Combined two-hand midpoint & separation for two-handed tools such as a golf putter grip. */
export function dualHandMidpoint(
  left: { x: number; y: number; vx: number; vy: number; seen: boolean },
  right: { x: number; y: number; vx: number; vy: number; seen: boolean },
) {
  if (left.seen && right.seen) {
    return {
      seen: true,
      x: (left.x + right.x) * 0.5,
      y: (left.y + right.y) * 0.5,
      vx: (left.vx + right.vx) * 0.5,
      vy: (left.vy + right.vy) * 0.5,
    };
  }
  const active = right.seen ? right : left;
  return { seen: active.seen, x: active.x, y: active.y, vx: active.vx, vy: active.vy };
}

/** Derives natural forearm tilt (deg) and forward arm extension [0..1] from shoulder/elbow/wrist joints. */
export function forearmPoseMetrics(body: number[][], hand: Handedness, aspect = 16 / 9): ForearmMetrics {
  const { shoulder, elbow, wrist } = dominantJoints(hand);
  const w = body[wrist];
  const e = body[elbow];
  const s = body[shoulder];
  const sOther = body[hand === 'left' ? 12 : 11];
  if (!jointOk(w, -0.1) || !jointOk(e, -0.1)) return { forearmAngle: 0, extension: 0 };

  const dx = (w[0] - e[0]) * aspect;
  const dy = w[1] - e[1];
  const rawDeg = (Math.atan2(dx, Math.max(0.06, -dy)) * 180) / Math.PI;
  const forearmAngle = clamp(rawDeg, -52, 52);

  let extension = 0;
  if (jointOk(s, -0.05) && jointOk(sOther, -0.05)) {
    const sw = Math.max(0.08, Math.hypot((s[0] - sOther[0]) * aspect, s[1] - sOther[1]));
    const reach = Math.hypot((w[0] - s[0]) * aspect, w[1] - s[1]) / sw;
    const upper = Math.hypot((e[0] - s[0]) * aspect, e[1] - s[1]) / sw;
    extension = clamp((reach - 0.6) * 0.8 + Math.max(0, 0.7 - upper) * 0.5, 0, 1);
  }
  return { forearmAngle, extension };
}

/** Temporally damps forearm angle & extension so 30Hz joint jitter never shakes tool orientation or z depth. */
export function forearmSmoother() {
  let angle = 0;
  let extension = 0;
  let primed = false;
  return {
    reset() {
      angle = 0;
      extension = 0;
      primed = false;
    },
    update(raw: ForearmMetrics, dt: number): ForearmMetrics {
      if (!primed || dt <= 0) {
        angle = raw.forearmAngle;
        extension = raw.extension;
        primed = true;
      } else {
        const aAng = 1 - Math.exp(-dt / 0.11);
        const aExt = 1 - Math.exp(-dt / 0.15);
        angle += (raw.forearmAngle - angle) * aAng;
        extension += (raw.extension - extension) * aExt;
      }
      return { forearmAngle: angle, extension };
    },
  };
}

/** Reads the player's non-dominant off-hand for pre-rally ball toss serves without blocking rallies when absent. */
export function offHandTossSample(
  offHand: { x: number; y: number; vx: number; vy: number; seen: boolean } | undefined,
  hand: Handedness,
  prevVy = 0,
): TossHandState {
  const defaultX = hand === 'right' ? -0.9 : 0.9;
  const ok = !!offHand && offHand.seen && Number.isFinite(offHand.x + offHand.y + offHand.vy);
  if (!ok) {
    return { seen: false, worldX: defaultX, worldY: -0.68, worldZ: -0.82, vy: 0, tossing: false };
  }
  const worldX = clamp(offHand.x * 2.95, -2.4, 2.4);
  const worldY = clamp(-0.55 + offHand.y * 1.45, -1.35, 1.35);
  const smoothVy = prevVy * 0.35 + offHand.vy * 0.65;
  const tossing = smoothVy >= 1.35 || offHand.y >= 0.5;
  return { seen: true, worldX, worldY, worldZ: -0.82, vy: smoothVy, tossing };
}
