import { dominantHandIndex, offHandIndex, type Handedness } from './tennis-settings.ts';

export type BodyCalibration = {
  /** Player's neutral hip X center in camera coords [0..1]. */
  hipX: number;
  /** Player's standing hip Y in camera coords [0..1]. */
  hipY: number;
  /** Player's shoulder span in camera coords (scale factor: kid vs adult). */
  shoulderSpan: number;
  /** Torso height (shoulder mid to hip mid). */
  torsoHeight: number;
  /** True when knees & ankles were visible during calibration. */
  legsVisible: boolean;
  /** Derived kid-to-adult stride/reach normalization scale. */
  scale: number;
};

export type TennisPoseInput = {
  present: boolean;
  body: number[][];
  aspect: number;
  sequence: number;
  capturedAt: number;
  receivedAt: number;
};

export type TennisBodyReading = {
  valid: boolean;
  fresh: boolean;
  reason: string;
  /** Normalized court X [-1..1] driven by hip center (or upper-body fallback). */
  moveX: number;
  /** Normalized dominant hand position [-1.2..1.2]. */
  hx: number;
  hy: number;
  /** Normalized swing velocity scaled to kid/adult arm length. */
  vx: number;
  vy: number;
  speed: number;
  /** True when off-hand lifts above shoulder to toss the ball. */
  tossUp: boolean;
  /** True on athletic jump relative to player's own baseline height. */
  jumping: boolean;
  /** Shoulder-twist angle bias [-1..1]. */
  aimBias: number;
  /** True when legs are missing and auto-footwork fallback is active. */
  upperBodyOnly: boolean;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const jointOk = (q: number[] | undefined, margin = -0.06): q is number[] =>
  !!q &&
  q.length >= 3 &&
  q.slice(0, 3).every(Number.isFinite) &&
  q[2] >= 0.35 &&
  q[0] >= margin &&
  q[0] <= 1 - margin &&
  q[1] >= margin &&
  q[1] <= 1 - margin;

/** Auto-calibrates standing proportions so kids and adults get equally fair reach, stride, and swing speed. */
export function calibrateBodyProportions(body: number[][]): BodyCalibration | null {
  if (!jointOk(body[11], -0.03) || !jointOk(body[12], -0.03)) return null;
  const shoulderSpan = clamp(Math.abs(body[11][0] - body[12][0]), 0.06, 0.45);
  const shMidY = (body[11][1] + body[12][1]) * 0.5;
  const hasHips = jointOk(body[23], -0.06) && jointOk(body[24], -0.06);
  const hipX = hasHips ? (body[23][0] + body[24][0]) * 0.5 : (body[11][0] + body[12][0]) * 0.5;
  const hipY = hasHips ? (body[23][1] + body[24][1]) * 0.5 : shMidY + shoulderSpan * 1.45;
  const torsoHeight = clamp(Math.abs(hipY - shMidY), 0.08, 0.42);
  const legsVisible =
    hasHips && (jointOk(body[25], -0.04) || jointOk(body[26], -0.04)) && (jointOk(body[27], -0.04) || jointOk(body[28], -0.04));
  // Reference adult shoulder span ≈ 0.22; kids ≈ 0.11–0.16 get boosted cleanly.
  const scale = clamp(0.22 / shoulderSpan, 0.72, 1.85);
  return { hipX, hipY, shoulderSpan, torsoHeight, legsVisible, scale };
}

/** Anti-swap lane assignment for 2-player local co-op doubles (left player -> slot 0, right -> slot 1). */
export function sortDoublesPlayers<T extends { body: number[][]; present: boolean }>(list: readonly T[]): [T | null, T | null] {
  const active = list
    .filter((p) => p.present && jointOk(p.body[11], -0.05) && jointOk(p.body[12], -0.05))
    .map((p) => ({ p, cx: (p.body[11][0] + p.body[12][0]) * 0.5 }))
    // Unmirrored camera X: higher X is screen-left (player 1), lower X is screen-right (player 2).
    .sort((a, b) => b.cx - a.cx);
  if (!active.length) return [null, null];
  if (active.length === 1) {
    return active[0].cx >= 0.5 ? [active[0].p, null] : [null, active[0].p];
  }
  return [active[0].p, active[1].p];
}

export function detectHandRaise(body: number[][]): Handedness | null {
  if (!jointOk(body[11], -0.02) || !jointOk(body[12], -0.02)) return null;
  const sw = Math.max(0.05, Math.abs(body[11][0] - body[12][0]));
  const leftUp = jointOk(body[15], -0.04) && body[15][1] < body[11][1] - 0.12 * sw;
  const rightUp = jointOk(body[16], -0.04) && body[16][1] < body[12][1] - 0.12 * sw;
  if (leftUp === rightUp) return null;
  return leftUp ? 'left' : 'right';
}

export function tennisMotionTracker() {
  let prev: { seq: number; t: number; hx: number; hy: number } | null = null;
  let lastReading: TennisBodyReading = {
    valid: false,
    fresh: false,
    reason: 'Step into view',
    moveX: 0,
    hx: 0,
    hy: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    tossUp: false,
    jumping: false,
    aimBias: 0,
    upperBodyOnly: false,
  };

  const reset = () => {
    prev = null;
    lastReading = { ...lastReading, valid: false, fresh: false, vx: 0, vy: 0, speed: 0 };
  };

  return {
    reset,
    read(sample: TennisPoseInput, hand: Handedness, cal: BodyCalibration | null, now: number): TennisBodyReading {
      if (
        !sample.present ||
        !Number.isFinite(sample.capturedAt + sample.receivedAt + sample.aspect) ||
        sample.aspect <= 0 ||
        now - sample.capturedAt > 260 ||
        now - sample.receivedAt > 300 ||
        sample.capturedAt - now > 50
      ) {
        reset();
        return { ...lastReading, reason: 'Step into view' };
      }

      const b = sample.body;
      if (!jointOk(b[11], -0.04) || !jointOk(b[12], -0.04)) {
        reset();
        return { ...lastReading, reason: 'Keep both shoulders in view' };
      }

      const domIdx = hand === 'left' ? 15 : 16;
      const offIdx = hand === 'left' ? 16 : 15;
      const domW = b[domIdx];
      if (!jointOk(domW, -0.08)) {
        reset();
        return { ...lastReading, reason: hand === 'left' ? 'Show your left racket hand' : 'Show your right racket hand' };
      }

      if (prev && sample.sequence === prev.seq) {
        return { ...lastReading, fresh: false };
      }

      const activeCal = cal ?? calibrateBodyProportions(b)!;
      const sw = Math.max(0.06, activeCal.shoulderSpan);
      const hasHips = jointOk(b[23], -0.06) && jointOk(b[24], -0.06);
      const hipX = hasHips ? (b[23][0] + b[24][0]) * 0.5 : (b[11][0] + b[12][0]) * 0.5;
      const hipY = hasHips ? (b[23][1] + b[24][1]) * 0.5 : (b[11][1] + b[12][1]) * 0.5 + activeCal.torsoHeight;
      const kneesOk = jointOk(b[25], -0.05) || jointOk(b[26], -0.05);
      const upperBodyOnly = !hasHips || !kneesOk;

      // Mirror camera X once into screen coords.
      const moveX = clamp(((activeCal.hipX - hipX) / (sw * 1.45)) * 1.1, -1.15, 1.15);

      const shMidX = (b[11][0] + b[12][0]) * 0.5;
      const shMidY = (b[11][1] + b[12][1]) * 0.5;
      const hx = clamp((shMidX - domW[0]) / (sw * 1.4), -1.25, 1.25);
      const hy = clamp((shMidY + activeCal.torsoHeight * 0.45 - domW[1]) / (activeCal.torsoHeight * 1.05), -1.25, 1.25);

      let vx = 0;
      let vy = 0;
      if (prev && sample.capturedAt > prev.t && sample.capturedAt - prev.t <= 260) {
        const dt = (sample.capturedAt - prev.t) / 1000;
        vx = clamp((hx - prev.hx) / dt, -14, 14);
        vy = clamp((hy - prev.hy) / dt, -14, 14);
      }
      prev = { seq: sample.sequence, t: sample.capturedAt, hx, hy };

      // Kid-to-adult fairness: normalize speed gently using calibrated arm scale.
      const speed = Math.hypot(vx, vy) * clamp(Math.sqrt(activeCal.scale), 0.85, 1.35);

      // Off-hand toss check relative to the player's own shoulder height.
      const offW = b[offIdx];
      const offSh = hand === 'left' ? b[12] : b[11];
      const tossUp = jointOk(offW, -0.05) && jointOk(offSh, -0.04) && offW[1] < offSh[1] - sw * 0.25;

      // Jump detection relative to player's own standing hip baseline.
      const jumping = hasHips && activeCal.hipY - hipY > activeCal.torsoHeight * 0.22;

      // Shoulder angle/depth bias steers cross-court vs down-the-line.
      const shDiffX = b[11][0] - b[12][0];
      const aimBias = clamp(((b[11][1] - b[12][1]) / Math.max(0.06, Math.abs(shDiffX))) * 1.8 + vx * 0.08, -1, 1);

      lastReading = {
        valid: true,
        fresh: true,
        reason: '',
        moveX,
        hx,
        hy,
        vx,
        vy,
        speed,
        tossUp,
        jumping,
        aimBias,
        upperBodyOnly,
      };
      return lastReading;
    },
  };
}

export { dominantHandIndex, offHandIndex };
