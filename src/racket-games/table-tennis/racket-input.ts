import type { Point, RacketFaceKind, RacketObservation, RacketProfile } from './racket-vision.ts';

export type RacketSource = 'face-front' | 'face-back' | 'hand' | 'lost';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const freshRacket = (o: RacketObservation | null, now: number): o is RacketObservation =>
  !!o &&
  Number.isFinite(o.x + o.y + o.capturedAt + o.receivedAt + o.confidence) &&
  o.confidence >= 0.46 &&
  o.capturedAt <= now + 30 &&
  o.receivedAt <= now + 30 &&
  now - o.capturedAt <= 280 &&
  now - o.receivedAt <= 280;

export type HybridInputOptions = {
  /** Unmirrored gripping wrist in camera coords [0..1]. */
  wrist?: Point | null;
  /** Current shoulder span in camera coords for scale-invariant grip offset. */
  shoulderSpan?: number;
  /** Timestamp of the hand pose sample when falling back to wrist continuity. */
  handTime?: number;
  /** True when the pose tracker has a fresh, valid torso + gripping wrist. */
  handValid?: boolean;
  /** Set false for strict visual-object-only tracking without wrist continuity. */
  allowHandFallback?: boolean;
};

export function racketInput() {
  let previousSeq = -1;
  let previousSource: RacketSource = 'lost';
  let previousTime = 0;
  let output = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, seen: false, t: 0 };

  const reset = () => {
    previousSeq = -1;
    previousSource = 'lost';
    previousTime = 0;
    output = { ...output, vx: 0, vy: 0, seen: false };
  };

  return {
    reset,
    read(
      observation: RacketObservation | null,
      profile: RacketProfile | null,
      ready: boolean,
      now: number,
      hybrid?: HybridInputOptions,
    ) {
      if (!profile || !ready) {
        reset();
        return { valid: false, fresh: false, source: 'lost' as RacketSource, face: null as RacketFaceKind | null, hand: output };
      }

      const faceFresh = freshRacket(observation, now);
      if (faceFresh) {
        const source: RacketSource = observation.face === 'back' ? 'face-back' : 'face-front';
        if (previousSource === source && observation.sequence <= previousSeq) {
          return {
            valid: true,
            fresh: false,
            source,
            face: observation.face,
            hand: { ...output, vx: 0, vy: 0 },
          };
        }
        const tx = clamp((profile.neutral.x - observation.x) / profile.reachX, -1.2, 1.2);
        const ty = clamp((profile.neutral.y - observation.y) / profile.reachY, -1.2, 1.2);
        const switchingFromHand = previousSource === 'hand' || (previousSource !== 'lost' && previousSource !== source);
        const x = switchingFromHand ? output.x + (tx - output.x) * 0.5 : tx;
        const y = switchingFromHand ? output.y + (ty - output.y) * 0.5 : ty;
        const dt = previousTime > 0 ? (observation.capturedAt - previousTime) / 1000 : 0;
        // First observation after full loss establishes position with zero swing velocity.
        const continuous = previousSource !== 'lost' && dt >= 0.015 && dt <= 0.22;
        const vx = continuous ? clamp((x - output.x) / dt, -12, 12) : 0;
        const vy = continuous ? clamp((y - output.y) / dt, -12, 12) : 0;
        previousSeq = observation.sequence;
        previousSource = source;
        previousTime = observation.capturedAt;
        output = { x, y, vx, vy, ax: 0, ay: 0, seen: true, t: observation.capturedAt };
        return { valid: true, fresh: true, source, face: observation.face, hand: output };
      }

      // Seamless hand+calibrated-offset continuity when tilted, edge-on, blurred, or dark/back-facing.
      const allowHand = hybrid?.allowHandFallback ?? false;
      const wrist = hybrid?.wrist;
      if (allowHand && hybrid?.handValid && wrist && Number.isFinite(wrist.x + wrist.y)) {
        const span = clamp(Number.isFinite(hybrid.shoulderSpan) ? hybrid.shoulderSpan! : profile.shoulderSpan, 0.08, 0.45);
        const bladeX = wrist.x + profile.offset.x * span;
        const bladeY = wrist.y + profile.offset.y * span;
        const tx = clamp((profile.neutral.x - bladeX) / profile.reachX, -1.2, 1.2);
        const ty = clamp((profile.neutral.y - bladeY) / profile.reachY, -1.2, 1.2);
        const sampleT = hybrid.handTime ?? now;
        const switching = previousSource === 'face-front' || previousSource === 'face-back';
        const x = switching ? output.x + (tx - output.x) * 0.5 : tx;
        const y = switching ? output.y + (ty - output.y) * 0.5 : ty;
        const dt = previousTime > 0 ? (sampleT - previousTime) / 1000 : 0;
        const continuous = previousSource !== 'lost' && dt >= 0.015 && dt <= 0.22;
        const vx = continuous ? clamp((x - output.x) / dt, -12, 12) : 0;
        const vy = continuous ? clamp((y - output.y) / dt, -12, 12) : 0;
        const fresh = previousSource !== 'hand' || sampleT > previousTime;
        previousSource = 'hand';
        previousTime = sampleT;
        output = { x, y, vx, vy, ax: 0, ay: 0, seen: true, t: sampleT };
        return { valid: true, fresh, source: 'hand' as RacketSource, face: null as RacketFaceKind | null, hand: output };
      }

      reset();
      return { valid: false, fresh: false, source: 'lost' as RacketSource, face: null as RacketFaceKind | null, hand: output };
    },
  };
}
