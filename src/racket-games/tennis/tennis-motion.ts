import { dominantHandIndex, offHandIndex, type Handedness } from './tennis-settings.ts';

export type BodyCalibration = {
  /** Player's neutral hip X center in MIRRORED camera coords [0..1] (+X = screen-right). */
  hipX: number;
  /** Player's standing hip Y in camera coords [0..1] (+Y = down). */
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

export type SmoothedHandSample = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  seen: boolean;
};

export type TennisPoseInput = {
  present: boolean;
  /** Already-mirrored [0..1] landmarks from pose.ts: [x, y, vis, optional z]. */
  body: number[][];
  aspect: number;
  sequence: number;
  capturedAt: number;
  receivedAt: number;
  /** Optional One-Euro smoothed, palm-weighted dominant hand from pose.ts (+X right, +Y up). */
  hand?: SmoothedHandSample;
  /** Optional smoothed off-hand from pose.ts (+X right, +Y up). */
  offHand?: SmoothedHandSample;
  /** Optional smoothed body steer (-1..1, +X right) blending lean + side-step from pose.ts. */
  steer?: number;
  /** Optional smoothed torso lean (+X right) from pose.ts. */
  lean?: number;
};

export type TennisBodyReading = {
  valid: boolean;
  fresh: boolean;
  reason: string;
  /** Smoothed normalized court X [-1.15..1.15] (+X = screen-right, blends sidestep + lean!). */
  moveX: number;
  /** Live dominant hand position [-1.35..1.35] (+X = screen-right, +Y = UP). */
  hx: number;
  hy: number;
  /** Live off-hand height [-1.2..1.4] (+Y = UP) for serve trophy mirroring. */
  offHy: number;
  offHx: number;
  handDepth: number;
  /** Instantaneous smoothed swing velocity (+X = screen-right, +Y = UP, +Z = toward camera/net). */
  vx: number;
  vy: number;
  vz: number;
  /** Peak velocity captured over the recent ~95ms stroke window (prevents missed fast swings). */
  swingVx: number;
  swingVy: number;
  swingVz: number;
  /** 3D stroke speed (includes forward/backward depth whip + backhand fairness boost!). */
  speed: number;
  /** True when off-hand lifts above shoulder to toss the ball. */
  tossUp: boolean;
  /** True when racket hand swings cleanly upward from resting height to start a toss. */
  tossLift: boolean;
  /** True on athletic jump relative to player's own baseline height. */
  jumping: boolean;
  /** Directional aim bias [-1..1] (+1 aims screen-right, derived from swing direction + racket side). */
  aimBias: number;
  /** True when legs are missing and upper-body auto-footwork fallback is active. */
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

/**
 * Only trust hip/leg landmarks that are genuinely INSIDE the visible webcam frame
 * (MediaPipe guesses off-screen hips near y=0.95–1.05 with decent confidence, which caused floating!).
 */
const inFrameJoint = (q: number[] | undefined, maxY = 0.88, minVis = 0.5): q is number[] =>
  !!q &&
  q.length >= 3 &&
  q.slice(0, 3).every(Number.isFinite) &&
  q[2] >= minVis &&
  q[0] >= 0.02 &&
  q[0] <= 0.98 &&
  q[1] >= 0.02 &&
  q[1] <= maxY;

/** Auto-calibrates standing proportions so kids and adults get equally fair reach, stride, and swing speed. */
export function calibrateBodyProportions(body: number[][]): BodyCalibration | null {
  if (!jointOk(body[11], -0.03) || !jointOk(body[12], -0.03)) return null;
  const shoulderSpan = clamp(Math.abs(body[12][0] - body[11][0]), 0.06, 0.45);
  const shMidY = (body[11][1] + body[12][1]) * 0.5;
  const hasHips = inFrameJoint(body[23], 0.88, 0.5) && inFrameJoint(body[24], 0.88, 0.5);
  const hipX = hasHips ? (body[23][0] + body[24][0]) * 0.5 : (body[11][0] + body[12][0]) * 0.5;
  const hipY = hasHips ? (body[23][1] + body[24][1]) * 0.5 : shMidY + shoulderSpan * 1.45;
  const torsoHeight = clamp(Math.abs(hipY - shMidY), 0.08, 0.42);
  const legsVisible =
    hasHips && (inFrameJoint(body[25], 0.96, 0.5) || inFrameJoint(body[26], 0.96, 0.5)) && (inFrameJoint(body[27], 0.98, 0.45) || inFrameJoint(body[28], 0.98, 0.45));
  // Reference adult shoulder span ≈ 0.22; kids ≈ 0.11–0.16 get boosted cleanly.
  const scale = clamp(0.22 / shoulderSpan, 0.72, 1.85);
  return { hipX, hipY, shoulderSpan, torsoHeight, legsVisible, scale };
}

/**
 * Anti-swap lane assignment for 2-player local co-op doubles.
 * `pose.ts` stores `body` already mirrored (`x` increases left -> right on screen):
 * lower mirrored X = screen-left (Player 1 / slot 0), higher mirrored X = screen-right (Player 2 / slot 1).
 */
export function sortDoublesPlayers<T extends { body: number[][]; present: boolean }>(list: readonly T[]): [T | null, T | null] {
  const active = list
    .filter((p) => p.present && jointOk(p.body[11], -0.05) && jointOk(p.body[12], -0.05))
    .map((p) => ({ p, cx: (p.body[11][0] + p.body[12][0]) * 0.5 }))
    .sort((a, b) => a.cx - b.cx);
  if (!active.length) return [null, null];
  if (active.length === 1) {
    return active[0].cx <= 0.5 ? [active[0].p, null] : [null, active[0].p];
  }
  return [active[0].p, active[1].p];
}

export function detectHandRaise(body: number[][]): Handedness | null {
  if (!jointOk(body[11], -0.02) || !jointOk(body[12], -0.02)) return null;
  const sw = Math.max(0.05, Math.abs(body[12][0] - body[11][0]));
  const leftUp = jointOk(body[15], -0.04) && body[15][1] < body[11][1] - 0.12 * sw;
  const rightUp = jointOk(body[16], -0.04) && body[16][1] < body[12][1] - 0.12 * sw;
  if (leftUp === rightUp) return null;
  return leftUp ? 'left' : 'right';
}

type VelSample = { t: number; vx: number; vy: number; vz: number; speed: number };

export function tennisMotionTracker() {
  let prev: { seq: number; t: number; hx: number; hy: number; hz: number; armLen: number } | null = null;
  let smoothMoveX = 0;
  let smoothHx = 0;
  let smoothHy = 0;
  let dynamicHipX: number | null = null;
  let dynamicHipY: number | null = null;
  let dynamicSw: number | null = null;
  let hipOffsetX = 0;
  let velWindow: VelSample[] = [];
  let lastReading: TennisBodyReading = {
    valid: false,
    fresh: false,
    reason: 'Step into view',
    moveX: 0,
    hx: 0,
    hy: 0,
    offHy: -0.4,
    offHx: -0.4,
    handDepth: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    swingVx: 0,
    swingVy: 0,
    swingVz: 0,
    speed: 0,
    tossUp: false,
    tossLift: false,
    jumping: false,
    aimBias: 0,
    upperBodyOnly: false,
  };

  const reset = () => {
    prev = null;
    velWindow = [];
    lastReading = { ...lastReading, valid: false, fresh: false, vx: 0, vy: 0, vz: 0, swingVx: 0, swingVy: 0, swingVz: 0, speed: 0 };
  };

  return {
    reset,
    /** Gently updates neutral center X while standing idle so initial off-center calibration never traps the player. */
    driftCenter(body: number[][], strength = 0.04) {
      if (!jointOk(body[11], -0.04) || !jointOk(body[12], -0.04)) return;
      const hasHips = inFrameJoint(body[23], 0.88, 0.5) && inFrameJoint(body[24], 0.88, 0.5);
      const cx = (body[11][0] + body[12][0]) * 0.5;
      dynamicHipX = dynamicHipX === null ? cx : dynamicHipX + (cx - dynamicHipX) * strength;
      if (hasHips) {
        const cy = (body[23][1] + body[24][1]) * 0.5;
        dynamicHipY = dynamicHipY === null ? cy : dynamicHipY + (cy - dynamicHipY) * strength;
      }
    },
    read(sample: TennisPoseInput, hand: Handedness, cal: BodyCalibration | null, now: number): TennisBodyReading {
      if (
        !sample.present ||
        !Number.isFinite(sample.capturedAt + sample.receivedAt + sample.aspect) ||
        sample.aspect <= 0 ||
        now - sample.capturedAt > 150 ||
        now - sample.receivedAt > 180 ||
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

      // `pose.ts` mirrors MediaPipe: odd 15 = screen-left (user left), even 16 = screen-right (user right).
      const domIdx = hand === 'left' ? 15 : 16;
      const domShIdx = hand === 'left' ? 11 : 12;
      const domElIdx = hand === 'left' ? 13 : 14;
      const offIdx = hand === 'left' ? 16 : 15;
      const domW = b[domIdx];
      const useSmoothedHand = !!sample.hand?.seen && Number.isFinite(sample.hand.x + sample.hand.y + sample.hand.vx + sample.hand.vy);
      if (!useSmoothedHand && !jointOk(domW, -0.08)) {
        reset();
        return { ...lastReading, reason: hand === 'left' ? 'Show your left racket hand' : 'Show your right racket hand' };
      }

      if (prev && sample.sequence === prev.seq) {
        const active = now - sample.capturedAt <= 50;
        return { ...lastReading, fresh: false, speed: active ? lastReading.speed : 0,
          vx: 0, vy: 0, vz: 0, swingVx: active ? lastReading.swingVx : 0,
          swingVy: active ? lastReading.swingVy : 0, swingVz: active ? lastReading.swingVz : 0,
          tossLift: false };
      }
      // A gap, timestamp reversal, or stream change is a rebase, not a stroke.
      if (prev && (sample.capturedAt <= prev.t || sample.capturedAt - prev.t > 125 || sample.sequence < prev.seq)) reset();

      const liveCal = calibrateBodyProportions(b)!;
      const activeCal = cal ?? liveCal;
      const dt = prev && sample.capturedAt > prev.t && sample.capturedAt - prev.t <= 260
        ? (sample.capturedAt - prev.t) / 1000
        : 1 / 30;

      // Always adapt shoulder width live (lightly smoothed) so clicking Start up close & stepping back never breaks scale!
      dynamicSw = dynamicSw === null ? liveCal.shoulderSpan : dynamicSw + (liveCal.shoulderSpan - dynamicSw) * (1 - Math.exp(-dt * 4));
      const sw = Math.max(0.06, dynamicSw);
      const liveScale = clamp(0.22 / sw, 0.72, 1.85);

      const hasHips = inFrameJoint(b[23], 0.88, 0.5) && inFrameJoint(b[24], 0.88, 0.5);
      const shMidX = (b[11][0] + b[12][0]) * 0.5;
      const shMidY = (b[11][1] + b[12][1]) * 0.5;
      // Use shoulders as the continuous lateral reference. Hips may enter/exit frame
      // mid-swing; their geometry is useful for lean/jump, not an abrupt centre change.
      const hipX = hasHips ? (b[23][0] + b[24][0]) * 0.5 : shMidX+hipOffsetX;
      if (hasHips) hipOffsetX += (hipX-shMidX-hipOffsetX)*Math.min(1,dt*3);
      const hipY = hasHips ? (b[23][1] + b[24][1]) * 0.5 : shMidY + sw * 1.45;
      const torsoH = hasHips ? clamp(Math.abs(hipY - shMidY), 0.08, 0.42) : clamp(sw * 1.45, 0.08, 0.42);
      const kneesOk = hasHips && (inFrameJoint(b[25], 0.96, 0.5) || inFrameJoint(b[26], 0.96, 0.5));
      const upperBodyOnly = !hasHips || !kneesOk;

      if (dynamicHipX === null) dynamicHipX = shMidX;
      if (hasHips && kneesOk) {
        if (dynamicHipY === null) dynamicHipY = activeCal.legsVisible ? activeCal.hipY : hipY;
        // Slowly follow real camera-distance changes when standing calmly (prevents false permanent jump!).
        if (Math.abs(hipY - dynamicHipY) < torsoH * 0.25) {
          dynamicHipY += (hipY - dynamicHipY) * (1 - Math.exp(-dt * 1.2));
        }
      } else {
        dynamicHipY = null;
      }

      // Responsive living-room court movement:
      // In upper-body close-ups, move cleanly via shoulder center shift (never hallucinated off-screen hips!).
      const shiftX = (shMidX - dynamicHipX) / (sw * 0.92);
      const leanRaw = upperBodyOnly
        ? 0
        : Number.isFinite(sample.lean)
          ? sample.lean!
          : (shMidX - hipX) / sw;
      const leanTerm = clamp(leanRaw * 1.75, -1.15, 1.15);
      const steerTerm = Number.isFinite(sample.steer) ? clamp(sample.steer! * 0.55, -0.6, 0.6) : 0;
      const rawMoveX = upperBodyOnly
        ? clamp(shiftX * 1.15 + steerTerm * 0.35, -1.15, 1.15)
        : clamp(shiftX * 1.0 + leanTerm * 0.85 + steerTerm * 0.35, -1.15, 1.15);
      const targetMoveX = Math.abs(rawMoveX) < 0.045 ? 0 : rawMoveX;

      const moveAlpha = 1 - Math.exp(-dt * 11);
      smoothMoveX = prev ? smoothMoveX + (targetMoveX - smoothMoveX) * moveAlpha : targetMoveX;

      // Mirror-faithful 3D hand coordinates: +X = screen-right, +Y = UP, +Z = pushing forward toward screen/net!
      const rawHx = useSmoothedHand
        ? clamp(sample.hand!.x * 1.18, -1.35, 1.35)
        : clamp((domW[0] - shMidX) / (sw * 1.15), -1.35, 1.35);
      const rawHy = useSmoothedHand
        ? clamp(sample.hand!.y * 1.12, -1.25, 1.35)
        : clamp((shMidY + torsoH * 0.42 - domW[1]) / (torsoH * 1.05), -1.25, 1.35);
      // Optional MediaPipe depth z (more negative = closer to camera = forward swing punch!).
      const rawHz = domW && domW.length >= 4 && Number.isFinite(domW[3]) ? -domW[3] / sw : 0;
      const elbow = b[domElIdx];
      const sh = b[domShIdx];
      const armLen =
        jointOk(domW, -0.1) && jointOk(sh, -0.1)
          ? Math.hypot((domW[0] - sh[0]) * sample.aspect, domW[1] - sh[1]) / sw
          : jointOk(elbow, -0.1) && jointOk(sh, -0.1)
            ? Math.hypot((elbow[0] - sh[0]) * sample.aspect, elbow[1] - sh[1]) / sw
            : 1.0;

      const handAlpha = useSmoothedHand ? 1 : 1 - Math.exp(-dt * 32);
      smoothHx = prev ? smoothHx + (rawHx - smoothHx) * handAlpha : rawHx;
      smoothHy = prev ? smoothHy + (rawHy - smoothHy) * handAlpha : rawHy;

      let vx = 0;
      let vy = 0;
      let vz = 0;
      if (prev && sample.capturedAt > prev.t && sample.capturedAt - prev.t <= 260) {
        const fdVx = clamp((rawHx - prev.hx) / dt, -14, 14);
        const fdVy = clamp((rawHy - prev.hy) / dt, -14, 14);
        // Combine depth z punch with arm extension change (catches forward drives even without raw z).
        const zPunch = clamp((rawHz - prev.hz) / dt, -10, 10) * 0.45;
        const extPunch = clamp((armLen - prev.armLen) / dt, -8, 8) * 0.35;
        vz = clamp(zPunch + extPunch, -10, 10);

        if (useSmoothedHand) {
          vx = clamp(sample.hand!.vx * 1.2, -14, 14);
          vy = clamp(sample.hand!.vy * 1.2, -14, 14);
          if (Math.hypot(fdVx, fdVy) > Math.hypot(vx, vy) * 1.2) {
            vx = vx * 0.3 + fdVx * 0.7;
            vy = vy * 0.3 + fdVy * 0.7;
          }
        } else {
          vx = fdVx;
          vy = fdVy;
        }
      }
      prev = { seq: sample.sequence, t: sample.capturedAt, hx: rawHx, hy: rawHy, hz: rawHz, armLen };

      // Kid-to-adult fairness + backhand velocity fairness boost (outward sweeps read slightly slower on camera).
      const handSign = hand === 'left' ? -1 : 1;
      const isBackhandMotion = vx * handSign > 0.4 || (Math.abs(vx) < 0.4 && smoothHx * handSign < -0.15);
      const backhandBoost = isBackhandMotion ? 1.18 : 1.0;
      const scaleGain = clamp(Math.sqrt(liveScale), 0.85, 1.35) * backhandBoost;

      // Full 3D stroke speed combines lateral whip, vertical topspin/slice, AND forward push toward camera!
      const instSpeed = Math.hypot(vx, vy * 1.05, vz * 0.85) * scaleGain;

      // Rolling 95ms peak stroke window preserves fast swing peak & direction across 30fps webcams!
      velWindow.push({ t: sample.capturedAt, vx: vx * scaleGain, vy: vy * scaleGain, vz: vz * scaleGain, speed: instSpeed });
      velWindow = velWindow.filter((s) => sample.capturedAt - s.t <= 95);
      let peak = velWindow[0];
      for (const s of velWindow) {
        if (s.speed >= peak.speed) peak = s;
      }

      // Off-hand toss check works even in close-up laptop framing (chin/shoulder height triggers cleanly!).
      const offW = b[offIdx];
      const offSh = hand === 'left' ? b[12] : b[11];
      const offHy = sample.offHand?.seen
        ? clamp(sample.offHand.y, -1.2, 1.4)
        : jointOk(offW, -0.05) && jointOk(offSh, -0.04)
          ? clamp((offSh[1] - offW[1]) / torsoH + 0.1, -1.2, 1.4)
          : -0.4;
      const offHx = sample.offHand?.seen && Number.isFinite(sample.offHand.x) ? clamp(sample.offHand.x*1.18,-1.35,1.35) :
        jointOk(offW,-0.05) ? clamp((offW[0]-shMidX)/(sw*1.15),-1.35,1.35) : (hand==='left'?0.4:-0.4);
      const shoulderDepth = Number.isFinite(sh?.[3]) ? -sh[3]/sw : 0;
      const handDepth = clamp(rawHz-shoulderDepth,-1,1);
      const tossUp =
        (jointOk(offW, -0.05) && jointOk(offSh, -0.04) && offW[1] < offSh[1] + sw * 0.12) ||
        (!!sample.offHand?.seen && sample.offHand.y > 0.25);
      const tossLift = vy > 1.6 && rawHy > -0.35;

      // STRICT grounded jump gate: NEVER float when hips/knees are clipped or hallucinated off-screen!
      const jumping =
        hasHips &&
        kneesOk &&
        dynamicHipY !== null &&
        dynamicHipY - hipY > torsoH * 0.26;

      // Aim bias (+1 = screen-right, -1 = screen-left) driven by TRUE swing direction + racket placement.
      const velDir = peak.speed > 0.4 ? clamp(peak.vx / 3.8, -1, 1) : 0;
      const aimBias = clamp(velDir * 0.78 + smoothHx * 0.28, -1, 1);

      lastReading = {
        valid: true,
        fresh: true,
        reason: '',
        moveX: smoothMoveX,
        hx: smoothHx,
        hy: smoothHy,
        offHy,
        offHx,
        handDepth,
        vx,
        vy,
        vz,
        swingVx: peak.vx,
        swingVy: peak.vy,
        swingVz: peak.vz,
        speed: peak.speed,
        tossUp,
        tossLift,
        jumping,
        aimBias,
        upperBodyOnly,
      };
      return lastReading;
    },
  };
}

export { dominantHandIndex, offHandIndex };
