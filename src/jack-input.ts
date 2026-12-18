import type { ArmShot } from './arm-shot.ts';

/**
 * Seamless arcade blaster input (works both seated at a laptop & standing):
 * - Immediate shot when raising/flicking a hand above shoulder threshold (`armed` resets comfortably at `y < -0.14`).
 * - Target-sweep fire when gliding a raised hand horizontally across alien lanes (`|x - shotX| >= 0.32`).
 * - Sustained rapid burst when any weapon pickup (`rapid`) is active OR when holding a hand high (`y >= 0.28`).
 */
export function jackInput() {
  const state = () => ({ armed: false, engaged: false, fired: -Infinity, shotX: 0 });
  let hands = [state(), state()];
  let last = -Infinity;
  const reset = () => {
    hands = [state(), state()];
    last = -Infinity;
  };

  return {
    reset,
    progress: (h: number) => {
      const d = last - hands[h].fired;
      return Number.isFinite(d) ? Math.max(0, 1 - d / 0.14) : 0;
    },
    sample(rig: number[][], t: number, fresh: boolean, rapid = false) {
      if (!fresh) {
        reset();
        return [];
      }
      if (t - last > 0.18) reset();
      last = t;
      const shots: ArmShot[] = [];

      for (const h of [0, 1]) {
        const a = hands[h];
        const w = rig[15 + h];
        const s = rig[11 + h];
        if (!w || !s || w[2] < 0.4 || s[2] < 0.4 || !Number.isFinite(w[0] + w[1] + s[0] + s[1])) {
          hands[h] = state();
          continue;
        }
        const x = w[0] - s[0];
        const y = w[1] - s[1];

        // Desk-friendly dip threshold (-0.14 keeps wrists cleanly inside laptop webcam view)
        if (y < -0.14) {
          a.armed = true;
          a.engaged = false;
        }

        const raised = y >= -0.08;
        const armedRaise = raised && a.armed;
        const powerAutoFire = y >= -0.14 && rapid && a.engaged && t - a.fired >= 0.12;
        const highLockFire = y >= 0.28 && a.engaged && t - a.fired >= 0.22;
        const sweepFlick = raised && a.engaged && Math.abs(x - a.shotX) >= 0.32 && t - a.fired >= 0.16;

        if (!armedRaise && !powerAutoFire && !highLockFire && !sweepFlick) continue;

        a.armed = false;
        a.engaged = true;
        a.fired = t;
        a.shotX = x;
        const dy = Math.max(0.25, y);
        const len = Math.hypot(x, dy);
        shots.push({ hand: h, x: w[0], y: w[1], dx: x / len, dy: dy / len });
      }
      return shots;
    },
  };
}
