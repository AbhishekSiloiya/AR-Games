import type { TossHandState } from './table-tennis-motion.ts';
import { SPORT_PHYSICS, solveCourtLaunch, stepBallistics, type BallisticState, type CourtBounds } from '../../sport-physics.ts';
import { tableTennisFeed, tableTennisStage } from './table-tennis-stages.ts';
import type { Handedness, TableTennisMatchMode } from './table-tennis-settings.ts';

export const TABLE = {
  halfW: 2.85,
  topY: -1.6,
  nearZ: -0.85,
  farZ: -10.45,
  netZ: -5.65,
  netH: 0.54,
  strikeZ: -0.75,
  ballRadius: 0.14,
  bladeRadius: 0.426,
  // Visible blade + ball radius + small tracking tolerance (world units).
  hitRadius: 0.426 + 0.14 + 0.045,
  minSwingSpeed: 2.2,
  smashSpeed: 9.0,
} as const;

const TT_COURT: CourtBounds = {
  surfaceY: TABLE.topY,
  halfW: TABLE.halfW,
  nearZ: TABLE.nearZ,
  farZ: TABLE.farZ,
  netZ: TABLE.netZ,
  netTopY: TABLE.topY + TABLE.netH,
  checkNet: true,
};

export type Vec3Point = { x: number; y: number; z: number };
export type PaddleState = Vec3Point & {
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  speed: number;
  on: boolean;
};

export type RallyPhase =
  | 'waiting'
  | 'tossHold'
  | 'tossFlight'
  | 'windup'
  | 'toBounce'
  | 'toStrike'
  | 'toOpponent'
  | 'pointWon'
  | 'missed';
export type Wing = 'forehand' | 'backhand';
export type ShotType = 'forehand' | 'backhand' | 'topspin' | 'slice' | 'smash';

export type TableTennisEvent =
  | { kind: 'serve' }
  | { kind: 'serve-ready' }
  | { kind: 'toss'; auto: boolean }
  | { kind: 'toss-miss'; reason: string }
  | { kind: 'bounce'; x: number; z: number }
  | { kind: 'opponent-bounce'; x: number; z: number; points: number }
  | {
      kind: 'hit' | 'smash' | 'serve-hit';
      wing: Wing;
      shot: ShotType;
      points: number;
      powered: boolean;
      targetHit: boolean;
      timing: 'early' | 'peak' | 'late';
      x: number;
      y: number;
    }
  | { kind: 'ace'; points: number; powered: boolean; x: number; z: number }
  | { kind: 'net'; x: number; y: number; reason: string }
  | { kind: 'miss'; reason: string }
  | { kind: 'early-cue'; reason: string };

export type TableTennisState = {
  stage: number;
  hand: Handedness;
  pace: number;
  practice: boolean;
  matchMode: TableTennisMatchMode;
  targetPoints: number;
  playerPoints: number;
  opponentPoints: number;
  matchWinner: 'player' | 'opponent' | null;
  powerCharge: number;
  powerReady: boolean;
  powerShotInFlight: boolean;
  rallyHits: number;
  serveMode: 'toss' | 'feed';
  serveTurn: 'player' | 'opponent';
  pointsServed: number;
  phase: RallyPhase;
  age: number;
  feedIndex: number;
  drill: string;
  finale: boolean;
  lob: boolean;
  bend: number;
  targetZone: number | null;
  ball: Vec3Point;
  ballPrev: Vec3Point;
  ballFrom: Vec3Point;
  ballTo: Vec3Point;
  ballVel: Vec3Point;
  ballApex: number;
  ballTime: number;
  ballDuration: number;
  bounceX: number;
  bounceZ: number;
  nearBounceX: number | null;
  nearBounceZ: number | null;
  nearBounced: boolean;
  targetX: number;
  targetZ: number;
  opponentX: number;
  opponentTargetX: number;
  opponentSwing: number;
  opponentBounced: boolean;
  pendingPoints: number;
  armed: boolean;
  nearMissDuringFlight: boolean;
  ballistic: BallisticState | null;
  netShudder: number;
  score: number;
  hits: number;
  smashes: number;
  slices: number;
  topspins: number;
  backhands: number;
  aces: number;
  serves: number;
  misses: number;
  streak: number;
  bestStreak: number;
  practiceHits: number;
  lastWing: Wing | '';
  lastShot: ShotType | '';
  lastOutcome: string;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Earliest swept sphere-segment contact in [0, 1]; catches fast swings without tunneling. */
export function sweepContact(a0: Vec3Point, a1: Vec3Point, b0: Vec3Point, b1: Vec3Point, r: number): number | null {
  const x = a0.x - b0.x;
  const y = a0.y - b0.y;
  const z = a0.z - b0.z;
  const dx = a1.x - a0.x - b1.x + b0.x;
  const dy = a1.y - a0.y - b1.y + b0.y;
  const dz = a1.z - a0.z - b1.z + b0.z;
  const c = x * x + y * y + z * z - r * r;
  if (c <= 0) return 0;
  const aa = dx * dx + dy * dy + dz * dz;
  if (aa < 1e-10) return null;
  const bb = 2 * (x * dx + y * dy + z * dz);
  const d = bb * bb - 4 * aa * c;
  if (d < 0) return null;
  const t = (-bb - Math.sqrt(d)) / (2 * aa);
  return t >= 0 && t <= 1 ? t : null;
}

/** Direct shoulder-normalized hand -> 3D strike paddle mapping with slew-limited continuous depth; no render-rate spikes. */
export function paddleFromHand(
  handInput: { x: number; y: number; vx: number; vy: number; extension?: number },
  _hand: Handedness,
  prev: PaddleState,
  dt: number,
): PaddleState {
  const gainX = 3.45;
  const gainY = 1.55;
  const centerY = -0.52;
  const x = clamp(handInput.x * gainX, -3.55, 3.55);
  const y = clamp(centerY + handInput.y * gainY, TABLE.topY + 0.16, 1.4);
  if (!prev.on) return { x, y, z: TABLE.strikeZ, px: x, py: y, pz: TABLE.strikeZ, vx: 0, vy: 0, speed: 0, on: true };
  const hasInputVel = Number.isFinite(handInput.vx + handInput.vy);
  const vx = Number.isFinite(handInput.vx) ? handInput.vx * gainX : (x - prev.x) / Math.max(1e-3, dt);
  const vy = Number.isFinite(handInput.vy) ? handInput.vy * gainY : (y - prev.y) / Math.max(1e-3, dt);
  const inputSpeed = Math.hypot(vx, vy);
  const stepSpeed = Math.hypot(x - prev.x, y - prev.y) / Math.max(1e-3, dt);
  // Anchor speed to smoothed OneEuro velocity so 30Hz camera arrivals never sawtooth 60/120Hz motion.
  const speed = hasInputVel ? inputSpeed * 0.8 + Math.min(inputSpeed * 1.45, stepSpeed) * 0.2 : 0;
  const extPush = clamp(handInput.extension ?? 0, 0, 1) * 0.36;
  const swingPush = Math.min(0.62, speed * 0.044);
  const targetZ = clamp(TABLE.strikeZ + 0.08 - extPush - swingPush, TABLE.strikeZ - 0.92, TABLE.strikeZ + 0.08);
  const z = prev.on ? prev.z + clamp(targetZ - prev.z, -5.5 * dt, 5.5 * dt) : targetZ;
  return { x, y, z, px: prev.x, py: prev.y, pz: prev.z, vx, vy, speed, on: true };
}

export function classifyWing(paddleX: number, paddleVx: number, hand: Handedness): Wing {
  const sign = hand === 'left' ? -1 : 1;
  // On your dominant side (or sweeping forehand across center), classify as forehand; opposite wing is backhand.
  if (paddleX * sign >= -0.15) return 'forehand';
  if (paddleVx * sign < -4.2 && paddleX * sign > -0.45) return 'forehand';
  return 'backhand';
}

export function classifyShot(paddle: PaddleState, hand: Handedness, lob: boolean, u: number): ShotType {
  if ((lob && u >= 0.24 && u <= 0.76) || paddle.speed >= TABLE.smashSpeed) return 'smash';
  if (paddle.vy <= -1.65) return 'slice';
  if (paddle.vy >= 1.65) return 'topspin';
  return classifyWing(paddle.x, paddle.vx, hand);
}

export function newTableTennis(opts: {
  stage: number;
  hand: Handedness;
  pace?: number;
  practice?: boolean;
  serve?: 'toss' | 'feed';
  matchMode?: TableTennisMatchMode;
  targetPoints?: number;
}): TableTennisState {
  const stage = Math.max(1, Math.min(5, Math.floor(opts.stage)));
  const serveMode = opts.serve ?? 'feed';
  const matchMode = opts.matchMode ?? 'arcade';
  const targetPoints = Math.max(1, Math.floor(opts.targetPoints ?? 5));
  return {
    stage,
    hand: opts.hand,
    pace: opts.pace ?? 1,
    practice: !!opts.practice,
    matchMode,
    targetPoints,
    playerPoints: 0,
    opponentPoints: 0,
    matchWinner: null,
    powerCharge: 0,
    powerReady: false,
    powerShotInFlight: false,
    rallyHits: 0,
    serveMode,
    serveTurn: serveMode === 'toss' ? 'player' : 'opponent',
    pointsServed: 0,
    phase: 'waiting',
    age: 0,
    feedIndex: 0,
    drill: opts.practice ? 'Practice' : tableTennisStage(stage).short,
    finale: false,
    lob: false,
    bend: 0,
    targetZone: null,
    ball: { x: 0, y: TABLE.topY + 0.55, z: TABLE.farZ - 0.4 },
    ballPrev: { x: 0, y: TABLE.topY + 0.55, z: TABLE.farZ - 0.4 },
    ballFrom: { x: 0, y: TABLE.topY + 0.55, z: TABLE.farZ - 0.4 },
    ballTo: { x: 0, y: TABLE.topY + TABLE.ballRadius, z: -2.7 },
    ballVel: { x: 0, y: 0, z: 0 },
    ballApex: 0.45,
    ballTime: 0,
    ballDuration: 0.85,
    bounceX: 0,
    bounceZ: -2.7,
    nearBounceX: null,
    nearBounceZ: null,
    nearBounced: false,
    targetX: 0,
    targetZ: -7.5,
    opponentX: 0,
    opponentTargetX: 0,
    opponentSwing: 0,
    opponentBounced: false,
    pendingPoints: 0,
    armed: true,
    nearMissDuringFlight: false,
    ballistic: null,
    netShudder: 0,
    score: 0,
    hits: 0,
    smashes: 0,
    slices: 0,
    topspins: 0,
    backhands: 0,
    aces: 0,
    serves: 0,
    misses: 0,
    streak: 0,
    bestStreak: 0,
    practiceHits: 0,
    lastWing: '',
    lastShot: '',
    lastOutcome: '',
  };
}

function consumeOrChargePower(s: TableTennisState, shot: ShotType, wing: Wing): boolean {
  s.rallyHits++;
  if (s.practice) return false;
  if (shot === 'slice') s.slices++;
  if (shot === 'topspin') s.topspins++;
  if (wing === 'backhand') s.backhands++;
  if (s.powerReady) {
    s.powerCharge = 0;
    s.powerReady = false;
    s.powerShotInFlight = true;
    return true;
  }
  s.powerShotInFlight = false;
  s.powerCharge = Math.min(3, s.powerCharge + 1);
  if (s.powerCharge >= 3) s.powerReady = true;
  return false;
}

function arcPoint(from: Vec3Point, to: Vec3Point, apexHeight: number, u: number, bend = 0): Vec3Point {
  const k = clamp(u, 0, 1);
  return {
    x: from.x + (to.x - from.x) * k + 4 * bend * k * (1 - k),
    y: from.y + (to.y - from.y) * k + 4 * apexHeight * k * (1 - k),
    z: from.z + (to.z - from.z) * k,
  };
}

function recordMissPenalty(s: TableTennisState, reason: string) {
  s.phase = 'missed';
  s.age = 0;
  s.ballistic = null;
  s.pendingPoints = 0;
  s.lastOutcome = reason;
  if (!s.practice) {
    s.misses++;
    s.opponentPoints++;
    s.streak = 0;
    s.powerCharge = 0;
    s.powerReady = false;
    s.powerShotInFlight = false;
    s.rallyHits = 0;
    if (s.matchMode === 'set' && s.opponentPoints >= s.targetPoints) s.matchWinner = 'opponent';
  }
}

function launchPlayerShot(
  s: TableTennisState,
  paddle: PaddleState,
  shot: ShotType,
  wing: Wing,
  opX: number,
  opZ: number,
  duration: number,
  apex: number,
  nearBounceX: number | null,
  nearBounceZ: number | null,
) {
  const spinY = shot === 'topspin' ? 3.4 : shot === 'slice' ? -3.0 : shot === 'smash' ? 1.5 : 0.6;
  const spinX = clamp(paddle.vx * 0.16, -2.0, 2.0);
  const nearBounce = nearBounceX !== null && nearBounceZ !== null;
  s.nearBounceX = nearBounceX;
  s.nearBounceZ = nearBounceZ;
  s.nearBounced = false;
  s.targetX = opX;
  s.targetZ = opZ;
  s.opponentTargetX = opX;
  s.ballFrom = { ...s.ball };
  s.ballTime = 0;
  s.ballDuration = duration;
  s.ballApex = apex;
  const court = nearBounce ? { ...TT_COURT, serveReboundMinVy: 3.9 + spinY * 0.22 } : TT_COURT;
  const solve = (flight: number) => solveCourtLaunch({
    from: s.ballFrom,
    targetX: opX,
    targetZ: opZ,
    farZ: TABLE.farZ,
    duration: flight,
    spinY,
    spinX,
    nearBounce,
    nearBounceZ: nearBounceZ ?? undefined,
    profile: SPORT_PHYSICS.tabletennis,
    court,
    forgiveNet: s.practice || s.stage === 1,
    paddleVy: paddle.vy,
  });
  s.ballistic = solve(duration);
  // Avoid an assisted low shot being lifted over the net and then flying long.
  // Only the easy/practice profile adjusts the requested launch; advanced
  // stages retain genuine net/long faults. All resulting landings are simulated.
  if (s.practice || s.stage === 1) {
    const legal = (initial: BallisticState) => {
      const b = { ...initial };
      for (let frame = 0; frame < 240; frame++) {
        const ev = stepBallistics(b, 1 / 120, SPORT_PHYSICS.tabletennis, court);
        if (ev.hitNet || b.bouncesNear > (nearBounce ? 1 : 0)) return false;
        if (ev.passedFarBeforeBounce) return false;
        if (ev.bouncedFar) return !nearBounce || b.bouncesNear === 1;
        if (ev.passedFarLine || ev.outOfBounds || b.y < TABLE.topY - 0.18) return false;
      }
      return false;
    };
    if (!legal(s.ballistic)) {
      for (const scale of [1.18, 1.38, 1.65, 1.9, 2.2]) {
        const flight = Math.min(1.7, duration * scale);
        const candidate = solve(flight);
        if (legal(candidate)) {
          s.ballistic = candidate;
          s.ballDuration = flight;
          break;
        }
      }
    }
  }
  s.ballVel = { x: s.ballistic.vx, y: s.ballistic.vy, z: s.ballistic.vz };
  s.opponentBounced = false;
  s.phase = 'toOpponent';
  s.age = 0;
  s.lastWing = wing;
  s.lastShot = shot;
}

function beginFeed(s: TableTennisState, t: number, fromOpponentCurrent: boolean) {
  const feed = tableTennisFeed(s.stage, s.feedIndex++, t, s.practice, s.hand);
  const spec = tableTennisStage(s.stage);
  const speedScale = (s.practice ? 0.85 : s.pace) * (feed.finale ? 1.12 : 1);
  s.drill = feed.drill;
  s.finale = feed.finale;
  s.lob = feed.lob;
  s.bend = feed.bend;
  s.targetZone = feed.targetZone;
  s.bounceX = feed.x;
  s.bounceZ = feed.z;
  const startX = fromOpponentCurrent ? s.ball.x : clamp(feed.x * 0.35, -1.6, 1.6);
  s.opponentTargetX = startX;
  // A rally return starts at the actual contact position, not an unrelated scripted spawn.
  s.ballFrom = fromOpponentCurrent ? { ...s.ball } : { x: startX, y: TABLE.topY + 0.65, z: TABLE.farZ - 0.15 };
  s.ballTo = { x: feed.x, y: TABLE.topY + TABLE.ballRadius, z: feed.z };
  s.ballApex = feed.lob ? 1.55 : 0.85;
  s.ballTime = 0;
  s.ballDuration = Math.max(0.45, spec.flightBase / speedScale);
  s.armed = true;
  s.nearMissDuringFlight = false;
  s.nearBounceX = null;
  s.nearBounceZ = null;
  s.nearBounced = false;
  s.opponentBounced = false;
  s.ballistic = null;
  s.ball = { ...s.ballFrom };
  s.ballPrev = { ...s.ballFrom };
}

export function stepTableTennis(
  s: TableTennisState,
  dt: number,
  t: number,
  present: boolean,
  paddle: PaddleState,
  toss?: TossHandState,
): TableTennisEvent | null {
  if (!present || !Number.isFinite(dt) || dt <= 0 || s.matchWinner !== null) return null;
  s.age += dt;
  s.opponentSwing = Math.max(0, s.opponentSwing - dt * 2.5);
  s.netShudder = Math.max(0, s.netShudder - dt * 3.5);
  const spec = tableTennisStage(s.stage);
  const aiSpeed = spec.opponentSpeed * (s.practice ? 0.85 : s.pace);

  // Move opponent smoothly toward target position.
  const dxOp = s.opponentTargetX - s.opponentX;
  const stepOp = Math.sign(dxOp) * Math.min(Math.abs(dxOp), aiSpeed * dt);
  s.opponentX += stepOp;

  if (s.phase === 'waiting') {
    const startWait = s.serveMode === 'toss' && s.pointsServed === 0 ? 0 : 0.35;
    if (s.age < startWait) return null;
    const playerServes = s.serveMode === 'toss' && s.pointsServed % 2 === 0;
    s.pointsServed++;
    if (playerServes) {
      s.serveTurn = 'player';
      s.phase = 'tossHold';
      s.age = 0;
      s.armed = true;
      s.lob = false;
      s.targetZone = !s.practice && s.stage >= 3 ? (s.hand === 'left' ? 1.6 : -1.6) : null;
      const hx = toss?.seen ? toss.worldX : s.hand === 'right' ? -0.9 : 0.9;
      const hy = toss?.seen ? toss.worldY + 0.16 : -0.58;
      const hz = toss?.seen ? toss.worldZ : TABLE.strikeZ - 0.12;
      s.ball = { x: hx, y: hy, z: hz };
      s.ballPrev = { ...s.ball };
      return { kind: 'serve-ready' };
    }
    s.serveTurn = 'opponent';
    beginFeed(s, t, false);
    s.phase = 'windup';
    s.age = 0;
    return null;
  }

  if (s.phase === 'tossHold') {
    const hx = toss?.seen ? toss.worldX : s.hand === 'right' ? -0.9 : 0.9;
    const hy = (toss?.seen ? toss.worldY : -0.74) + 0.16 + Math.sin(s.age * 4) * 0.03;
    const hz = toss?.seen ? toss.worldZ : TABLE.strikeZ - 0.12;
    s.ballPrev = { ...s.ball };
    s.ball = { x: hx, y: hy, z: hz };

    const handToss = !!toss?.seen && toss.tossing && s.age >= 0.22;
    const quickSwingToss = paddle.on && paddle.speed >= 4.2 && s.age >= 0.75;
    const unseenFallback = !toss?.seen && s.age >= 2.8;
    if (handToss || quickSwingToss || unseenFallback) {
      s.phase = 'tossFlight';
      s.age = 0;
      s.armed = true;
      const launchX = clamp(hx, -2.0, 2.0);
      s.ballFrom = { x: launchX, y: hy, z: TABLE.strikeZ - 0.06 };
      s.ballTo = { x: launchX, y: TABLE.topY - 0.15, z: TABLE.strikeZ - 0.04 };
      s.ballApex = 1.35;
      s.ballTime = 0;
      s.ballDuration = s.practice ? 1.35 : 1.15;
      s.ball = { ...s.ballFrom };
      s.ballPrev = { ...s.ballFrom };
      return { kind: 'toss', auto: !handToss };
    }
    return null;
  }

  if (s.phase === 'tossFlight') {
    s.ballPrev = { ...s.ball };
    s.ballTime += dt;
    const u = s.ballTime / s.ballDuration;
    s.ball = arcPoint(s.ballFrom, s.ballTo, s.ballApex, u, 0);

    if (paddle.on && s.armed && u >= 0.12) {
      const contact = sweepContact(s.ballPrev, s.ball, { x: paddle.px, y: paddle.py, z: paddle.pz }, paddle, TABLE.hitRadius);
      if (contact !== null && paddle.speed >= TABLE.minSwingSpeed) {
        s.ball = { x: s.ballPrev.x + (s.ball.x - s.ballPrev.x) * contact, y: s.ballPrev.y + (s.ball.y - s.ballPrev.y) * contact, z: s.ballPrev.z + (s.ball.z - s.ballPrev.z) * contact };
        s.armed = false;
        const wing = classifyWing(paddle.x, paddle.vx, s.hand);
        const shot = classifyShot(paddle, s.hand, false, u);
        const powered = consumeOrChargePower(s, shot, wing);
        const smash = shot === 'smash';
        const timingBoost = -Math.sign(paddle.x || 1) * 0.45;
        const steer = clamp(paddle.vx, -12, 12) * (powered ? 0.22 : 0.16) + timingBoost;
        const opX = clamp(paddle.x * 0.55 + steer, -2.65, 2.65);
        const opZ = clamp(
          -7.8 - (smash ? 1.65 : shot === 'slice' ? -0.45 : shot === 'topspin' ? 1.15 : 0.6),
          TABLE.farZ + 0.55,
          TABLE.netZ - 0.85,
        );
        const nearX = clamp((s.ball.x + opX) * 0.5, -TABLE.halfW + 0.35, TABLE.halfW - 0.35);
        const nearZ = -2.0;
        const targetHit = s.targetZone !== null && Math.abs(opX - s.targetZone) <= 0.9;
        const points = s.practice ? 0 : (smash ? 3 : 2) + (powered ? 2 : 0) + (targetHit ? 1 : 0);
        const serveDur = (smash ? 1.0 : shot === 'slice' ? 1.15 : 1.08) * (powered ? 0.92 : 1);
        launchPlayerShot(
          s,
          paddle,
          shot,
          wing,
          opX,
          opZ,
          Math.max(0.5, serveDur / s.pace),
          smash ? 0.65 : shot === 'slice' ? 0.55 : 0.92,
          nearX,
          nearZ,
        );

        if (s.practice) {
          s.lastOutcome = 'SERVE!';
        } else {
          s.serves++;
          s.hits++;
          if (smash) s.smashes++;
          s.streak++;
          s.bestStreak = Math.max(s.bestStreak, s.streak);
          s.pendingPoints = points;
          s.lastOutcome = powered
            ? 'GOLDEN SERVE!'
            : shot === 'slice'
              ? 'SLICE SERVE!'
              : shot === 'topspin'
                ? 'SPIN SERVE!'
                : 'POWER SERVE!';
        }
        return {
          kind: 'serve-hit',
          wing,
          shot,
          points,
          powered,
          targetHit,
          timing: 'peak',
          x: s.ball.x,
          y: s.ball.y,
        };
      }
    }

    if (u >= 1) {
      // Mistimed toss gently returns ball to off-hand without penalty.
      s.phase = 'tossHold';
      s.age = 0;
      s.armed = true;
      return { kind: 'toss-miss', reason: 'TOSS AGAIN' };
    }
    return null;
  }

  if (s.phase === 'windup') {
    if (s.age < (s.practice ? 0.55 : 0.45)) return null;
    s.phase = 'toBounce';
    s.age = 0;
    s.opponentSwing = 1;
    return { kind: 'serve' };
  }

  if (s.phase === 'toBounce') {
    s.ballPrev = { ...s.ball };
    s.ballTime += dt;
    const u = s.ballTime / s.ballDuration;
    s.ball = arcPoint(s.ballFrom, s.ballTo, s.ballApex, u, s.bend);

    // Gentle nudge if player swings aggressively well before the ball bounces on their side.
    if (
      s.armed &&
      paddle.on &&
      paddle.speed >= TABLE.minSwingSpeed * 1.6 &&
      s.ball.z > TABLE.netZ &&
      s.ball.z < -1.8 &&
      Math.abs(paddle.x - s.ball.x) < 1.1 &&
      u > 0.45
    ) {
      s.armed = false;
      return { kind: 'early-cue', reason: 'WAIT FOR BOUNCE' };
    }

    if (u >= 1) {
      s.phase = 'toStrike';
      s.age = 0;
      s.armed = true; // Re-arm at bounce so an early pre-bounce check never locks out real post-bounce contact.
      s.nearMissDuringFlight = false;
      s.ballFrom = { ...s.ballTo };
      const exitZ = TABLE.strikeZ + 1.15;
      const exitX = clamp(s.bounceX + s.bend * 0.25, -3.15, 3.15);
      s.ballTo = { x: exitX, y: TABLE.topY - 0.25, z: exitZ };
      s.ballApex = s.lob ? 1.95 : 1.15;
      s.ballTime = 0;
      s.ballDuration = Math.max(0.38, (s.practice ? 0.68 : 0.56) / s.pace);
      return { kind: 'bounce', x: s.bounceX, z: s.bounceZ };
    }
    return null;
  }

  if (s.phase === 'toStrike') {
    s.ballPrev = { ...s.ball };
    s.ballTime += dt;
    const u = s.ballTime / s.ballDuration;
    s.ball = arcPoint(s.ballFrom, s.ballTo, s.ballApex, u, 0);

    if (paddle.on && s.armed && u >= 0.08) {
      const contact = sweepContact(s.ballPrev, s.ball, { x: paddle.px, y: paddle.py, z: paddle.pz }, paddle, TABLE.hitRadius);
      if (contact !== null) {
        if (paddle.speed < TABLE.minSwingSpeed) {
          s.nearMissDuringFlight = true;
        } else {
          s.ball = { x: s.ballPrev.x + (s.ball.x - s.ballPrev.x) * contact, y: s.ballPrev.y + (s.ball.y - s.ballPrev.y) * contact, z: s.ballPrev.z + (s.ball.z - s.ballPrev.z) * contact };
          s.armed = false;
          const timing: 'early' | 'peak' | 'late' = u < 0.42 ? 'early' : u > 0.72 ? 'late' : 'peak';
          const wing = classifyWing(paddle.x, paddle.vx, s.hand);
          const shot = classifyShot(paddle, s.hand, s.lob, u);
          const powered = consumeOrChargePower(s, shot, wing);
          const smash = shot === 'smash';
          const spinBonus = shot === 'topspin' || shot === 'slice' ? 1 : 0;
          const timingBoost = timing === 'early' ? -Math.sign(paddle.x || 1) * 0.55 : 0;
          const steer = clamp(paddle.vx, -12, 12) * (powered ? 0.22 : 0.16) + timingBoost;
          const opX = clamp(paddle.x * 0.65 + steer, -2.65, 2.65);
          const opZ = clamp(
            -7.5 - (smash ? 1.75 : shot === 'slice' ? -0.6 : shot === 'topspin' ? 1.25 : timing === 'early' ? 1.1 : 0.45),
            TABLE.farZ + 0.55,
            TABLE.netZ - 0.85,
          );
          const targetHit = s.targetZone !== null && Math.abs(opX - s.targetZone) <= 0.9;
          const streakBonus = s.practice ? 0 : Math.floor((s.streak + 1) / 4);
          const points = s.practice ? 0 : (smash ? 2 : 1 + spinBonus) + (powered ? 2 : 0) + (targetHit ? 1 : 0) + streakBonus;
          const shotDur = (smash ? 0.46 : shot === 'topspin' ? 0.56 : shot === 'slice' ? 0.78 : timing === 'early' ? 0.54 : 0.64) * (powered ? 0.78 : 1);
          launchPlayerShot(
            s,
            paddle,
            shot,
            wing,
            opX,
            opZ,
            Math.max(0.32, shotDur / s.pace),
            smash ? 0.48 : shot === 'slice' ? 0.42 : shot === 'topspin' ? 0.96 : 0.82,
            null,
            null,
          );

          if (s.practice) {
            s.lastOutcome = `${shot.toUpperCase()} · NICE`;
          } else {
            s.hits++;
            if (smash) s.smashes++;
            s.streak++;
            s.bestStreak = Math.max(s.bestStreak, s.streak);
            s.pendingPoints = points;
            s.lastOutcome = powered
              ? 'POWER SHOT!'
              : smash
                ? 'SMASH!'
                : shot === 'topspin'
                  ? 'TOPSPIN!'
                  : shot === 'slice'
                    ? 'SLICE!'
                    : targetHit
                      ? 'TARGET!'
                      : wing.toUpperCase();
          }
          return {
            kind: smash ? 'smash' : 'hit',
            wing,
            shot,
            points,
            powered,
            targetHit,
            timing,
            x: s.ball.x,
            y: s.ball.y,
          };
        }
      }
    }

    if (u >= 1) {
      const reason = s.nearMissDuringFlight ? 'SWING TO HIT' : Math.abs(paddle.x - s.ball.x) > 1.2 ? (s.ball.x > paddle.x ? 'REACH RIGHT' : 'REACH LEFT') : 'TOO LATE';
      recordMissPenalty(s, reason);
      return { kind: 'miss', reason };
    }
    return null;
  }

  if (s.phase === 'toOpponent') {
    s.ballPrev = { ...s.ball };
    s.ballTime += dt;
    const fault = (reason: string): TableTennisEvent => {
      recordMissPenalty(s, reason);
      return { kind: 'miss', reason };
    };
    // Live shots always have a ballistic state. Never synthesize a landing from
    // elapsed time: an invalid/missing state is not evidence of a legal bounce.
    if (!s.ballistic || Math.abs(s.ball.z - s.ballistic.z) > 0.35) return fault('OUT!');
    const spinServeRebound = s.nearBounceX !== null ? 3.9 + s.ballistic.spinY * 0.22 : undefined;
    const step = stepBallistics(
      s.ballistic, dt, SPORT_PHYSICS.tabletennis,
      spinServeRebound ? { ...TT_COURT, serveReboundMinVy: spinServeRebound } : TT_COURT,
    );
    s.ball = { x: s.ballistic.x, y: s.ballistic.y, z: s.ballistic.z };
    s.ballVel = { x: s.ballistic.vx, y: s.ballistic.vy, z: s.ballistic.vz };
    if (step.hitNet) {
      s.netShudder = 1;
      recordMissPenalty(s, 'NET!');
      return { kind: 'net', x: s.ball.x, y: s.ball.y, reason: 'NET!' };
    }
    const serve = s.nearBounceX !== null;
    if (s.ballistic.bouncesNear > (serve ? 1 : 0)) return fault(serve ? 'SERVE FAULT' : 'OUT!');
    if (serve && !s.nearBounced && step.bouncedNear) {
      s.nearBounced = true;
      return { kind: 'bounce', x: s.ball.x, z: s.ball.z };
    }
    if (!s.opponentBounced && step.passedFarBeforeBounce) {
      return fault(serve ? 'SERVE FAULT' : 'OUT!');
    }
    if (!s.opponentBounced && step.bouncedFar) {
      if (serve && !s.nearBounced) return fault('SERVE FAULT');
      s.opponentBounced = true;
      const points = s.pendingPoints;
      s.pendingPoints = 0;
      s.score += points;
      if (s.practice) s.practiceHits++;
      return { kind: 'opponent-bounce', x: s.ball.x, z: s.ball.z, points };
    }
    const passed = step.passedFarLine || s.ball.z <= TABLE.farZ;
    const escaped = step.outOfBounds || s.ball.y < TABLE.topY - 0.18 || s.ballTime > Math.max(1.8, s.ballDuration * 2);
    if (!s.opponentBounced && (passed || escaped)) return fault(serve ? 'SERVE FAULT' : 'OUT!');
    if (!s.opponentBounced) return null;
    // Opponent may intercept only after the legal first bounce. Evaluate its
    // real reach at the far edge, or award a winner if the ball escapes/double-bounces.
    const unreturnable = escaped || s.ballistic.bouncesFar >= 2;
    if (!passed && !unreturnable) return null;
    const gap = Math.abs(s.opponentX - s.ball.x);
    const tireFactor = Math.max(0.55, 1 - s.rallyHits * 0.06);
    const powerFactor = s.powerShotInFlight ? 0.62 : 1;
    const outpaced = unreturnable || gap > spec.opponentReach * tireFactor * powerFactor;
    s.targetX = s.ball.x;
    if (!s.practice && outpaced) {
      const powered = s.powerShotInFlight;
      const points = powered ? 4 : 3;
      s.aces++;
      s.playerPoints++;
      s.score += points;
      s.rallyHits = 0;
      s.powerShotInFlight = false;
      s.ballistic = null;
      s.phase = 'pointWon';
      s.age = 0;
      s.lastOutcome = powered ? 'GOLDEN WINNER!' : 'POINT WON!';
      if (s.matchMode === 'set' && s.playerPoints >= s.targetPoints) s.matchWinner = 'player';
      return { kind: 'ace', points, powered, x: s.ball.x, z: s.ball.z };
    }
    s.powerShotInFlight = false;
    if (s.practice && outpaced) {
      // Practice reset rather than pretend the rival reached an impossible ball.
      s.phase = 'pointWon';
      s.ballistic = null;
      s.age = 0;
      return null;
    }
    s.opponentSwing = 1;
    beginFeed(s, t, true);
    s.phase = 'toBounce';
    s.age = 0;
    return { kind: 'serve' };
  }

  if (s.phase === 'pointWon' || s.phase === 'missed') {
    if (s.age >= 0.7) {
      s.phase = 'waiting';
      s.age = 0;
    }
    return null;
  }

  return null;
}

export function tableTennisRingScale(x: number, u: number) {
  const clamped = Math.max(0, Math.min(1, u));
  const edge = Math.max(0.28, TABLE.halfW - Math.abs(x) - 0.08);
  return Math.min(edge, 0.58 * (1.35 - clamped * 0.72));
}
