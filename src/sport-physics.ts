// Shared 3D ballistics, aerodynamic drag, Magnus spin, net collision, and 2D golf roll physics.

export type SportId = 'tabletennis' | 'tennis' | 'badminton' | 'golf';

export type SportPhysicsProfile = {
  id: SportId;
  gravity: number;
  drag: number;
  magnusLift: number;
  magnusCurve: number;
  restitution: number;
  spinTransfer: number;
  rollFriction: number;
  ballRadius: number;
};

export const SPORT_PHYSICS: Record<SportId, SportPhysicsProfile> = {
  tabletennis: {
    id: 'tabletennis',
    gravity: 9.81,
    drag: 0.42,
    magnusLift: 1.55,
    magnusCurve: 0.9,
    restitution: 0.85,
    spinTransfer: 0.16,
    rollFriction: 0.5,
    ballRadius: 0.14,
  },
  tennis: {
    id: 'tennis',
    gravity: 9.81,
    drag: 0.28,
    magnusLift: 0.95,
    magnusCurve: 0.65,
    restitution: 0.76,
    spinTransfer: 0.12,
    rollFriction: 1.4,
    ballRadius: 0.16,
  },
  badminton: {
    id: 'badminton',
    gravity: 9.81,
    drag: 2.35,
    magnusLift: 0.12,
    magnusCurve: 0.18,
    restitution: 0.18,
    spinTransfer: 0,
    rollFriction: 2.5,
    ballRadius: 0.14,
  },
  golf: {
    id: 'golf',
    gravity: 9.81,
    drag: 0.08,
    magnusLift: 0.35,
    magnusCurve: 0.45,
    restitution: 0.42,
    spinTransfer: 0.08,
    rollFriction: 1.65,
    ballRadius: 0.11,
  },
};

export type BallisticState = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** >0 = topspin (dipping), <0 = backspin/slice (floating). */
  spinY: number;
  /** Sidespin lateral acceleration sign (+ curves +x). */
  spinX: number;
  bouncesNear: number;
  bouncesFar: number;
  netHit: boolean;
};

export type CourtBounds = {
  surfaceY: number;
  halfW: number;
  nearZ: number;
  farZ: number;
  netZ: number;
  netTopY: number;
  checkNet?: boolean;
  /** Tennis uses a bidirectional net and records landings even outside the court. */
  fullCourtGround?: boolean;
  /** Minimum upward rebound vy on near-court serve bounce so serves clear the net naturally. */
  serveReboundMinVy?: number;
};

export type BallisticStepResult = {
  bouncedNear: boolean;
  bouncedFar: boolean;
  hitNet: boolean;
  passedFarLine: boolean;
  /** True when the ball crossed farZ airborne (before any far-side bounce). */
  passedFarBeforeBounce?: boolean;
  outOfBounds: boolean;
  landing?: { x: number; z: number };
};

export function stepBallistics(
  b: BallisticState,
  dt: number,
  profile: SportPhysicsProfile,
  court: CourtBounds,
): BallisticStepResult {
  const result: BallisticStepResult = {
    bouncedNear: false,
    bouncedFar: false,
    hitNet: false,
    passedFarLine: false,
    passedFarBeforeBounce: false,
    outOfBounds: false,
  };
  if (dt <= 0) return result;

  const subSteps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const subDt = dt / subSteps;
  const floorY = court.surfaceY + profile.ballRadius;

  for (let i = 0; i < subSteps; i++) {
    const prevX = b.x;
    const prevY = b.y;
    const prevZ = b.z;

    const damp = Math.exp(-profile.drag * subDt);
    b.vx *= damp;
    b.vy *= damp;
    b.vz *= damp;

    const horizSpeedScale = Math.min(1.8, Math.hypot(b.vx, b.vz) / 8);
    b.vy -= (profile.gravity + b.spinY * profile.magnusLift * horizSpeedScale) * subDt;
    b.vx += b.spinX * profile.magnusCurve * Math.min(1.8, Math.abs(b.vz) / 8) * subDt;

    b.x += b.vx * subDt;
    b.y += b.vy * subDt;
    b.z += b.vz * subDt;

    if (court.checkNet && !b.netHit && ((prevZ > court.netZ && b.z <= court.netZ) || (court.fullCourtGround && prevZ < court.netZ && b.z >= court.netZ))) {
      const frac = court.fullCourtGround ? (court.netZ - prevZ) / (b.z - prevZ) : (prevZ - court.netZ) / Math.max(1e-5, prevZ - b.z);
      const crossX = prevX + (b.x - prevX) * frac;
      const crossY = prevY + (b.y - prevY) * frac;
      if (Math.abs(crossX) <= court.halfW + 0.22 && crossY < court.netTopY + profile.ballRadius * 0.85) {
        b.netHit = true;
        result.hitNet = true;
        b.x = crossX;
        b.y = crossY;
        const originSide = prevZ > court.netZ ? 1 : -1;
        b.z = court.netZ + originSide * profile.ballRadius;
        b.vz = originSide * Math.abs(b.vz) * 0.22;
        b.vx *= 0.35;
        b.vy = Math.min(b.vy * 0.25, 0.4);
      }
    }

    const onTable =
      Math.abs(b.x) <= court.halfW + 0.16 &&
      b.z >= court.farZ - 0.18 &&
      b.z <= court.nearZ + 0.18;

    if ((onTable || court.fullCourtGround) && b.y <= floorY && b.vy < 0) {
      const f = Math.max(0, Math.min(1, (prevY - floorY) / Math.max(1e-6, prevY - b.y)));
      const bounceZ = prevZ + (b.z - prevZ) * f;
      if (court.fullCourtGround && !result.landing) {
        result.landing = { x: prevX + (b.x - prevX) * f, z: bounceZ };
      }
      if (!court.fullCourtGround && !b.netHit && b.bouncesFar === 0 && !result.passedFarBeforeBounce && bounceZ <= court.farZ) {
        result.passedFarBeforeBounce = true;
      }
      b.y = floorY;
      b.vy = -b.vy * profile.restitution;
      if (b.z > court.netZ && court.serveReboundMinVy && b.bouncesNear === 0) {
        b.vy = court.serveReboundMinVy;
      }
      // Topspin grips forward (vz < 0 -> more negative).
      b.vz += (court.fullCourtGround ? Math.sign(b.vz) : -1) * b.spinY * profile.spinTransfer;
      b.spinY *= 0.65;

      if (b.z > court.netZ) {
        b.bouncesNear++;
        result.bouncedNear = true;
      } else {
        b.bouncesFar++;
        result.bouncedFar = true;
      }
    }

    if (b.z <= court.farZ && !b.netHit) {
      if (!court.fullCourtGround && b.bouncesFar === 0) {
        result.passedFarBeforeBounce = true;
      }
      result.passedFarLine = true;
    }
    if (b.y < court.surfaceY - 1.5 || Math.abs(b.x) > court.halfW + 1.8) {
      result.outOfBounds = true;
    }
  }

  return result;
}

export type LaunchSolveOptions = {
  from: { x: number; y: number; z: number };
  targetX: number;
  targetZ: number;
  farZ: number;
  duration: number;
  spinY: number;
  spinX: number;
  nearBounce: boolean;
  nearBounceZ?: number;
  profile: SportPhysicsProfile;
  court: CourtBounds;
  forgiveNet: boolean;
  paddleVy: number;
};

/**
 * Solves initial velocity so a ball launched with drag + Magnus spin hits the desired
 * court bounce point and reaches `farZ` near `duration`, while allowing authentic net faults
 * when chopped downward below net height.
 */
export function solveCourtLaunch(opts: LaunchSolveOptions): BallisticState {
  const { from, targetX, targetZ, farZ, duration, spinY, spinX, nearBounce, profile, court } = opts;
  const d = profile.drag;
  const t = Math.max(0.28, duration);
  const expFactor = (d * t) / Math.max(1e-4, 1 - Math.exp(-d * t));
  const vx = ((targetX - from.x) / t) * expFactor - spinX * profile.magnusCurve * t * 0.22;
  const vz = ((farZ - from.z) / t) * expFactor;

  const netFaultChop =
    !opts.forgiveNet &&
    !nearBounce &&
    spinY >= 0 &&
    from.y < court.netTopY - 0.12 &&
    opts.paddleVy < -0.75;

  const tBounce = nearBounce
    ? Math.max(0.08, t * ((opts.nearBounceZ ?? (from.z + court.netZ) * 0.5) - from.z) / (farZ - from.z))
    : Math.max(0.14, t * ((targetZ - from.z) / (farZ - from.z)));

  let vy = netFaultChop ? Math.min(-0.6, opts.paddleVy * 0.35) : 3.2;

  if (!netFaultChop) {
    const floorY = court.surfaceY + profile.ballRadius;
    for (let iter = 0; iter < 5; iter++) {
      const probe: BallisticState = {
        x: from.x,
        y: from.y,
        z: from.z,
        vx,
        vy,
        vz,
        spinY,
        spinX,
        bouncesNear: 0,
        bouncesFar: 0,
        netHit: false,
      };
      stepBallistics(probe, tBounce, profile, { ...court, checkNet: false, surfaceY: court.surfaceY - 10 });
      vy += (floorY - probe.y) / Math.max(0.12, tBounce * 0.85);
    }

    // Guarantee net clearance if shot isn't a low downward chop fault.
    if (!nearBounce) {
      const tNet = t * ((court.netZ - from.z) / (farZ - from.z));
      if (tNet > 0.04) {
        const netProbe: BallisticState = {
          x: from.x,
          y: from.y,
          z: from.z,
          vx,
          vy,
          vz,
          spinY,
          spinX,
          bouncesNear: 0,
          bouncesFar: 0,
          netHit: false,
        };
        stepBallistics(netProbe, tNet, profile, { ...court, checkNet: false, surfaceY: court.surfaceY - 10 });
        const minNetClearY = court.netTopY + profile.ballRadius + 0.12;
        if (netProbe.y < minNetClearY) {
          vy += (minNetClearY - netProbe.y) / Math.max(0.08, tNet * 0.85);
        }
      }
    }
  }

  return {
    x: from.x,
    y: from.y,
    z: from.z,
    vx,
    vy,
    vz,
    spinY,
    spinX,
    bouncesNear: 0,
    bouncesFar: 0,
    netHit: false,
  };
}

export type GolfPuttState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  stopped: boolean;
  inCup: boolean;
};

export type GolfWall = {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
};

export type GolfCup = {
  x: number;
  z: number;
  radius: number;
  maxCaptureSpeed: number;
};

/** 2D green roll with turf friction, elastic bumper walls, and hole lip capture for Crazy Putting Golf. */
export function stepGolfPutt(
  ball: GolfPuttState,
  dt: number,
  walls: readonly GolfWall[],
  cup: GolfCup,
  profile: SportPhysicsProfile = SPORT_PHYSICS.golf,
): GolfPuttState {
  if (dt <= 0 || ball.stopped || ball.inCup) return ball;
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const subDt = dt / subSteps;

  for (let i = 0; i < subSteps; i++) {
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed < 0.04) {
      ball.vx = 0;
      ball.vz = 0;
      ball.stopped = true;
      break;
    }

    const decel = profile.rollFriction * subDt;
    const nextSpeed = Math.max(0, speed - decel);
    const ratio = nextSpeed / speed;
    ball.vx *= ratio;
    ball.vz *= ratio;
    ball.x += ball.vx * subDt;
    ball.z += ball.vz * subDt;

    for (const w of walls) {
      const wx = w.x2 - w.x1;
      const wz = w.z2 - w.z1;
      const lenSq = wx * wx + wz * wz;
      if (lenSq < 1e-6) continue;
      const proj = Math.max(0, Math.min(1, ((ball.x - w.x1) * wx + (ball.z - w.z1) * wz) / lenSq));
      const cx = w.x1 + proj * wx;
      const cz = w.z1 + proj * wz;
      const dx = ball.x - cx;
      const dz = ball.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-6 && dist < profile.ballRadius) {
        const nx = dx / dist;
        const nz = dz / dist;
        ball.x = cx + nx * profile.ballRadius;
        ball.z = cz + nz * profile.ballRadius;
        const vn = ball.vx * nx + ball.vz * nz;
        if (vn < 0) {
          const bounce = 1.72; // ~0.72 wall restitution
          ball.vx -= bounce * vn * nx;
          ball.vz -= bounce * vn * nz;
        }
      }
    }

    const cupDist = Math.hypot(ball.x - cup.x, ball.z - cup.z);
    const postSpeed = Math.hypot(ball.vx, ball.vz);
    if (cupDist <= cup.radius && postSpeed <= cup.maxCaptureSpeed) {
      ball.x = cup.x;
      ball.z = cup.z;
      ball.vx = 0;
      ball.vz = 0;
      ball.inCup = true;
      ball.stopped = true;
      break;
    }
  }

  return ball;
}
