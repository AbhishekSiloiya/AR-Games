import { createSweptContactGate } from '../shared/sport-contract.ts';
import { solveCourtLaunch, stepBallistics, type BallisticState, type CourtBounds } from '../../sport-physics.ts';
import {
  paceProfile,
  type Handedness,
  type TennisMatchFormat,
  type TennisPace,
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

export type PlayerSwingInput = {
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
  if (m.inTiebreak) {
    if (p === 0 && o === 0) return m.tiebreakTarget === 10 ? 'SUPER TIEBREAK' : 'TIEBREAK';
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
  const gamesPerSet = format === 'quick' ? 4 : 6;
  return {
    format,
    targetSetsToWin,
    gamesPerSet,
    finalSetSuperTiebreak,
    points: [0, 0],
    games: [0, 0],
    sets: [],
    setsWon: [0, 0],
    inTiebreak: false,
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
      m.points = [0, 0];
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
    ? winner === 'player' ? 'GAME, SET & MATCH!' : 'MATCH TO RIVAL'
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
  };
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
}): TennisState {
  const match = createMatchScore(opts.format, opts.finalSetSuperTiebreak ?? true);
  const doubles = opts.teamMode !== 'singles';
  return {
    surface: opts.surface,
    pace: opts.pace,
    hand: opts.hand,
    teamMode: opts.teamMode,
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
    lastShot: 'serve',
    lastWing: '',
    lastShotPower: 0.5,
    lastShotKmh: 0,
    lastShotAim: 0,
    lastShotDirLabel: 'CENTER',
    serveQuality: 'wait',
    serveTiming: 0,
    lastOutcome: 'SERVE READY',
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

export function createTennisController(initial: TennisState) {
  const contactGate = createSweptContactGate();
  let bufferedSwing: { inp: PlayerSwingInput; ttl: number } | null = null;
  let lastRivalAim = 0;

  const positionForServe = (s: TennisState) => {
    const sign = s.match.deuceSide === 'deuce' ? 1 : -1;
    const isPlayerServing = s.match.server === 'player' || s.match.format === 'practice';
    s.serveCourt = s.match.deuceSide;
    s.rallyHits = 0;
    s.ballAge = 0;
    s.lastBounce = null;
    bufferedSwing = null;
    contactGate.reset();
    s.ball.bouncesNear = 0;
    s.ball.bouncesFar = 0;
    s.ball.netHit = false;
    s.ball.spinX = 0;
    s.ball.spinY = 0;
    s.ballVisible = true;
    if (isPlayerServing) {
      s.phase = 'serveHold';
      s.phaseTimer = 0.25;
      s.ball.x = sign * 0.85;
      s.ball.y = 1.05;
      s.ball.z = COURT.nearBaselineZ - 0.55;
      s.targetX = -sign * 2.15;
      s.targetZ = -COURT.serviceBoxZ * 0.72;
      s.nearPlayers[0].x = sign * 1.35;
      s.nearPlayers[0].z = COURT.nearBaselineZ;
      s.farPlayers[0].x = -sign * 2.1;
      s.farPlayers[0].z = COURT.farBaselineZ + 0.4;
      s.lastOutcome = s.match.faults === 1 ? 'SECOND SERVE' : 'TOSS TO SERVE';
    } else {
      s.phase = 'serveHold';
      s.phaseTimer = 1.05;
      s.ball.x = -sign * 1.5;
      s.ball.y = 1.2;
      s.ball.z = COURT.farBaselineZ + 0.55;
      s.targetX = sign * 2.1;
      s.targetZ = COURT.serviceBoxZ * 0.72;
      s.farPlayers[0].x = -sign * 1.5;
      s.farPlayers[0].z = COURT.farBaselineZ;
      s.lastOutcome = 'RIVAL SERVING';
    }
  };

  const scorePoint = (s: TennisState, winner: Side, reason: string, ace = false): TennisEvent => {
    const res = awardTennisPoint(s.match, winner);
    if (ace && winner === 'player') s.aces++;
    if ((reason === 'WINNER!' || reason === 'PASSING SHOT!') && winner === 'player') s.winners++;
    s.lastOutcome = res.matchWon ? res.call : reason;
    s.phase = 'pointEnd';
    s.phaseTimer = res.matchWon ? 2.0 : res.setWon ? 1.5 : 1.15;
    s.ballVisible = false;
    s.powerReady = false;
    s.powerCharge = 0;
    bufferedSwing = null;
    return { kind: 'point', winner, reason, call: res.call, ace, setWon: res.setWon, matchWon: res.matchWon };
  };

  const launchOpponentShot = (s: TennisState, isServe: boolean): TennisEvent => {
    const surface = TENNIS_SURFACES[s.surface];
    const pace = paceProfile(s.pace);
    const halfW = activeHalfWidth(s.teamMode);
    // Aim variably away from center so players actually move across the court & read angles!
    const spread = s.pace === 'pro' ? 0.82 : s.pace === 'club' ? 0.62 : 0.36;
    const rawPick = Math.sin(s.rallyHits * 2.17 + s.match.points[0] * 1.7 + s.match.points[1] * 2.9);
    const flip = Math.abs(rawPick - lastRivalAim) < 0.35 ? -rawPick : rawPick;
    lastRivalAim = flip;
    const tx = isServe
      ? (s.match.deuceSide === 'deuce' ? 1 : -1) * (1.2 + Math.abs(flip) * 2.0)
      : flip * halfW * spread;
    const tz = isServe
      ? COURT.serviceBoxZ * (0.66 + Math.abs(flip) * 0.24)
      : COURT.nearBaselineZ - (1.7 + Math.abs(rawPick) * 2.3);
    const duration = (isServe ? 0.78 : 1.18) / pace.ballSpeed;
    const spinY = s.pace === 'pro' ? 2.6 : s.pace === 'club' ? 1.1 : 0.3;
    const origin = { x: s.farPlayers[0].x, y: isServe ? 2.35 : 1.25, z: COURT.farBaselineZ + 0.5 };
    s.ball = solveCourtLaunch({
      from: origin,
      targetX: tx,
      targetZ: tz,
      farZ: COURT.nearBaselineZ + 0.6,
      duration,
      spinY,
      spinX: (s.farPlayers[0].x - tx) * (s.pace === 'pro' ? 0.14 : 0.04),
      nearBounce: false,
      profile: surface.physics,
      court: { ...courtBounds(s.teamMode), netZ: COURT.netZ },
      forgiveNet: true,
      paddleVy: 0,
    });
    s.ball.vz = Math.abs(s.ball.vz);
    s.ball.bouncesNear = 0;
    s.ball.bouncesFar = 0;
    s.ball.netHit = false;
    s.targetX = tx;
    s.targetZ = tz;
    s.phase = 'toBounce';
    s.ballAge = 0;
    s.ballVisible = true;
    s.farPlayers[0].swing = 1;
    s.farPlayers[0].swingWing = tx < s.farPlayers[0].x ? 'forehand' : 'backhand';
    s.farPlayers[0].swingShot = isServe ? 'serve' : 'flat';
    s.farPlayers[0].swingPower = isServe ? 0.85 : s.pace === 'pro' ? 0.78 : 0.55;
    contactGate.reset();
    return { kind: 'serve', side: 'opponent', x: origin.x, y: origin.y, z: origin.z };
  };

  positionForServe(initial);

  return {
    contactGate,
    positionForServe,
    step(s: TennisState, dt: number, playersInput: readonly PlayerSwingInput[]): TennisEvent | null {
      if (dt <= 0 || s.match.winner) return null;
      const surface = TENNIS_SURFACES[s.surface];
      const pace = paceProfile(s.pace);
      const halfW = activeHalfWidth(s.teamMode);
      const bounds = courtBounds(s.teamMode);

      // Decay full 0.62s cinematic swing arc cleanly (no more 0.26s "tap tap"!).
      const decay = dt / SWING_DURATION;
      for (const p of s.nearPlayers) p.swing = Math.max(0, p.swing - decay);
      for (const p of s.farPlayers) p.swing = Math.max(0, p.swing - decay);
      if (bufferedSwing) {
        bufferedSwing.ttl -= dt;
        if (bufferedSwing.ttl <= 0) bufferedSwing = null;
      }

      // Update near human athlete positions using Wii-Sports hybrid footwork + smooth athletic stride!
      const activeHumanSlots = s.teamMode === 'coop-doubles' ? 2 : 1;
      const incoming = s.phase === 'toBounce' || s.phase === 'toStrike';
      const assistFrac = s.pace === 'chill' ? 0.72 : s.pace === 'club' ? 0.52 : 0.28;
      let bestSwing: PlayerSwingInput | null = null;
      for (let i = 0; i < activeHumanSlots; i++) {
        const inp = playersInput[i];
        if (!inp || !inp.on) continue;
        const manualX = clamp(inp.x, -halfW - 0.6, halfW + 0.6);
        let desiredX = manualX;
        if (incoming && i === 0) {
          // Hybrid footwork: auto-assist tracks ball line so small living rooms stay fun,
          // while leaning/stepping left-right adjusts court angle & forehand/backhand setup!
          const ballLineX = clamp(s.ball.x * 0.65 + s.targetX * 0.35, -halfW + 0.3, halfW - 0.3);
          desiredX = clamp(ballLineX * assistFrac + manualX * (1 - assistFrac), -halfW - 0.6, halfW + 0.6);
        } else if (s.phase === 'serveHold' && i === 0) {
          // Full manual baseline sliding on serve so players aim wide vs down-the-T cleanly!
          desiredX = clamp(manualX * 0.75 + (s.match.deuceSide === 'deuce' ? 1.15 : -1.15), -halfW + 0.65, halfW - 0.65);
        }
        const curX = s.nearPlayers[i].x;
        const maxStep = (s.phase === 'serveHold' ? 6.5 : 10.5) * dt;
        s.nearPlayers[i].x = curX + clamp((desiredX - curX) * Math.min(1, dt * 10.5), -maxStep, maxStep);
        if (inp.speed < pace.minSwing * 0.48) s.swingArmed = true;
        if (!bestSwing || inp.speed > bestSwing.speed) bestSwing = inp;
      }

      // AI partner movement for solo doubles.
      if (s.teamMode === 'solo-doubles') {
        const partnerTarget = clamp(-s.nearPlayers[0].x * 0.55 + s.ball.x * 0.35, -halfW + 0.7, halfW - 0.7);
        s.nearPlayers[1].x += (partnerTarget - s.nearPlayers[1].x) * Math.min(1, dt * 4.8);
      }

      // Rival AI movement: realistically chased based on ball speed & angle so hard angled shots win points!
      const aiTrackSpeed = s.pace === 'pro' ? 6.0 : s.pace === 'club' ? 4.35 : 2.95;
      const rivalTarget = s.phase === 'toOpponent' ? clamp(s.targetX, -halfW + 0.5, halfW - 0.5) : 0;
      const maxAiStep = aiTrackSpeed * dt;
      const rDiff = rivalTarget - s.farPlayers[0].x;
      s.farPlayers[0].x += clamp(rDiff, -maxAiStep, maxAiStep);
      if (s.teamMode !== 'singles') {
        const r2Target = clamp(-s.farPlayers[0].x * 0.55 + s.ball.x * 0.35, -halfW + 0.6, halfW - 0.6);
        s.farPlayers[1].x += (r2Target - s.farPlayers[1].x) * Math.min(1, dt * 3.8);
      }

      if (s.phase === 'pointEnd') {
        s.phaseTimer -= dt;
        if (s.phaseTimer <= 0 && !s.match.winner) positionForServe(s);
        return null;
      }

      if (s.phase === 'serveHold') {
        s.phaseTimer -= dt;
        s.serveQuality = 'wait';
        s.serveTiming = 0;
        const playerServing = s.match.server === 'player' || s.match.format === 'practice';
        if (!playerServing) {
          if (s.phaseTimer <= 0) return launchOpponentShot(s, true);
          return null;
        }
        // Keep ball cradled visibly at the athlete's toss hand & aim service target live as you shift!
        const hSign = s.hand === 'left' ? -1 : 1;
        s.ball.x = s.nearPlayers[0].x - hSign * 0.52;
        s.ball.y = 1.24;
        s.ball.z = COURT.nearBaselineZ - 0.65;
        const diagSign = s.match.deuceSide === 'deuce' ? -1 : 1;
        s.targetX = clamp(diagSign * 1.9 + (s.nearPlayers[0].x - (s.match.deuceSide === 'deuce' ? 1.15 : -1.15)) * 0.65, -halfW * 0.82, halfW * 0.82);
        s.targetZ = -COURT.serviceBoxZ * 0.72;

        if (bestSwing && bestSwing.on) {
          if (bestSwing.tossUp || bestSwing.tossLift) {
            s.phase = 'tossFlight';
            s.ballAge = 0;
            s.ball.x = s.nearPlayers[0].x - hSign * 0.25;
            s.ball.y = 1.38;
            s.ball.z = COURT.nearBaselineZ - 0.52;
            // High juicy ~1.25s hang time so both kids and adults can read & nail the peak!
            s.ball.vy = 6.0;
            s.ball.vx = 0;
            s.ball.vz = 0;
            // Require a fresh stroke after a dominant-hand tossLift so the toss itself cannot trigger the serve hit.
            s.swingArmed = !bestSwing.tossLift;
            s.lastOutcome = 'SWING AT PEAK!';
            return { kind: 'toss' };
          }
          if (s.swingArmed && bestSwing.speed >= pace.minSwing * 0.9 && contactGate.consume(s.swingId, 'direct-serve')) {
            s.swingArmed = false;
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
            s.swingArmed = false;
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

      // Live ball flight using shared physics engine.
      s.ballAge += dt;
      const step = stepBallistics(s.ball, dt, surface.physics, bounds);

      if (step.hitNet) {
        if (s.phase === 'toOpponent' && s.rallyHits === 1) return registerFault(s);
        if (s.match.format === 'practice') {
          positionForServe(s);
          return { kind: 'net', x: s.ball.x, y: s.ball.y };
        }
        const netWinner: Side = s.phase === 'toOpponent' ? 'opponent' : 'player';
        scorePoint(s, netWinner, 'NET!');
        return { kind: 'net', x: s.ball.x, y: s.ball.y };
      }

      if (step.bouncedNear) {
        s.lastBounce = { x: s.ball.x, z: s.ball.z, surface: s.surface };
        if (s.phase === 'toBounce') s.phase = 'toStrike';
        else if (s.phase === 'toStrike' && s.ball.bouncesNear >= 2) {
          if (s.match.format === 'practice') {
            positionForServe(s);
            return null;
          }
          return scorePoint(s, 'opponent', 'DOUBLE BOUNCE');
        }
        return { kind: 'bounce', side: 'player', x: s.ball.x, z: s.ball.z, surface: s.surface };
      }

      if (step.bouncedFar) {
        s.lastBounce = { x: s.ball.x, z: s.ball.z, surface: s.surface };
        if (s.phase === 'toOpponent') {
          const isWide = Math.abs(s.ball.x) > halfW + 0.14;
          const isLong = s.ball.z < COURT.farBaselineZ - 0.18;
          if (!pace.forgivingNet && s.pace === 'pro' && (isWide || isLong)) {
            return scorePoint(s, 'opponent', isWide ? 'OUT · WIDE' : 'OUT · LONG');
          }
          const distToBall = Math.abs(s.farPlayers[0].x - s.ball.x);
          const aiReach = (s.pace === 'pro' ? 3.1 : s.pace === 'club' ? 2.85 : 2.5) - s.lastShotPower * 0.65;
          if (distToBall > aiReach) {
            const label = s.rallyHits === 1 ? 'ACE!' : Math.abs(s.ball.x) > halfW * 0.6 ? 'PASSING SHOT!' : 'WINNER!';
            return scorePoint(s, 'player', label, s.rallyHits === 1);
          }
          return { kind: 'bounce', side: 'opponent', x: s.ball.x, z: s.ball.z, surface: s.surface };
        }
      }

      // Latch a player swing briefly (130ms input buffer) so swinging right as the ball drops connects cleanly!
      if (bestSwing && bestSwing.on && s.swingArmed && bestSwing.speed >= pace.minSwing) {
        bufferedSwing = { inp: bestSwing, ttl: 0.13 };
        s.swingArmed = false;
      }

      // Check player return contact (generous Wii-Sports sweet spot window + real ball position).
      if (s.phase === 'toStrike' || (s.phase === 'toBounce' && s.ball.z >= COURT.netZ + 3.2 && s.ball.y > 0.45)) {
        const activeSwing =
          bestSwing && bestSwing.on && bestSwing.speed >= pace.minSwing && bufferedSwing
            ? bufferedSwing.inp
            : bufferedSwing?.inp ?? null;
        if (activeSwing && activeSwing.on) {
          const distX = Math.abs(s.nearPlayers[activeSwing.slot].x - s.ball.x);
          const distZ = Math.abs(s.ball.z - COURT.strikeZ);
          const reachX = s.pace === 'pro' ? 3.0 : s.pace === 'club' ? 4.0 : 5.0;
          const reachZ = s.pace === 'pro' ? 3.8 : 4.6;
          if (distX <= reachX && distZ <= reachZ && contactGate.consume(s.swingId, `rally-${s.rallyHits}`)) {
            bufferedSwing = null;
            s.swingId++;
            return executePlayerHit(s, activeSwing, false);
          }
        }
      }

      // Solo doubles AI partner cleanly volleys/returns near-net balls on its side.
      if (s.teamMode === 'solo-doubles' && s.phase === 'toStrike' && s.ball.z < COURT.strikeZ - 2.2) {
        if (Math.abs(s.nearPlayers[1].x - s.ball.x) < 1.9 && contactGate.consume(s.swingId, `partner-${s.rallyHits}`)) {
          s.swingId++;
          return executePlayerHit(
            s,
            { slot: 1, x: s.nearPlayers[1].x, hx: -Math.sign(s.nearPlayers[1].x) * 0.25, hy: 0.2, vx: -s.nearPlayers[1].x * 0.4, vy: 0.5, speed: 2.2, jumping: false, tossUp: false, aimBias: -s.nearPlayers[1].x * 0.15, on: true },
            false,
          );
        }
      }

      // Rival returns ball after it arrives at the far baseline area.
      if (s.phase === 'toOpponent' && s.ball.z <= COURT.farBaselineZ + 1.5) {
        const dist = Math.abs(s.farPlayers[0].x - s.ball.x);
        const reach = (s.pace === 'pro' ? 3.3 : s.pace === 'club' ? 3.0 : 2.7) - s.lastShotPower * 0.5;
        if (dist > reach || (s.lastShot === 'power' && dist > 1.85)) {
          return scorePoint(s, 'player', s.rallyHits === 1 ? 'ACE!' : 'WINNER!', s.rallyHits === 1);
        }
        return launchOpponentShot(s, false);
      }

      // Ball sailed past near baseline unhit.
      if ((s.phase === 'toBounce' || s.phase === 'toStrike') && (s.ball.z > COURT.nearBaselineZ + 2.6 || step.outOfBounds)) {
        if (s.match.format === 'practice') {
          positionForServe(s);
          return null;
        }
        return scorePoint(s, 'opponent', 'MISSED!');
      }

      return null;
    },
  };

  function registerFault(s: TennisState): TennisEvent {
    s.match.faults++;
    if (s.match.faults >= 2) {
      s.doubleFaults++;
      scorePoint(s, 'opponent', 'DOUBLE FAULT');
      return { kind: 'fault', number: 2, doubleFault: true };
    }
    positionForServe(s);
    s.lastOutcome = 'FAULT · 2ND SERVE';
    return { kind: 'fault', number: 1, doubleFault: false };
  }

  function executePlayerHit(s: TennisState, inp: PlayerSwingInput, isServe: boolean): TennisEvent {
    const surface = TENNIS_SURFACES[s.surface];
    const pace = paceProfile(s.pace);
    const halfW = activeHalfWidth(s.teamMode);

    // Direction-first wing detection (+X = screen-right):
    // Right-hander: swinging right-to-left (pullSign <= -0.55) = FOREHAND, left-to-right (>= 0.55) = BACKHAND.
    // Pure forward depth punch uses which side of the torso the hand swung from.
    const handSign = s.hand === 'left' ? -1 : 1;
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
      ? clamp(s.targetX + aim * 0.85, -halfW * 0.82, halfW * 0.82)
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
    const baseTime = isServe ? 0.82 : shot === 'lob' ? 1.48 : shot === 'drop' ? 1.28 : 1.16;
    const duration = clamp(baseTime / (pace.ballSpeed * powerSpeedMult * shotMult), 0.44, 1.65);
    const kmh = Math.round(clamp((isServe ? 102 : 66) + power * (isServe ? 86 : 74) + (powered ? 24 : 0) + (shot === 'smash' ? 28 : 0) + (s.pace === 'pro' ? 14 : 0), 54, 212));

    const spinY = shot === 'topspin' ? 3.2 + power * 1.4 : shot === 'slice' || shot === 'drop' ? -2.4 : shot === 'power' ? 2.6 : 0.7 + power * 0.9;
    const spinX = inp.vx * (s.pace === 'pro' ? 0.24 : 0.14);

    // Contact happens near the ball's actual X/Z (blended gently toward player's strike zone) — no weird teleport!
    const origin = {
      x: isServe ? s.nearPlayers[inp.slot].x + handSign * 0.3 : s.ball.x * 0.65 + s.nearPlayers[inp.slot].x * 0.35,
      y: isServe ? (inp.jumping ? 2.55 : 2.25) : Math.max(0.82, Math.min(2.3, s.ball.y)),
      z: isServe ? COURT.strikeZ - 0.3 : clamp(s.ball.z, COURT.strikeZ - 2.6, COURT.nearBaselineZ + 0.6),
    };
    s.ball = solveCourtLaunch({
      from: origin,
      targetX,
      targetZ,
      farZ: COURT.farBaselineZ - 0.4,
      duration,
      spinY,
      spinX,
      nearBounce: false,
      profile: surface.physics,
      court: courtBounds(s.teamMode),
      forgiveNet: pace.forgivingNet || shot === 'lob' || shot === 'drop',
      paddleVy: inp.vy,
    });
    s.ball.vz = -Math.abs(s.ball.vz);
    s.ball.bouncesNear = 0;
    s.ball.bouncesFar = 0;
    s.ball.netHit = false;
    s.targetX = targetX;
    s.targetZ = targetZ;
    s.phase = 'toOpponent';
    s.ballAge = 0;
    s.ballVisible = true;
    s.rallyHits++;
    s.bestRally = Math.max(s.bestRally, s.rallyHits);
    if (s.match.format === 'practice') s.practiceHits++;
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
      s.powerCharge = Math.min(3, s.powerCharge + 1);
      if (s.powerCharge >= 3) s.powerReady = true;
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
