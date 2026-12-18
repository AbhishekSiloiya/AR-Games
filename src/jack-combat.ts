export type DroneKind = 'scout' | 'dart' | 'orb';

/** First circle crossed by a moving pulse, even when a low-FPS frame crosses it completely. */
export function pulseContact<T extends { x: number; y: number; r: number }>(
  targets: T[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const a = dx * dx + dy * dy;
  let first = Infinity;
  let result: T | undefined;
  for (const target of targets) {
    const fx = x0 - target.x;
    const fy = y0 - target.y;
    const c = fx * fx + fy * fy - target.r * target.r;
    let t = Infinity;
    if (c <= 0) t = 0;
    else if (a > 1e-9) {
      const b = 2 * (fx * dx + fy * dy);
      const disc = b * b - 4 * a * c;
      if (disc >= 0) t = (-b - Math.sqrt(disc)) / (2 * a);
    }
    if (t >= 0 && t <= 1 && t < first) {
      first = t;
      result = target;
    }
  }
  return result;
}

export const JACK_STAGE_TITLES: readonly string[] = [
  'NEON SWARM',
  'GALAGA WINGS',
  'UFO INVASION',
  'HYPER NEBULA',
  'OMEGA CABINET',
];

export function jackFormation(
  wave: number,
  n: number,
  team: boolean,
  x: number,
  half: number,
  stage = 1,
) {
  const boss = wave % 3 === 2;
  const cols = team ? 8 : n === 2 ? 4 : stage >= 4 ? 7 : 6;
  // Preserve 1-row 6-ship Wave 0 at Stage 1 so jack-combat unit test spacing contracts remain exact,
  // while scaling later waves & higher stages into true multi-row colorful Galaga formations!
  const rows =
    wave === 0 && stage === 1
      ? 1
      : boss
        ? 2
        : Math.min(3, (stage >= 2 ? 2 : 1) + Math.floor((wave + 1) / 2));

  const out: {
    x: number;
    y: number;
    kind: DroneKind;
    boss: boolean;
    bonus: boolean;
    entryX: number;
    entryY: number;
    delay: number;
  }[] = [];

  for (let row = 0; row < rows; row++) {
    // Classic Galaga hierarchy from bottom to top: Lime Scouts front, Magenta Darts mid, Crimson Orbs top
    const rowKind: DroneKind =
      rows === 1
        ? 'scout'
        : row === 0
          ? 'scout'
          : row === 1
            ? 'dart'
            : 'orb';

    for (let col = 0; col < cols; col++) {
      const side = col % 2 ? 1 : -1;
      const isPowerUfo = row === 0 && col === Math.floor(cols / 2);
      const kind: DroneKind =
        rows === 1
          ? isPowerUfo
            ? 'orb'
            : ((['scout', 'dart', 'orb'] as const)[(col + row + wave) % 3])
          : isPowerUfo
            ? 'orb'
            : rowKind;
      const rowOffset = rows > 1 && row % 2 === 1 ? 0.16 : 0;
      out.push({
        x: x + ((col + 0.5) / cols - 0.5) * half * 1.65 + rowOffset,
        y: (n === 2 && !team ? 2.15 : rows >= 3 ? 2.15 : 2.55) + row * (n === 2 && !team ? 0.54 : 0.68),
        kind,
        boss: false,
        bonus: isPowerUfo,
        entryX: Math.max(-8.2, Math.min(8.2, x + side * (half + 2))),
        entryY: 4.8 + row * 0.25,
        delay: col * 0.08 + row * 0.12,
      });
    }
  }

  if (boss) {
    out.push({
      x,
      y: 1.95,
      kind: 'scout',
      boss: true,
      bonus: false,
      entryX: x,
      entryY: 6,
      delay: 0.45,
    });
  }
  return out;
}

export const JACK_PULSE_SPEED = 17;

/**
 * Dynamic Galaga squadron weave offset applied around base formation positions.
 * Cycles between Sweep-Matrix, Figure-8 Counter-Weave, and V-Chevron Dip per wave phase!
 */
export function jackWaveOffset(
  t: number,
  wave: number,
  row: number,
  col: number,
  boss: boolean,
): { dx: number; dy: number; mode: string } {
  if (boss) {
    return {
      dx: Math.sin(t * 1.45) * 1.75,
      dy: Math.sin(t * 2.1) * 0.18,
      mode: 'MOTHERSHIP SIEGE',
    };
  }
  const phase = (Math.floor(Math.max(0, t) / 7) + wave) % 3;
  if (phase === 0) {
    // Interlocking Galaga sweep + vertical pulse
    return {
      dx: Math.sin(t * 1.35 + row * 1.1) * 0.95,
      dy: Math.cos(t * 2.0 + col * 0.45) * 0.18,
      mode: 'SWEEP MATRIX',
    };
  }
  if (phase === 1) {
    // Figure-8 opposing row helix weave
    const dir = row % 2 === 0 ? 1 : -1;
    return {
      dx: Math.sin(t * 1.85) * 1.15 * dir + Math.cos(t * 2.6 + col * 0.5) * 0.28,
      dy: Math.sin(t * 2.9 + col * 0.65) * 0.28,
      mode: 'HELIX WEAVE',
    };
  }
  // V-Chevron attack dip
  const wing = Math.abs(col - 2.5);
  return {
    dx: Math.sin(t * 1.6) * 0.85,
    dy: -0.22 + wing * 0.12 + Math.sin(t * 3.1 + row) * 0.14,
    mode: 'CHEVRON SWOOP',
  };
}

/** A telegraphed invader commits to its crew's pilot with a dramatic Galaga loop curve (ending strictly on target). */
export function jackDivePoint(
  from: { x: number; y: number },
  target: { x: number; y: number },
  age: number,
  swerve = 0,
) {
  const u = Math.max(0, Math.min(1, age));
  const ease = u * u * (3 - 2 * u);
  const loopOffset = u <= 0 || u >= 1 ? 0 : swerve * Math.sin(u * Math.PI);
  return {
    x: from.x + (target.x - from.x) * ease + loopOffset,
    y: from.y + (target.y - from.y) * ease,
  };
}

export function pilotContact(
  from: { x: number; y: number },
  to: { x: number; y: number },
  target: { x: number; y: number },
) {
  return !!pulseContact([{ ...target, r: 0.58 }], from.x, from.y, to.x, to.y);
}

export const JACK_DIVE_LINE = 1.25;

export const jackDescentSpeed = (wave: number, hard: number, boss: boolean) =>
  (0.19 + wave * 0.03) * hard * (boss ? 0.55 : 1);

/** The next real dive, including arrival time. No separate cosmetic clock can drift from the simulation. */
export function jackAttackIn(
  ships: {
    on: boolean;
    diving: boolean;
    age: number;
    delay: number;
    y: number;
    toY: number;
    boss: boolean;
  }[],
  wave: number,
  hard: number,
) {
  const live = ships.filter((v) => v.on);
  if (!live.length) return null;
  return Math.min(
    ...live.map((v) =>
      v.diving
        ? 0
        : Math.max(0, 1 + v.delay - v.age) +
          Math.max(0, (v.age < 1 + v.delay ? v.toY : v.y) - JACK_DIVE_LINE) /
            jackDescentSpeed(wave, hard, v.boss),
    ),
  );
}
