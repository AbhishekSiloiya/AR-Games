import type { RacketObservation, RacketProfile } from './racket-vision.ts';
export const freshRacket = (o: RacketObservation | null, now: number): o is RacketObservation =>
  !!o && Number.isFinite(o.x + o.y + o.capturedAt + o.receivedAt + o.confidence) && o.confidence >= .5 &&
  o.capturedAt <= now + 30 && o.receivedAt <= now + 30 && now - o.capturedAt <= 250 && now - o.receivedAt <= 250;

export function racketInput() {
  let previous: RacketObservation | null = null;
  let output = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, seen: false, t: 0 };
  const reset = () => { previous = null; output = { ...output, vx: 0, vy: 0, seen: false }; };
  return {
    reset,
    read(observation: RacketObservation | null, profile: RacketProfile | null, ready: boolean, now: number) {
      if (!profile || !ready || !freshRacket(observation, now)) { reset(); return { valid: false, fresh: false, hand: output }; }
      if (previous && observation.sequence <= previous.sequence) return { valid: true, fresh: false, hand: { ...output, vx: 0, vy: 0 } };
      const x = Math.max(-1.2, Math.min(1.2, (profile.neutral.x - observation.x) / profile.reachX));
      const y = Math.max(-1.2, Math.min(1.2, (profile.neutral.y - observation.y) / profile.reachY));
      const dt = previous ? (observation.capturedAt - previous.capturedAt) / 1000 : 0;
      // First observation after any gap establishes position with zero swing velocity.
      const continuous = previous && dt >= .015 && dt <= .2;
      const vx = continuous ? Math.max(-12, Math.min(12, (x - output.x) / dt)) : 0;
      const vy = continuous ? Math.max(-12, Math.min(12, (y - output.y) / dt)) : 0;
      previous = observation;
      output = { x, y, vx, vy, ax: 0, ay: 0, seen: true, t: observation.capturedAt };
      return { valid: true, fresh: true, hand: output };
    },
  };
}
