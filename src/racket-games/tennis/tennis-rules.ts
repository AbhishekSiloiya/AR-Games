import { moveAthlete, type PlanarMotion } from './tennis-kinematics.ts';
import { createSweptContactGate } from '../shared/sport-contract.ts';
import { stepBallistics, type BallisticState, type CourtBounds } from '../../sport-physics.ts';
import {
  paceProfile,
  type Handedness,
  type TennisMatchFormat,
  type TennisPace,
  type TennisFootwork,
  type TennisTeamMode,
} from './tennis-settings.ts';
import { TENNIS_SURFACES, type TennisSurfaceId } from './tennis-surfaces.ts';

export type Side = 'player' | 'opponent';
export type ShotKind = 'serve' | 'flat' | 'topspin' | 'slice' | 'lob' | 'smash' | 'power' | 'drop';
export type Wing = 'forehand' | 'backhand';
export type RallyPhase = 'serveHold' | 'tossFlight' | 'toOpponent' | 'toBounce' | 'toStrike' | 'pointEnd';

export const COURT = {
  surfaceY: 0,
  /** Singles half-width (m); doubles adds alleys on each side. */
  singlesHalfW: 4.1,
  doublesHalfW: 5.4,
  halfLen: 11.8,
  netZ: 0,
  netTopY: 0.96,
  nearBaselineZ: 10.6,
  farBaselineZ: -10.6,
  serviceBoxZ: 6.4,
  strikeZ: 9.8,
} as const;

/** Full visual swing arc duration (seconds): backswing -> explosive whip -> high follow-through hold. */
export const SWING_DURATION = 0.62;

export type CourtPoint = { x: number; y: number; z: number };
export type PlayerSwingInput = {
  /** Rendered racket head (world coordinates), sampled from the rig. */
  racket?: CourtPoint;
  fresh?: boolean;
  previousRacket?: CourtPoint;
  hand?: Handedness;
  /** Player lane index: 0 = P1, 1 = P2 (doubles). */
  slot: 0 | 1;
  /** World X position of the athlete on court (+X = screen-right). */
  x: number;
  /** Live normalized dominant hand (+X = screen-right, +Y = UP). */
  hx: number;
  hy: number;
  /** Instantaneous/peak swing vector (+X = screen-right, +Y = UP). */
  vx: number;
  vy: number;
  vz?: number;
  speed: number;
  /** Whether the athlete is jumping (overhead / jump serve). */
  jumping: boolean;
  /** Whether the off-hand tossed the ball upward. */
  tossUp: boolean;
  /** Whether the dominant hand lifted upward sharply to start a serve toss. */
  tossLift?: boolean;
  /** Swing-direction aim bias [-1..1] (+1 aims screen-right). */
  aimBias: number;
  on: boolean;
};

export type SetScore = { player: number; opponent: number; tbPlayer?: number; tbOpponent?: number };

export type TennisMatchScore = {
  format: TennisMatchFormat;
  targetSetsToWin: number;
  gamesPerSet: number;
  finalSetSuperTiebreak: boolean;
  points: [number, number];
  games: [number, number];
  sets: SetScore[];
  setsWon: [number, number];
  inTiebreak: boolean;
  tiebreakTarget: number;
  server: Side;
  serverSlot: 0 | 1;
  deuceSide: 'deuce' | 'ad';
  faults: number;
  winner: Side | null;
  lastCall: string;
};

export type AthletePoseState = {
  x: number;
  z: number;
  /** Swing countdown [1 -> 0] over SWING_DURATION (0 = idle/live mirroring). */
  swing: number;
  /** Wing of the active or most recent swing. */
  swingWing: Wing;
  /** Kind of active or most recent swing (controls serve overhead vs groundstroke). */
  swingShot: ShotKind;
  /** Power of active swing [0..1] (scales follow-through intensity & trail width). */
  swingPower: number;
};

export type TennisState = {
  surface: TennisSurfaceId;
  pace: TennisPace;
  hand: Handedness;
  teamMode: TennisTeamMode;
  footwork: TennisFootwork;
  match: TennisMatchScore;
  phase: RallyPhase;
  phaseTimer: number;
  ball: BallisticState;
  ballVisible: boolean;
  ballAge: number;
  targetX: number;
  targetZ: number;
  rallyHits: number;
  bestRally: number;
  aces: number;
  winners: number;
  doubleFaults: number;
  powerCharge: number;
  powerReady: boolean;
  serveCourt: 'deuce' | 'ad';
  /** Serving side until first legal service bounce; prevents volleys of serves. */
  serveInFlight: Side | null;
  flightWasServe: boolean;
  lastPlayerSlot: 0 | 1;
  legalLanding: boolean;
  contactReady: boolean;
  contactSoon: boolean;
  receiveMark: CourtPoint | null;
  receiveWing: Wing;
  /** Which near player owns the incoming ball (0 = P1 / You, 1 = P2 / AI partner). */
  activeReceiverSlot: 0 | 1;
  /** Which far rival owns the outgoing ball (0 = left side, 1 = right side). */
  activeRivalSlot: 0 | 1;
  lastShot: ShotKind;
  lastWing: Wing | '';
  /** Last player shot telemetry (0..1 power, simulated km/h, aim -1..1 + direction label). */
  lastShotPower: number;
  lastShotKmh: number;
  lastShotAim: number;
  lastShotDirLabel: string;
  /** Live serve toss quality for apex timing halo ring & perfect serve boost. */
  serveQuality: 'wait' | 'ok' | 'perfect';
  serveTiming: number;
  lastOutcome: string;
  lastPointWinner: Side | null;
  nearPlayers: [AthletePoseState, AthletePoseState];
  farPlayers: [AthletePoseState, AthletePoseState];
  rivalTargetX: number;
  rivalReturnTimer: number;
  lastBounce: { x: number; z: number; surface: TennisSurfaceId } | null;
  swingId: number;
  swingArmed: boolean;
  practiceHits: number;
};

export type TennisEvent =
  | { kind: 'toss' }
  | { kind: 'serve'; side: Side; fault?: boolean; x: number; y: number; z: number }
  | { kind: 'bounce'; side: Side; x: number; z: number; surface: TennisSurfaceId }
  | {
      kind: 'hit';
      side: Side;
      shot: ShotKind;
      wing: Wing;
      powered: boolean;
      power: number;
      kmh: number;
      aim: number;
      dirLabel: string;
      x: number;
      y: number;
      z: number;
      slot: 0 | 1;
    }
  | { kind: 'net'; x: number; y: number }
  | { kind: 'out'; side: Side; x: number; z: number }
  | { kind: 'point'; winner: Side; reason: string; call: string; ace: boolean; setWon: boolean; matchWon: boolean }
  | { kind: 'fault'; number: 1 | 2; doubleFault: boolean };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const POINT_LABELS = ['0', '15', '30', '40'] as const;

export function formatTennisGameCall(m: TennisMatchScore): string {
  const [p, o] = m.points;
  if (m.format === 'practice') return 'PRACTICE';
  if (m.winner) return m.lastCall;
  if (m.inTiebreak || m.format === 'rally') {
    if (p === 0 && o === 0) return m.format === 'rally' ? 'FIRST TO 7' : m.tiebreakTarget === 10 ? 'SUPER TIEBREAK' : 'TIEBREAK';
    return `${p} – ${o}`;
  }
  if (p >= 3 && o >= 3) {
    if (p === o) return 'DEUCE';
    return p > o ? 'ADV YOU' : 'ADV RIVAL';
  }
  const serverPts = m.server === 'player' ? p : o;
  const recvPts = m.server === 'player' ? o : p;
  if (serverPts === 0 && recvPts === 0) return 'LOVE ALL';
  if (p === o) return `${POINT_LABELS[p]} ALL`;
  return `${POINT_LABELS[Math.min(3, serverPts)]} – ${POINT_LABELS[Math.min(3, recvPts)]}`;
}

export function isBreakPoint(m: TennisMatchScore): boolean {
  if (m.winner || m.inTiebreak) return false;
  const recv = m.server === 'player' ? m.points[1] : m.points[0];
  const srv = m.server === 'player' ? m.points[0] : m.points[1];
  return recv >= 3 && recv > srv;
}

export function isSetOrMatchPoint(m: TennisMatchScore): 'match' | 'set' | null {
  if (m.winner) return null;
  for (const sideIdx of [0, 1] as const) {
    const other = sideIdx === 0 ? 1 : 0;
    const p = m.points[sideIdx];
    const o = m.points[other];
    const gamePoint = m.inTiebreak ? p >= m.tiebreakTarget - 1 && p - o >= 1 : p >= 3 && p - o >= 1;
    if (!gamePoint) continue;
    const gamesIfWon = m.games[sideIdx] + 1;
    const setPoint = m.inTiebreak || (gamesIfWon >= m.gamesPerSet && gamesIfWon - m.games[other] >= 2);
    if (!setPoint) continue;
    return m.setsWon[sideIdx] + 1 >= m.targetSetsToWin ? 'match' : 'set';
  }
  return null;
}

export function createMatchScore(format: TennisMatchFormat, finalSetSuperTiebreak = true): TennisMatchScore {
  const targetSetsToWin = format === 'bo5' ? 3 : format === 'bo3' ? 2 : 1;
  const gamesPerSet = format === 'rally' ? 1 : format === 'quick' ? 4 : 6;
  return {
    format,
    targetSetsToWin,
    gamesPerSet,
    finalSetSuperTiebreak,
    points: [0, 0],
    games: [0, 0],
    sets: [],
    setsWon: [0, 0],
    inTiebreak: format === 'rally',
    tiebreakTarget: 7,
    server: 'player',
    serverSlot: 0,
    deuceSide: 'deuce',
    faults: 0,
    winner: null,
    lastCall: format === 'practice' ? 'PRACTICE' : 'LOVE ALL',
  };
}

export function awardTennisPoint(
  m: TennisMatchScore,
  winner: Side,
): { gameWon: boolean; setWon: boolean; matchWon: boolean; call: string } {
  if (m.format === 'practice' || m.winner) {
    return { gameWon: false, setWon: false, matchWon: false, call: 'PRACTICE' };
  }
  const wIdx = winner === 'player' ? 0 : 1;
  const lIdx = wIdx === 0 ? 1 : 0;
  m.faults = 0;
  m.points[wIdx]++;

  let gameWon = false;
  let setWon = false;
  let matchWon = false;

  if (m.inTiebreak) {
    const totalPts = m.points[0] + m.points[1];
    m.deuceSide = totalPts % 2 === 0 ? 'deuce' : 'ad';
    if (totalPts === 1 || (totalPts > 1 && (totalPts - 1) % 2 === 0)) {
      m.server = m.server === 'player' ? 'opponent' : 'player';
      if (m.server === 'player') m.serverSlot = m.serverSlot === 0 ? 1 : 0;
    }
    if (m.points[wIdx] >= m.tiebreakTarget && m.points[wIdx] - m.points[lIdx] >= 2) {
      gameWon = true;
      setWon = true;
      const tbP = m.points[0];
      const tbO = m.points[1];
      if (m.tiebreakTarget === 10) {
        m.sets.push({ player: winner === 'player' ? 1 : 0, opponent: winner === 'opponent' ? 1 : 0, tbPlayer: tbP, tbOpponent: tbO });
      } else {
        m.games[wIdx]++;
        m.sets.push({ player: m.games[0], opponent: m.games[1], tbPlayer: tbP, tbOpponent: tbO });
      }
      m.setsWon[wIdx]++;
      m.games = [0, 0];
      if (m.format !== 'rally') m.points = [0, 0];
      m.inTiebreak = false;
      m.deuceSide = 'deuce';
    }
  } else {
    const totalPts = m.points[0] + m.points[1];
    m.deuceSide = totalPts % 2 === 0 ? 'deuce' : 'ad';
    if (m.points[wIdx] >= 4 && m.points[wIdx] - m.points[lIdx] >= 2) {
      gameWon = true;
      m.games[wIdx]++;
      m.points = [0, 0];
      m.deuceSide = 'deuce';
      m.server = m.server === 'player' ? 'opponent' : 'player';
      if (m.server === 'player') m.serverSlot = m.serverSlot === 0 ? 1 : 0;

      if (m.games[wIdx] >= m.gamesPerSet && m.games[wIdx] - m.games[lIdx] >= 2) {
        setWon = true;
        m.sets.push({ player: m.games[0], opponent: m.games[1] });
        m.setsWon[wIdx]++;
        m.games = [0, 0];
      } else if (m.games[0] === m.gamesPerSet && m.games[1] === m.gamesPerSet) {
        m.inTiebreak = true;
        m.tiebreakTarget = 7;
      }
    }
  }

  if (setWon && m.setsWon[wIdx] >= m.targetSetsToWin) {
    matchWon = true;
    m.winner = winner;
  } else if (
    setWon &&
    m.finalSetSuperTiebreak &&
    (m.format === 'bo3' || m.format === 'bo5') &&
    m.setsWon[0] === m.targetSetsToWin - 1 &&
    m.setsWon[1] === m.targetSetsToWin - 1
  ) {
    m.inTiebreak = true;
    m.tiebreakTarget = 10;
  }

  const call = matchWon
    ? winner === 'player' ? 'MATCH WON!' : 'MATCH TO RIVAL'
    : setWon
      ? winner === 'player' ? 'GAME & SET!' : 'SET TO RIVAL'
      : gameWon
        ? winner === 'player' ? `GAME YOU (${m.games[0]}–${m.games[1]})` : `GAME RIVAL (${m.games[0]}–${m.games[1]})`
        : formatTennisGameCall(m);
  m.lastCall = call;
  return { gameWon, setWon, matchWon, call };
}

export function activeHalfWidth(teamMode: TennisTeamMode): number {
  return teamMode === 'singles' ? COURT.singlesHalfW : COURT.doublesHalfW;
}

function courtBounds(teamMode: TennisTeamMode): CourtBounds {
  return {
    surfaceY: COURT.surfaceY,
    halfW: activeHalfWidth(teamMode),
    nearZ: COURT.nearBaselineZ,
    farZ: COURT.farBaselineZ,
    netZ: COURT.netZ,
    netTopY: COURT.netTopY,
    checkNet: true,
    fullCourtGround: true,
  };
}

/** Solve towards the actual first landing, not a fictitious far-line time.
 * Same drag/spin integrator as live play; lengthen the arc when necessary for clearance.
 */
export function solveTennisFlight(from: CourtPoint, targetX: number, targetZ: number,
  seconds: number, spinY: number, spinX: number, surface: TennisSurfaceId, team: TennisTeamMode,
  allowNetFault = false): BallisticState {
  const profile = TENNIS_SURFACES[surface].physics;
  const bounds = courtBounds(team);
  const probeBounds = { ...bounds, checkNet: false, fullCourtGround: false, surfaceY: -100 };
  const floor = profile.ballRadius;
  let candidate!: BallisticState;
  for (let arc = 0; arc < 12; arc++) {
    const t = Math.max(0.45, seconds) + arc * 0.085;
    const eff = (1 - Math.exp(-profile.drag * t)) / profile.drag;
    const fresh = (vx: number, vy: number, vz: number): BallisticState => ({
      ...from, vx, vy, vz, spinY, spinX, bouncesNear: 0, bouncesFar: 0, netHit: false,
    });
    let vx = (targetX - from.x) / eff;
    let vz = (targetZ - from.z) / eff;
    let vy = (floor - from.y + 4.9 * t * t) / eff;
    for (let i = 0; i < 5; i++) {
      const probe = fresh(vx, vy, vz);
      stepBallistics(probe, t, profile, probeBounds);
      vx += (targetX - probe.x) / eff;
      vy += (floor - probe.y) / eff;
      vz += (targetZ - probe.z) / eff;
    }
    candidate = fresh(vx, vy, vz);
    if (allowNetFault && from.y < bounds.netTopY && arc === 0) return candidate;
    const probe = { ...candidate };
    const event = stepBallistics(probe, t, profile, bounds);
    if (!event.hitNet) return candidate;
  }
  return candidate;
}

/** Single source of truth for the spherical swept contact radius across physics and HUD cues. */
export function racketContactRadius(pace: TennisPace): number {
  return 0.275 + SPORT_BALL_RADIUS + (pace === 'chill' ? 0.48 : pace === 'club' ? 0.32 : 0.12);
}

/** Swept sphere around the actual rendered racket head. Assist is explicitly bounded. */
export function racketContactFraction(ballBefore: CourtPoint, ballAfter: CourtPoint,
  headBefore: CourtPoint, headAfter: CourtPoint, pace: TennisPace): number | null {
  if (![ballBefore,ballAfter,headBefore,headAfter].every(p=>Number.isFinite(p.x+p.y+p.z))) return null;
  if (Math.hypot(headAfter.x-headBefore.x,headAfter.y-headBefore.y,headAfter.z-headBefore.z)>1.2) headBefore=headAfter;
  const a = { x: ballBefore.x-headBefore.x, y: ballBefore.y-headBefore.y, z: ballBefore.z-headBefore.z };
  const b = { x: ballAfter.x-headAfter.x, y: ballAfter.y-headAfter.y, z: ballAfter.z-headAfter.z };
  const dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z;
  const len = dx*dx+dy*dy+dz*dz;
  const t = len > 1e-9 ? clamp(-(a.x*dx+a.y*dy+a.z*dz)/len,0,1) : 0;
  const radius = racketContactRadius(pace);
  return Math.hypot(a.x+dx*t,a.y+dy*t,a.z+dz*t) <= radius ? t : null;
}
const SPORT_BALL_RADIUS = 0.16;
export function racketContact(a: CourtPoint,b: CourtPoint,c: CourtPoint,d: CourtPoint,pace: TennisPace) {
  return racketContactFraction(a,b,c,d,pace) !== null;
}
type HeadSample = { previous: CourtPoint; current: CourtPoint };
export type AIRacketHeads = { far: readonly (HeadSample | null)[]; partner?: HeadSample };
function contactAt(b: BallisticState, before: CourtPoint, t: number) {
  b.x = before.x+(b.x-before.x)*t; b.y = before.y+(b.y-before.y)*t; b.z = before.z+(b.z-before.z)*t;
}

const mkPose = (x: number, z: number): AthletePoseState => ({
  x,
  z,
  swing: 0,
  swingWing: 'forehand',
  swingShot: 'flat',
  swingPower: 0.5,
});

export function newTennisState(opts: {
  surface: TennisSurfaceId;
  pace: TennisPace;
  hand: Handedness;
  format: TennisMatchFormat;
  teamMode: TennisTeamMode;
  finalSetSuperTiebreak?: boolean;
  footwork?: TennisFootwork;
}): TennisState {
  const match = createMatchScore(opts.format, opts.finalSetSuperTiebreak ?? true);
  const doubles = opts.teamMode !== 'singles';
  return {
    surface: opts.surface,
    pace: opts.pace,
    hand: opts.hand,
    teamMode: opts.teamMode,
    footwork: opts.footwork??'assisted',
    match,
    phase: 'serveHold',
    phaseTimer: 0.4,
    ball: { x: 1.4, y: 1.2, z: COURT.nearBaselineZ - 0.5, vx: 0, vy: 0, vz: 0, spinY: 0, spinX: 0, bouncesNear: 0, bouncesFar: 0, netHit: false },
    ballVisible: true,
    ballAge: 0,
    targetX: -2.0,
    targetZ: -COURT.serviceBoxZ * 0.72,
    rallyHits: 0,
    bestRally: 0,
    aces: 0,
    winners: 0,
    doubleFaults: 0,
    powerCharge: 0,
    powerReady: false,
    serveCourt: 'deuce',
    serveInFlight: null, flightWasServe: false, lastPlayerSlot: 0, legalLanding: false, contactReady: false, contactSoon: false, receiveMark: null, receiveWing: 'forehand',
    activeReceiverSlot: 0,
    activeRivalSlot: 0,
    lastShot: 'serve',
    lastWing: '',
    lastShotPower: 0.5,
    lastShotKmh: 0,
    lastShotAim: 0,
    lastShotDirLabel: 'CENTER',
    serveQuality: 'wait',
    serveTiming: 0,
    lastOutcome: 'SERVE READY',
    lastPointWinner: null,
    nearPlayers: doubles
      ? [mkPose(1.6, COURT.nearBaselineZ), mkPose(-1.8, 4.1)]
      : [mkPose(1.1, COURT.nearBaselineZ), mkPose(0, 0)],
    farPlayers: doubles
      ? [mkPose(-1.8, COURT.farBaselineZ), mkPose(1.8, -4.1)]
      : [mkPose(0, COURT.farBaselineZ), mkPose(0, 0)],
    rivalTargetX: 0,
    rivalReturnTimer: 0,
    lastBounce: null,
    swingId: 1,
    swingArmed: true,
    practiceHits: 0,
  };
}

export const DOUBLES_MIN_SEP = 1.75;

/** Keeps a doubles pair from overlapping or stacking on the same spot. */
export function enforceDoublesSeparation(p0: AthletePoseState, p1: AthletePoseState, halfW: number, minSep = DOUBLES_MIN_SEP) {
  const dx = p1.x - p0.x;
  const abs = Math.abs(dx);
  if (abs >= minSep) return;
  const sign = dx === 0 ? 1 : Math.sign(dx);
  const push = (minSep - abs) * 0.5;
  p0.x = clamp(p0.x - sign * push, -halfW + 0.35, halfW - 0.35);
  p1.x = clamp(p1.x + sign * push, -halfW + 0.35, halfW - 0.35);
  const rem = minSep - Math.abs(p1.x - p0.x);
  if (rem > 0) {
    if (p0.x <= -halfW + 0.36) p1.x = clamp(p0.x + minSep, -halfW + 0.35, halfW - 0.35);
    else if (p1.x >= halfW - 0.36) p0.x = clamp(p1.x - minSep, -halfW + 0.35, halfW - 0.35);
  }
}

export function createTennisController(initial: TennisState) {
  const contactGate = createSweptContactGate();
  const armed = [true, true];
  const bufferedSwing: Array<{ inp: PlayerSwingInput; ttl: number } | null> = [null, null];
  const clearSwings = () => { bufferedSwing.fill(null); armed.fill(false); contactGate.reset(); };
  let lastRivalAim = 0;
  let feedCounter = 0;
  const nearMotion: PlanarMotion[] = [{x:0,z:0,vx:0,vz:0},{x:0,z:0,vx:0,vz:0}];
  const farMotion: PlanarMotion[] = [{x:0,z:0,vx:0,vz:0},{x:0,z:0,vx:0,vz:0}];
  let receiveAim: CourtPoint | null = null;
  let receiveSide: 1 | -1 | null = null;
  let aimedAfterBounce = false;
  const resetPlan = () => {receiveAim=null;receiveSide=null;aimedAfterBounce=false;};
  const move = (p:AthletePoseState,m:PlanarMotion,x:number,z:number,dt:number,speed:number,accel:number) => {
    // Whenever a point resets athlete coordinates, rebase momentum, not a full-court glide.
    if(Math.hypot(p.x-m.x,p.z-m.z)>.7){m.vx=0;m.vz=0;}
    const next=moveAthlete({...m,x:p.x,z:p.z},x,z,dt,speed,accel);
    Object.assign(m,next);p.x=next.x;p.z=next.z;
  };

  const positionForServe = (s: TennisState) => {
    const sign = s.match.deuceSide === 'deuce' ? 1 : -1;
    const isPlayerServing = s.match.server === 'player' && s.match.format !== 'practice';
    s.serveCourt = s.match.deuceSide;
    s.rallyHits = 0;
    s.lastPointWinner = null;
    s.ballAge = 0;
    s.lastBounce = null;
    clearSwings();
    armed.fill(true);
    s.swingArmed = true;
    s.serveInFlight = null; s.flightWasServe = false; s.legalLanding = false; s.contactReady = false; s.contactSoon=false; s.receiveMark=null;
    s.activeReceiverSlot = s.teamMode === 'coop-doubles' ? (s.match.deuceSide === 'deuce' ? 0 : 1) : 0;
    s.activeRivalSlot = s.match.deuceSide === 'deuce' ? 0 : 1;
    resetPlan();
    for(const m of [...nearMotion,...farMotion]){m.vx=0;m.vz=0;}
    s.ball.bouncesNear = 0;
    s.ball.bouncesFar = 0;
    s.ball.netHit = false;
    s.ball.vx = 0; s.ball.vy = 0; s.ball.vz = 0;
    s.ball.spinX = 0;
    s.ball.spinY = 0;
    s.ballVisible = true;
    const serverSlot = s.teamMode === 'coop-doubles' ? s.match.serverSlot : 0;
    if (isPlayerServing) {
      s.phase = 'serveHold';
      s.phaseTimer = 0.25;
      s.ball.x = sign * 0.85;
      s.ball.y = 1.05;
      s.ball.z = COURT.nearBaselineZ - 0.55;
      s.targetX = -sign * 2.15;
      s.targetZ = -COURT.serviceBoxZ * 0.72;
      s.nearPlayers[serverSlot].x = s.teamMode === 'coop-doubles' ? (serverSlot === 0 ? -1.45 : 1.45) : sign * 1.35;
      s.nearPlayers[serverSlot].z = COURT.nearBaselineZ;
      if (s.teamMode !== 'singles') {
        const netX = s.teamMode === 'coop-doubles' ? (serverSlot === 0 ? 2.1 : -2.1) : -sign * 2.1;
        s.nearPlayers[1 - serverSlot].x = netX;
        s.nearPlayers[1 - serverSlot].z = 4.1;
      }
      s.farPlayers[0].x = s.teamMode === 'singles' ? -sign * 2.1 : -2.1;
      s.farPlayers[0].z = s.teamMode !== 'singles' && sign < 0 ? -4.2 : COURT.farBaselineZ + 0.4;
      if (s.teamMode !== 'singles') {
        s.farPlayers[1].x = 2.1;
        s.farPlayers[1].z = sign < 0 ? COURT.farBaselineZ + 0.4 : -4.2;
      }
      s.lastOutcome = s.match.faults === 1 ? 'SECOND SERVE' : 'TOSS TO SERVE';
    } else {
      s.phase = 'serveHold';
      s.phaseTimer = 1.05;
      s.ball.x = -sign * 1.5;
      s.ball.y = 1.2;
      s.ball.z = COURT.farBaselineZ + 0.55;
      s.targetX = sign * 2.1;
      s.targetZ = COURT.serviceBoxZ * 0.72;
      s.farPlayers[0].x = s.teamMode === 'singles' ? -sign * 1.5 : -1.8;
      s.farPlayers[0].z = COURT.farBaselineZ;
      if (s.teamMode !== 'singles') {
        s.farPlayers[1].x = 2.1;
        s.farPlayers[1].z = -4.2;
      }
      if (s.teamMode === 'coop-doubles') {
        s.nearPlayers[0].x = -2.1;
        s.nearPlayers[0].z = sign > 0 ? 4.3 : COURT.nearBaselineZ;
        s.nearPlayers[1].x = 2.1;
        s.nearPlayers[1].z = sign > 0 ? COURT.nearBaselineZ : 4.3;
      } else if (s.teamMode === 'solo-doubles') {
        s.nearPlayers[0].x = sign * 1.6;
        s.nearPlayers[0].z = COURT.nearBaselineZ;
        s.nearPlayers[1].x = -sign * 2.1;
        s.nearPlayers[1].z = 4.1;
      } else {
        s.nearPlayers[0].z = COURT.nearBaselineZ;
      }
      s.lastOutcome = 'RIVAL SERVING';
    }
  };

  const scorePoint = (s: TennisState, winner: Side, reason: string, ace = false): TennisEvent => {
    const res = awardTennisPoint(s.match, winner);
    if (s.match.format === 'practice') s.match.faults = 0;
    if (ace && winner === 'player') s.aces++;
    if ((reason === 'WINNER!' || reason === 'PASSING SHOT!') && winner === 'player') s.winners++;
    s.lastOutcome = res.matchWon ? res.call : reason;
    s.lastPointWinner = winner;
    s.phase = 'pointEnd';
    s.phaseTimer = res.matchWon ? 2.0 : res.setWon ? 1.5 : 1.15;
    s.ballVisible = false;
    s.powerReady = false;
    s.powerCharge = 0;
    clearSwings();
    return { kind: 'point', winner, reason, call: res.call, ace, setWon: res.setWon, matchWon: res.matchWon };
  };

  const launchOpponentShot = (s: TennisState, isServe: boolean, slot: 0 | 1 = 0): TennisEvent => {
    const pace = paceProfile(s.pace);
    const halfW = activeHalfWidth(s.teamMode);
    // Aim variably away from center so players actually move across the court & read angles!
    const spread = s.pace === 'pro' ? 0.82 : s.pace === 'club' ? 0.62 : 0.36;
    const rawPick = Math.sin(s.rallyHits * 2.17 + s.match.points[0] * 1.7 + s.match.points[1] * 2.9 + (s.match.format === 'practice' ? feedCounter++ * 0.61 : 0));
    const flip = Math.abs(rawPick - lastRivalAim) < 0.35 ? -rawPick : rawPick;
    lastRivalAim = flip;
    const tx = isServe
      ? (s.match.deuceSide === 'deuce' ? 1 : -1) * (1.2 + Math.abs(flip) * (s.match.format === 'practice' ? 0.8 : 2.0))
      : flip * halfW * spread;
    const tz = isServe
      ? COURT.serviceBoxZ * (0.66 + Math.abs(flip) * 0.24)
      : COURT.nearBaselineZ - (1.7 + Math.abs(rawPick) * 2.3);
    // Extra reading time for living-room Club/Chill. Pro still uses its faster profile.
    const duration = (isServe ? 1.22 : 1.63) / pace.ballSpeed;
    const spinY = s.pace === 'pro' ? 2.6 : s.pace === 'club' ? 1.1 : 0.3;
    // Rally returns launch from actual contact; serves use a deliberate arcade launch.
    const origin = { x: s.ball.x, y: s.ball.y, z: s.ball.z };
    s.ball = solveTennisFlight(origin, tx, tz, duration, spinY, (origin.x - tx) * 0.04, s.surface, s.teamMode);
    s.serveInFlight = isServe ? 'opponent' : null;
    s.flightWasServe = isServe;
    s.legalLanding = false;
    s.targetX = tx;
    s.targetZ = tz;
    s.phase = 'toBounce';
    s.lastOutcome = 'RIVAL RETURN';
    resetPlan(); s.receiveMark=null;
    s.ballAge = 0;
    s.ballVisible = true;
    const rival = s.farPlayers[slot];
    rival.swing = 0.80;
    rival.swingWing = tx < rival.x ? 'forehand' : 'backhand';
    rival.swingShot = isServe ? 'serve' : 'flat';
    rival.swingPower = isServe ? 0.85 : s.pace === 'pro' ? 0.78 : 0.55;
    contactGate.reset();
    if (isServe) return { kind: 'serve', side: 'opponent', ...origin };
    return { kind: 'hit', side: 'opponent', shot: 'flat', wing: rival.swingWing, powered: false,
      power: rival.swingPower, kmh: Math.round(Math.hypot(s.ball.vx,s.ball.vy,s.ball.vz)*3.6),
      aim: 0, dirLabel: 'RETURN', ...origin, slot };
  };

  positionForServe(initial);

  return {
    contactGate,
    positionForServe,
    clearSwings,
    step(s: TennisState, dt: number, playersInput: readonly PlayerSwingInput[], aiHeads?: AIRacketHeads): TennisEvent | null {
      if (dt <= 0 || s.match.winner) return null;
      const surface = TENNIS_SURFACES[s.surface];
      const pace = paceProfile(s.pace);
      const halfW = activeHalfWidth(s.teamMode);
      const bounds = courtBounds(s.teamMode);

      // Decay full 0.62s cinematic swing arc cleanly (no more 0.26s "tap tap"!).
      const decay = dt / SWING_DURATION;
      for (const p of s.nearPlayers) p.swing = Math.max(0, p.swing - decay);
      for (const p of s.farPlayers) p.swing = Math.max(0, p.swing - decay);
      for (const slot of [0, 1] as const) {
        const buffer = bufferedSwing[slot];
        if (buffer && (buffer.ttl <= dt || !playersInput.some(i => i.on && i.slot === slot))) bufferedSwing[slot] = null;
        else if (buffer) buffer.ttl -= dt;
      }

      // Footwork follows a planned interception on the receiving side, independent
      // of the racket hand. Stable marks avoid chasing every camera noise sample.
      const activeHumanSlots = s.teamMode === 'coop-doubles' ? 2 : 1;
      const incoming = s.phase === 'toBounce' || s.phase === 'toStrike';
      const assistFrac = s.footwork==='body-led' ? .22 : s.pace === 'chill' ? .90 : s.pace === 'club' ? .79 : .43;
      let bestSwing: PlayerSwingInput | null = null;
      const serverSlot = s.teamMode === 'coop-doubles' ? s.match.serverSlot : 0;
      if(incoming){
        if(!receiveAim || (!aimedAfterBounce && s.legalLanding)){
          const t = s.legalLanding ? clamp(s.ball.vy/13,0.13,.29) : .22;
          receiveAim = {
            x:clamp((s.legalLanding?s.ball.x:s.targetX)+s.ball.vx*t,-halfW+.12,halfW-.12),
            y:s.legalLanding?clamp(s.ball.y+s.ball.vy*t-4.9*t*t,.45,1.7):1,
            z:clamp((s.legalLanding?s.ball.z:s.targetZ)+s.ball.vz*t,3.0,COURT.nearBaselineZ+.75),
          };
          aimedAfterBounce=s.legalLanding;
        }
        s.receiveMark=receiveAim;
        if (s.teamMode === 'coop-doubles') {
          s.activeReceiverSlot = receiveAim.x < 0 ? 0 : 1;
        } else if (s.teamMode === 'solo-doubles') {
          const p0 = s.nearPlayers[0];
          const p1 = s.nearPlayers[1];
          const partnerClose = !s.serveInFlight && receiveAim.z < 5.3 && Math.abs(receiveAim.x - p1.x) < 1.65 && Math.hypot(receiveAim.x - p0.x, receiveAim.z - p0.z) > 1.85;
          s.activeReceiverSlot = partnerClose ? 1 : 0;
        } else {
          s.activeReceiverSlot = 0;
        }
      }else{s.receiveMark=null;resetPlan();}
      for (let i = 0; i < activeHumanSlots; i++) {
        const inp = playersInput.find(p => p.slot === i);
        if (!inp || !inp.on) continue;
        const p=s.nearPlayers[i];
        const isCoop = s.teamMode === 'coop-doubles';
        const laneHomeX = i === 0 ? -halfW * 0.44 : halfW * 0.44;
        const laneMin = isCoop ? (i === 0 ? -halfW + 0.4 : 0.35) : -halfW + 0.45;
        const laneMax = isCoop ? (i === 0 ? -0.35 : halfW - 0.4) : halfW - 0.45;
        const manualX = isCoop
          ? clamp(laneHomeX + inp.x * 0.52, laneMin, laneMax)
          : clamp(inp.x, -halfW + 0.45, halfW - 0.45);
        let desiredX = isCoop ? manualX : manualX * 0.76;
        let desiredZ = isCoop ? (i === s.match.serverSlot ? COURT.nearBaselineZ - 0.6 : 4.6) : COURT.nearBaselineZ - 1.2;
        if (incoming && receiveAim) {
          const handSign = (inp.hand ?? s.hand) === 'left' ? -1 : 1;
          const isOwner = !isCoop || s.activeReceiverSlot === i;
          if (isOwner) {
            // Lock forehand/backhand receive side per incoming ball with 0.35m hysteresis to prevent center-line snapping!
            const rawDx = receiveAim.x - manualX;
            if (receiveSide === null || (Math.abs(rawDx) > 0.35 && Math.sign(rawDx) !== receiveSide)) {
              receiveSide = rawDx >= 0 ? 1 : -1;
            }
            const side = receiveSide;
            const stanceX = clamp(receiveAim.x - side * 0.64, laneMin, laneMax);
            desiredX = stanceX * assistFrac + manualX * (1 - assistFrac);
            desiredZ = clamp(receiveAim.z + 0.55, isCoop ? 2.4 : 4.0, COURT.nearBaselineZ + 1.0);
            if (i === s.activeReceiverSlot) s.receiveWing = side === handSign ? 'forehand' : 'backhand';
            if (s.legalLanding && s.ball.z > receiveAim.z + 0.6) desiredZ = clamp(s.ball.z + 0.4, 4.0, COURT.nearBaselineZ + 1.0);
          } else {
            // Non-receiving co-op partner stays clearly on their OWN half instead of piling onto the same spot!
            const guardOffset = s.activeReceiverSlot === 0 ? 0.25 : -0.25;
            desiredX = clamp(laneHomeX + guardOffset + inp.x * 0.22, laneMin, laneMax);
            desiredZ = 4.6;
          }
        } else if (s.phase === 'serveHold' && i === serverSlot && s.match.server === 'player' && s.match.format !== 'practice') {
          const sign = s.match.deuceSide === 'deuce' ? 1 : -1;
          desiredX = isCoop
            ? clamp(laneHomeX + inp.x * 0.35, laneMin, laneMax)
            : sign * clamp(1.35 + manualX * sign * 0.38, 0.7, halfW - 0.55);
          desiredZ = COURT.nearBaselineZ;
        } else if (s.phase === 'serveHold' && isCoop && i !== serverSlot) {
          desiredX = laneHomeX;
          desiredZ = 4.2;
        } else if (s.phase === 'tossFlight' || s.phase === 'pointEnd') {
          desiredX = p.x;
          desiredZ = p.z;
        }
        desiredX = clamp(desiredX, isCoop ? laneMin : -halfW - 0.15, isCoop ? laneMax : halfW + 0.15);
        const maxSpeed = s.phase === 'serveHold' ? 4.8 : s.pace === 'pro' ? 7.6 : 8.2;
        move(p, nearMotion[i], desiredX, desiredZ, dt, maxSpeed, 38);
        if (inp.speed < pace.minSwing * 0.48) armed[i] = true;
        if (i === serverSlot) { s.swingArmed = armed[i]; bestSwing = inp; }
      }

      // Solo doubles AI partner holds the net on the OPPOSITE side of the human — never retreats into the player's spot!
      if (s.teamMode === 'solo-doubles') {
        const oppSide = s.nearPlayers[0].x >= 0 ? -1 : 1;
        const chaseNet = incoming && s.activeReceiverSlot === 1 && s.receiveMark;
        const partnerTargetX = chaseNet
          ? clamp(s.receiveMark!.x, -halfW + 0.55, halfW - 0.55)
          : clamp(oppSide * 2.15 + (incoming && s.ballVisible ? s.ball.x * 0.18 : 0), -halfW + 0.55, halfW - 0.55);
        const partnerTargetZ = chaseNet ? clamp(s.receiveMark!.z + 0.3, 3.0, 4.9) : 4.1;
        move(s.nearPlayers[1], nearMotion[1], partnerTargetX, partnerTargetZ, dt, 5.6, 27);
      }
      if (s.teamMode !== 'singles') {
        enforceDoublesSeparation(s.nearPlayers[0], s.nearPlayers[1], halfW);
      }

      // Rivals split Left/Right lanes cleanly so both opponents never stack onto the same spot!
      const aiTrackSpeed = s.pace === 'pro' ? 7.0 : s.pace === 'club' ? 5.6 : 4.5;
      const outgoing = s.phase === 'toOpponent';
      if (s.teamMode === 'singles') {
        s.activeRivalSlot = 0;
      } else if (outgoing) {
        const projX = s.legalLanding ? s.ball.x + s.ball.vx * 0.12 : s.targetX;
        s.activeRivalSlot = projX < 0 ? 0 : 1;
      }
      for (const slot of (s.teamMode === 'singles' ? [0] : [0, 1]) as (0 | 1)[]) {
        const rival = s.farPlayers[slot];
        const isChaser = s.teamMode === 'singles' || slot === s.activeRivalSlot;
        const head = aiHeads?.far[slot]?.current;
        const offsetX = head ? head.x - rival.x : 0;
        const offsetZ = head ? head.z - rival.z : 0.65;
        const laneHomeX = s.teamMode === 'singles' ? 0 : slot === 0 ? -2.05 : 2.05;
        const chaseX = outgoing && isChaser
          ? clamp((s.legalLanding ? s.ball.x + s.ball.vx * 0.12 : s.targetX) - offsetX, -halfW - 0.25, halfW + 0.25)
          : laneHomeX;
        const chaseZ = outgoing && isChaser
          ? clamp((s.legalLanding ? s.ball.z + s.ball.vz * 0.14 : s.targetZ - 1.8) - offsetZ, COURT.farBaselineZ - 1.5, -1.3)
          : slot === 0 ? COURT.farBaselineZ : -4.2;
        if (outgoing || s.phase === 'toBounce' || s.phase === 'toStrike') {
          move(rival, farMotion[slot], chaseX, chaseZ, dt, aiTrackSpeed, 26);
        }
      }
      if (s.teamMode !== 'singles') {
        enforceDoublesSeparation(s.farPlayers[0], s.farPlayers[1], halfW);
      }

      if (s.phase === 'pointEnd') {
        s.phaseTimer -= dt;
        if (s.phaseTimer <= 0 && !s.match.winner) { positionForServe(s); armed.fill(false); }
        return null;
      }

      if (s.phase === 'serveHold') {
        s.phaseTimer -= dt;
        s.serveQuality = 'wait';
        s.serveTiming = 0;
        const playerServing = s.match.server === 'player' && s.match.format !== 'practice';
        if (!playerServing) {
          // Visible, continuous rival toss: ready hold then rise to contact.
          const t = clamp((0.70 - s.phaseTimer) / 0.70,0,1);
          s.ball.y = 1.2 + 1.15 * Math.sin(t*Math.PI/2);
          if (s.phaseTimer <= 0) return launchOpponentShot(s, true);
          return null;
        }
        // Keep ball cradled visibly at the athlete's toss hand & aim service target live as you shift!
        const hSign = (bestSwing?.hand ?? s.hand) === 'left' ? -1 : 1;
        s.ball.x = s.nearPlayers[serverSlot].x - hSign * 0.52;
        s.ball.y = 1.24;
        s.ball.z = COURT.nearBaselineZ - 0.65;
        const diagSign = s.match.deuceSide === 'deuce' ? -1 : 1;
        s.targetX = diagSign * clamp(1.9 + diagSign * (s.nearPlayers[serverSlot].x - (s.match.deuceSide === 'deuce' ? 1.15 : -1.15)) * 0.65, 0.45, COURT.singlesHalfW - 0.45);
        s.targetZ = -COURT.serviceBoxZ * 0.72;

        if (bestSwing && bestSwing.on) {
          if (bestSwing.tossUp || bestSwing.tossLift) {
            s.phase = 'tossFlight';
            s.ballAge = 0;
            s.ball.x = s.nearPlayers[serverSlot].x - hSign * 0.25;
            s.ball.y = 1.38;
            s.ball.z = COURT.nearBaselineZ - 0.52;
            // High juicy ~1.25s hang time so both kids and adults can read & nail the peak!
            s.ball.vy = 6.0;
            s.ball.vx = 0;
            s.ball.vz = 0;
            // Require a fresh stroke after a dominant-hand tossLift so the toss itself cannot trigger the serve hit.
            s.swingArmed = armed[serverSlot] = !bestSwing.tossLift;
            s.lastOutcome = 'SWING AT PEAK!';
            return { kind: 'toss' };
          }
          if (s.swingArmed && bestSwing.speed >= pace.minSwing * 0.9 && contactGate.consume(s.swingId, 'direct-serve')) {
            s.swingArmed = armed[serverSlot] = false;
            s.swingId++;
            return executePlayerHit(s, bestSwing, true);
          }
        }
        return null;
      }

      if (s.phase === 'tossFlight') {
        s.ballAge += dt;
        s.ball.vy -= 9.81 * dt;
        s.ball.y += s.ball.vy * dt;
        // Sweet-spot golden peak window (y 2.0..3.25) -> PERFECT SERVE!
        const peakDist = Math.abs(s.ball.y - 2.75);
        s.serveTiming = clamp(1 - peakDist / 1.4, 0, 1);
        s.serveQuality = s.ballAge >= 0.2 && s.ball.y >= 2.0 && s.ball.y <= 3.25 ? 'perfect' : s.ballAge >= 0.14 ? 'ok' : 'wait';

        if (bestSwing && bestSwing.on && s.swingArmed && bestSwing.speed >= pace.minSwing * 0.85 && s.ballAge >= 0.14) {
          if (contactGate.consume(s.swingId, 'toss-serve')) {
            s.swingArmed = armed[serverSlot] = false;
            s.swingId++;
            return executePlayerHit(s, bestSwing, true);
          }
        }
        if (s.ball.y < 0.82 && s.ball.vy < 0) {
          s.phase = 'serveHold';
          s.serveQuality = 'wait';
          s.serveTiming = 0;
          s.ball.y = 1.18;
          s.ball.vy = 0;
          s.lastOutcome = 'TOSS AGAIN';
        }
        return null;
      }

      // Legal point decisions derive from the actual first ground contact.
      const before = { x: s.ball.x, y: s.ball.y, z: s.ball.z };
      s.ballAge += dt;
      const step = stepBallistics(s.ball, dt, surface.physics, bounds);
      const hitter: Side = s.phase === 'toOpponent' ? 'player' : 'opponent';
      const receiver: Side = hitter === 'player' ? 'opponent' : 'player';
      const failFlight = (reason: string): TennisEvent =>
        s.serveInFlight ? registerFault(s, s.serveInFlight) : scorePoint(s, receiver, reason);
      if (step.hitNet) return failFlight('NET!');
      if (step.landing) {
        const { x, z } = step.landing;
        const far = z < 0;
        const side: Side = far ? 'opponent' : 'player';
        s.lastBounce = { x, z, surface: s.surface };
        if (!s.legalLanding) {
          const legalCourt = side === receiver && Math.abs(x) <= halfW + 0.04 &&
            Math.abs(z) <= COURT.nearBaselineZ + 0.04;
          if (s.serveInFlight) {
            const expected = (s.match.deuceSide === 'deuce' ? 1 : -1) * (hitter === 'player' ? -1 : 1);
            const serviceLegal = legalCourt && Math.abs(x) <= COURT.singlesHalfW + 0.04 &&
              x * expected >= -0.04 && Math.abs(z) <= COURT.serviceBoxZ + 0.04;
            if (!serviceLegal) return registerFault(s, s.serveInFlight);
            s.serveInFlight = null;
          } else if (!legalCourt) return failFlight(Math.abs(x) > halfW ? 'OUT · WIDE' : 'OUT');
          s.legalLanding = true;
          if (hitter === 'player') {
            s.bestRally = Math.max(s.bestRally, s.rallyHits);
            if (s.match.format === 'practice' && !s.flightWasServe && (s.teamMode !== 'solo-doubles' || s.lastPlayerSlot === 0)) s.practiceHits++;
            if (!s.flightWasServe && s.lastShot !== 'power') {
              s.powerCharge = Math.min(3, s.powerCharge + 1);
              s.powerReady = s.powerCharge >= 3;
            }
          } else s.phase = 'toStrike';
          return { kind: 'bounce', side, x, z, surface: s.surface };
        }
        return scorePoint(s, hitter, s.flightWasServe ? 'ACE!' : hitter === 'player' ? 'WINNER!' : 'DOUBLE BOUNCE', s.flightWasServe);
      }

      // Hard court exit only after a legal landing; before that it is the hitter's out.
      const escaped = Math.abs(s.ball.z) > COURT.halfLen + 3.5 || Math.abs(s.ball.x) > halfW + 3.5 ||
        s.ball.y < -1 || s.ballAge > 5;
      if (escaped) return s.legalLanding
        ? scorePoint(s, hitter, s.flightWasServe ? 'ACE!' : hitter === 'player' ? 'WINNER!' : 'MISSED!', s.flightWasServe)
        : failFlight('OUT');

      // One fresh measured stroke per slot. Hold the measured head briefly; never project a ghost swing.
      for (const inp of playersInput) {
        if (!inp.on || inp.slot >= activeHumanSlots) continue;
        if (incoming && armed[inp.slot] && inp.speed >= pace.minSwing && inp.fresh !== false) {
          bufferedSwing[inp.slot] = { inp, ttl: 0.065 };
        }
      }
      if (incoming && !s.serveInFlight && s.ball.z > 0.3) {
        for (const inp of playersInput) {
          const buffer = bufferedSwing[inp.slot];
          if (!inp.on || !buffer || inp.slot >= activeHumanSlots) continue;
          const p = s.nearPlayers[inp.slot];
          // Unit harnesses may supply explicit head coordinates; live runtime always supplies measured rig head.
          const head = inp.racket ?? { x: p.x + inp.hx * 0.95, y: 1.35+inp.hy*0.65+(inp.jumping?0.46:0), z: p.z-0.8 };
          const oldHead = inp.previousRacket ?? head;
          const t = racketContactFraction(before,s.ball,oldHead,head,s.pace);
          if (t !== null && contactGate.consume(s.swingId, 'rally')) {
            contactAt(s.ball,before,t);
            bufferedSwing.fill(null); armed[inp.slot] = false; s.swingId++;
            return executePlayerHit(s, buffer.inp, false);
          }
        }
        if (s.teamMode === 'solo-doubles' && s.activeReceiverSlot === 1 && s.ball.z < 5.4 && Math.hypot(s.ball.x - s.nearPlayers[0].x, s.ball.z - s.nearPlayers[0].z) > 1.8) {
          const p = s.nearPlayers[1];
          const h = aiHeads?.partner ?? {previous:{x:p.x,y:1.15,z:p.z-0.75},current:{x:p.x,y:1.15,z:p.z-0.75}};
          const t = racketContactFraction(before,s.ball,h.previous,h.current,s.pace);
          if (t !== null && contactGate.consume(s.swingId,'partner')) {
            contactAt(s.ball,before,t); s.swingId++;
            return executePlayerHit(s,{slot:1,x:p.x,hx:0,hy:0.2,vx:-p.x*0.4,vy:0.5,speed:2.2,jumping:false,tossUp:false,aimBias:-p.x*0.15,on:true},false);
          }
        }
      }
      if (hitter === 'player' && s.legalLanding && s.ball.z < -0.3) {
        for (const slot of (s.teamMode === 'singles' ? [0] : [0,1]) as (0|1)[]) {
          const rival = s.farPlayers[slot];
          const virtual = {x:rival.x,y:1.10,z:rival.z+0.65};
          const h = aiHeads?.far[slot] ?? {previous:virtual,current:virtual};
          const t = racketContactFraction(before,s.ball,h.previous,h.current,s.pace === 'pro' ? 'club' : 'chill');
          if (t !== null) { contactAt(s.ball,before,t); return launchOpponentShot(s, false, slot); }
        }
      }
      return null;
    },
  };

  function registerFault(s: TennisState, server: Side): TennisEvent {
    s.match.faults++;
    if (s.match.faults >= 2) {
      if (server === 'player') s.doubleFaults++;
      scorePoint(s, server === 'player' ? 'opponent' : 'player', 'DOUBLE FAULT');
      return { kind: 'fault', number: 2, doubleFault: true };
    }
    positionForServe(s);
    armed.fill(false);
    s.lastOutcome = 'FAULT · 2ND SERVE';
    return { kind: 'fault', number: 1, doubleFault: false };
  }

  function executePlayerHit(s: TennisState, inp: PlayerSwingInput, isServe: boolean): TennisEvent {
    const pace = paceProfile(s.pace);
    const halfW = activeHalfWidth(s.teamMode);

    // Direction-first wing detection (+X = screen-right):
    // Right-hander: swinging right-to-left (pullSign <= -0.55) = FOREHAND, left-to-right (>= 0.55) = BACKHAND.
    // Pure forward depth punch uses which side of the torso the hand swung from.
    const handSign = (inp.hand ?? s.hand) === 'left' ? -1 : 1;
    const domSide = inp.hx * handSign;
    const pullSign = inp.vx * handSign;
    const wing: Wing =
      pullSign <= -0.55 ? 'forehand' : pullSign >= 0.55 ? 'backhand' : domSide >= 0 ? 'forehand' : 'backhand';

    // Continuous swing-speed -> power [0..1] across real 3D camera stroke speeds!
    const perfectServe = isServe && s.serveQuality === 'perfect';
    const power = clamp((inp.speed - pace.minSwing) / (pace.minSwing * 4.2) + (perfectServe ? 0.28 : 0), 0, 1);
    const powered = !isServe && s.powerReady && power >= 0.25;
    s.serveQuality = 'wait';
    s.serveTiming = 0;

    let shot: ShotKind = isServe
      ? 'serve'
      : powered
        ? 'power'
        : inp.jumping && s.ball.y >= 1.45
          ? 'smash'
          : power <= 0.16 && inp.vy <= -0.15
            ? 'drop'
            : inp.vy >= 1.35
              ? 'topspin'
              : inp.vy <= -1.1
                ? 'slice'
                : inp.hy >= 0.68 && inp.vy > 0.35
                  ? 'lob'
                  : 'flat';

    // TRUE DIRECTIONAL AIM across the full court:
    // Swinging right-to-left (vx < 0) sends the ball LEFT (cross-court for righties).
    // Swinging left-to-right (vx > 0) sends the ball RIGHT (down-the-line / inside-out for righties).
    const velAim = inp.speed > 0.3 ? clamp(inp.vx / 4.0, -1, 1) : 0;
    const timingBias = isServe ? 0 : clamp((COURT.strikeZ - s.ball.z) / 3.8, -0.35, 0.35) * -handSign * 0.45;
    const aim = clamp(velAim * 0.62 + inp.aimBias * 0.26 + inp.hx * 0.16 + timingBias, -1, 1);
    const dirLabel = aim < -0.26 ? 'LEFT' : aim > 0.26 ? 'RIGHT' : 'CENTER';

    // Full court width unlocked on Club & Pro so angled swings genuinely create winners!
    const widthFrac = s.pace === 'pro' ? 0.94 : s.pace === 'club' ? 0.88 : 0.72;
    const targetX = isServe
      ? (s.match.deuceSide === 'deuce' ? -1 : 1) * clamp(Math.abs(s.targetX + aim * 0.85), 0.35, COURT.singlesHalfW - 0.35)
      : aim * halfW * widthFrac;

    // Depth scales directly with swing power (soft touch = short, hard whip = deep baseline drive!).
    const targetZ = isServe
      ? -COURT.serviceBoxZ * (0.6 + power * 0.34)
      : shot === 'drop'
        ? -3.4
        : shot === 'lob'
          ? COURT.farBaselineZ + 0.8
          : -(4.8 + power * 5.2) + (shot === 'slice' ? 1.1 : 0);

    // Ball speed & flight time scale continuously with swing speed!
    const powerSpeedMult = 0.78 + power * 0.68; // 0.78× gentle tap -> 1.46× blistering whip!
    const shotMult = shot === 'power' ? 1.24 : shot === 'smash' ? 1.28 : shot === 'serve' ? 1.16 : shot === 'drop' ? 0.68 : shot === 'slice' ? 0.9 : 1.0;
    const baseTime = isServe ? 1.04 : shot === 'lob' ? 1.65 : shot === 'drop' ? 1.40 : 1.35;
    const duration = clamp(baseTime / (pace.ballSpeed * powerSpeedMult * shotMult), 0.44, 1.65);
    const spinY = shot === 'topspin' ? 3.2 + power * 1.4 : shot === 'slice' || shot === 'drop' ? -2.4 : shot === 'power' ? 2.6 : 0.7 + power * 0.9;
    const spinX = inp.vx * (s.pace === 'pro' ? 0.24 : 0.14);
    // No relocating a live ball on contact. Direct serves are an explicit arcade assist.
    const origin = { x: s.ball.x, y: s.ball.y, z: s.ball.z };
    s.ball = solveTennisFlight(origin,targetX,targetZ,duration,spinY,spinX,s.surface,s.teamMode,
      !pace.forgivingNet && !isServe && inp.vy < -0.75);
    const kmh = Math.round(Math.hypot(s.ball.vx,s.ball.vy,s.ball.vz)*3.6);
    s.serveInFlight = isServe ? 'player' : null;
    s.lastPlayerSlot = inp.slot;
    s.flightWasServe = isServe;
    s.legalLanding = false;
    s.targetX = targetX;
    s.targetZ = targetZ;
    s.phase = 'toOpponent';
    s.ballAge = 0;
    s.ballVisible = true;
    s.rallyHits++;

    s.lastShot = shot;
    s.lastWing = wing;
    s.lastShotPower = power;
    s.lastShotKmh = kmh;
    s.lastShotAim = aim;
    s.lastShotDirLabel = dirLabel;

    // Kick off full 0.62s swing animation with wing, shot type, and real power!
    const pPose = s.nearPlayers[inp.slot];
    pPose.swing = 1;
    pPose.swingWing = wing;
    pPose.swingShot = shot;
    pPose.swingPower = Math.max(0.35, power);

    if (powered) {
      s.powerReady = false;
      s.powerCharge = 0;
      s.lastOutcome = `POWER · ${kmh} KM/H`;
    } else if (!isServe) {
      const tag = shot === 'smash' ? 'SMASH' : shot === 'drop' ? 'DROP' : shot === 'slice' ? 'SLICE' : shot === 'topspin' ? 'TOPSPIN' : wing.toUpperCase();
      s.lastOutcome = `${tag} · ${kmh} KM/H`;
    } else {
      s.lastOutcome = perfectServe ? `PERFECT SERVE · ${kmh}` : inp.jumping ? `JUMP SERVE · ${kmh}` : `SERVE · ${kmh} KM/H`;
    }

    return {
      kind: 'hit',
      side: 'player',
      shot,
      wing,
      powered,
      power,
      kmh,
      aim,
      dirLabel,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      slot: inp.slot,
    };
  }
}
