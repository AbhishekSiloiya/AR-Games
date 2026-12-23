import { dominantJoints, type Handedness } from './table-tennis-settings.ts';
export {
  forearmPoseMetrics,
  forearmSmoother,
  offHandTossSample,
  sportAnchor,
  dualHandMidpoint,
  type ForearmMetrics,
  type TossHandState,
} from '../../sport-input.ts';

export type TableTennisSample = {
  present: boolean;
  body: number[][];
  aspect: number;
  hand: { x: number; y: number; vx: number; vy: number; ax: number; ay: number; seen: boolean; t: number };
  sequence: number;
  capturedAt: number;
  receivedAt: number;
};

export type TableTennisMotionResult = {
  valid: boolean;
  fresh: boolean;
  present: boolean;
  speed: number;
  reason: string;
};

const jointOk = (q: number[] | undefined, margin = -0.06) =>
  !!q &&
  q.length >= 3 &&
  q.slice(0, 3).every(Number.isFinite) &&
  q[2] >= 0.35 &&
  q[0] >= margin &&
  q[0] <= 1 - margin &&
  q[1] >= margin &&
  q[1] <= 1 - margin;

/** Upper-body only: requires torso shoulders + chosen dominant paddle wrist. Non-dominant hand never blocks play. */
export function tableTennisSampleStatus(sample: TableTennisSample, hand: Handedness, now: number) {
  if (
    !sample.present ||
    !Number.isFinite(sample.capturedAt + sample.receivedAt + sample.aspect) ||
    sample.aspect <= 0 ||
    sample.capturedAt <= 0 ||
    sample.receivedAt <= 0 ||
    now - sample.capturedAt > 250 ||
    now - sample.receivedAt > 300 ||
    sample.capturedAt - now > 50
  ) {
    return 'Step into view';
  }
  if (!jointOk(sample.body[11], -0.04) || !jointOk(sample.body[12], -0.04)) {
    return 'Keep shoulders in view';
  }
  const { wrist } = dominantJoints(hand);
  const handFinite = Number.isFinite(sample.hand.x + sample.hand.y + sample.hand.vx + sample.hand.vy);
  if (!jointOk(sample.body[wrist], -0.08) || !sample.hand.seen || !handFinite) {
    return hand === 'left' ? 'Bring your left paddle hand into view' : 'Bring your right paddle hand into view';
  }
  return '';
}

/** Hands-free handedness selector: detects when exactly one wrist is clearly raised above its shoulder. */
export function detectHandRaise(body: number[][]): Handedness | null {
  if (!jointOk(body[11], -0.02) || !jointOk(body[12], -0.02)) return null;
  const sw = Math.max(0.05, Math.abs(body[11][0] - body[12][0]));
  const leftUp = jointOk(body[15], -0.04) && body[15][1] < body[11][1] - 0.12 * sw;
  const rightUp = jointOk(body[16], -0.04) && body[16][1] < body[12][1] - 0.12 * sw;
  if (leftUp === rightUp) return null;
  return leftUp ? 'left' : 'right';
}

export function tableTennisMotion() {
  let previous: TableTennisSample | null = null;
  let speed = 0;

  const reset = () => {
    previous = null;
    speed = 0;
  };

  return {
    reset,
    read(sample: TableTennisSample, hand: Handedness, now: number): TableTennisMotionResult {
      const reason = tableTennisSampleStatus(sample, hand, now);
      if (reason) {
        reset();
        return { valid: false, fresh: false, present: false, speed: 0, reason };
      }
      if (previous && sample.sequence === previous.sequence) {
        return { valid: true, fresh: false, present: true, speed, reason: '' };
      }
      const old = previous;
      const { wrist } = dominantJoints(hand);
      previous = {
        ...sample,
        body: sample.body.map((q) => [...q]),
        hand: { ...sample.hand },
      };
      if (!old || sample.capturedAt - old.capturedAt > 250 || sample.capturedAt <= old.capturedAt) {
        speed = 0;
        return { valid: true, fresh: true, present: true, speed: 0, reason: '' };
      }
      const dt = (sample.capturedAt - old.capturedAt) / 1000;
      const wNow = sample.body[wrist];
      const wOld = old.body[wrist];
      const dxCam = (wNow[0] - wOld[0]) * sample.aspect;
      const dyCam = wNow[1] - wOld[1];
      const rawCamSpeed = Math.hypot(dxCam, dyCam) / dt;
      // Combine normalized zone speed and body-relative camera travel for crisp, jitter-free stroke gating.
      const zoneSpeed = Math.hypot(sample.hand.vx, sample.hand.vy);
      speed = Math.max(zoneSpeed, rawCamSpeed * 2.2);
      return { valid: true, fresh: true, present: true, speed, reason: '' };
    },
  };
}
