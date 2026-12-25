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
export type ShotKind = 'serve' | 'flat' | 'topspin' | 'slice' | 'lob' | 'smash' | 'power';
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

export type PlayerSwingInput = {
  /** Player lane index: 0 = P1, 1 = P2 (doubles). */
  slot: 0 | 1;
  /** World X position of the athlete on court. */
  x: number;
  /** Normalized hand swing vector & speed. */
  hx: number;
  hy: number;
  vx: number;
  vy: number;
  speed: number;
  /** Whether the athlete is jumping (overhead / jump serve). */
  jumping: boolean;
  /** Whether the off-hand tossed the ball upward. */
  tossUp: boolean;
  /** Shoulder-turn aim bias [-1..1] (+1 aims right). */
  aimBias: number;
  on: boolean;
};

export type SetScore = { player: number; opponent: number; tbPlayer?: number; tbOpponent?: number };

export type TennisMatchScore = {
  format: TennisMatchFormat;
  targetSetsToWin: number;
  gamesPerSet: number;
  finalSetSuperTiebreak: boolean;
  points: [number, number]; // raw point count inside current game or tiebreak
  games: [number, number]; // games in current set
  sets: SetScore[];
  setsWon: [number, number];
  inTiebreak: boolean;
  tiebreakTarget: number;
  server: Side;
  serverSlot: 0 | 1; // rotates across doubles partners
  deuceSide: 'deuce' | 'ad';
  faults: number;
  winner: Side | null;
  lastCall: string;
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
  lastOutcome: string;
  /** Athlete positions (world X, Z) for rendering near/far characters. */
  nearPlayers: [{ x: number; z: number; swing: number }, { x: number; z: number; swing: number }];
  farPlayers: [{ x: number; z: number; swing: number }, { x: number; z: number; swing: number }];
  /** AI swing timers & targets. */
  rivalTargetX: number;
  rivalReturnTimer: number;
  lastBounce: { x: number; z: number; surface: TennisSurfaceId } | null;
  /** Once-only contact guard per swing. */
  swingId: number;
  swingArmed: boolean;
  /** Practice stats. */
  practiceHits: number;
};

export type TennisEvent =
  | { kind: 'toss' }
  | { kind: 'serve'; side: Side; fault?: boolean; x: number; y: number; z: number }
  | { kind: 'bounce'; side: Side; x: number; z: number; surface: TennisSurfaceId }
  | { kind: 'hit'; side: Side; shot: ShotKind; wing: Wing; powered: boolean; x: number; y: number; z: number; slot: 0 | 1 }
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
    const setPoint =
      m.inTiebreak ||
      (gamesIfWon >= m.gamesPerSet && gamesIfWon - m.games[other] >= 2);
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
    // Tiebreak serve switches after point 1, then every 2 points.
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

      // Check set win or tiebreak trigger.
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
    lastOutcome: 'SERVE READY',
    nearPlayers: doubles
      ? [{ x: 1.6, z: COURT.nearBaselineZ, swing: 0 }, { x: -1.8, z: 4.1, swing: 0 }]
      : [{ x: 1.1, z: COURT.nearBaselineZ, swing: 0 }, { x: 0, z: 0, swing: 0 }],
    farPlayers: doubles
      ? [{ x: -1.8, z: COURT.farBaselineZ, swing: 0 }, { x: 1.8, z: -4.1, swing: 0 }]
      : [{ x: 0, z: COURT.farBaselineZ, swing: 0 }, { x: 0, z: 0, swing: 0 }],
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

  const positionForServe = (s: TennisState) => {
    const sign = s.match.deuceSide === 'deuce' ? 1 : -1;
    const isPlayerServing = s.match.server === 'player' || s.match.format === 'practice';
    s.serveCourt = s.match.deuceSide;
    s.rallyHits = 0;
    s.ballAge = 0;
    s.lastBounce = null;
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
      s.ball.x = sign * 1.45;
      s.ball.y = 1.18;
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
    if (reason === 'WINNER!' && winner === 'player') s.winners++;
    s.lastOutcome = res.matchWon ? res.call : reason;
    s.phase = 'pointEnd';
    s.phaseTimer = res.matchWon ? 2.0 : res.setWon ? 1.5 : 1.15;
    s.ballVisible = false;
    s.powerReady = false;
    s.powerCharge = 0;
    return { kind: 'point', winner, reason, call: res.call, ace, setWon: res.setWon, matchWon: res.matchWon };
  };

  const launchOpponentShot = (s: TennisState, isServe: boolean): TennisEvent => {
    const surface = TENNIS_SURFACES[s.surface];
    const pace = paceProfile(s.pace);
    const halfW = activeHalfWidth(s.teamMode);
    const lanePick = (Math.sin(s.rallyHits * 2.3 + s.match.points[0] + s.match.points[1]) + 1) * 0.5;
    const tx = isServe
      ? (s.match.deuceSide === 'deuce' ? 1 : -1) * (1.1 + lanePick * 2.1)
      : (lanePick * 2 - 1) * (halfW * (s.pace === 'pro' ? 0.84 : s.pace === 'club' ? 0.68 : 0.42));
    const tz = isServe ? COURT.serviceBoxZ * (0.68 + lanePick * 0.24) : COURT.nearBaselineZ - (1.8 + lanePick * 2.1);
    const duration = (isServe ? 0.72 : 1.15) / pace.ballSpeed;
    const spinY = s.pace === 'pro' ? 2.8 : s.pace === 'club' ? 1.2 : 0.3;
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
    s.ball.vz = Math.abs(s.ball.vz); // Moving toward near side (+Z)
    s.ball.bouncesNear = 0;
    s.ball.bouncesFar = 0;
    s.ball.netHit = false;
    s.targetX = tx;
    s.targetZ = tz;
    s.phase = 'toBounce';
    s.ballAge = 0;
    s.ballVisible = true;
    s.farPlayers[0].swing = 1;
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

      // Decay visual swing timers.
      for (const p of s.nearPlayers) p.swing = Math.max(0, p.swing - dt * 3.8);
      for (const p of s.farPlayers) p.swing = Math.max(0, p.swing - dt * 3.8);

      // Update near human athlete positions & check swing re-arm.
      const activeHumanSlots = s.teamMode === 'coop-doubles' ? 2 : 1;
      let bestSwing: PlayerSwingInput | null = null;
      for (let i = 0; i < activeHumanSlots; i++) {
        const inp = playersInput[i];
        if (!inp || !inp.on) continue;
        s.nearPlayers[i].x = clamp(inp.x, -halfW - 0.8, halfW + 0.8);
        if (inp.speed < pace.minSwing * 0.42) s.swingArmed = true;
        if (!bestSwing || inp.speed > bestSwing.speed) bestSwing = inp;
      }

      // AI partner movement for solo doubles.
      if (s.teamMode === 'solo-doubles') {
        const partnerTarget = clamp(-s.nearPlayers[0].x * 0.55 + (s.ball.x * 0.35), -halfW + 0.7, halfW - 0.7);
        s.nearPlayers[1].x += (partnerTarget - s.nearPlayers[1].x) * Math.min(1, dt * 4.5);
      }

      // Rival AI movement.
      const aiTrackSpeed = (s.pace === 'pro' ? 6.2 : s.pace === 'club' ? 4.4 : 2.9);
      const rivalTarget = s.phase === 'toOpponent' ? clamp(s.ball.x, -halfW + 0.6, halfW - 0.6) : 0;
      s.farPlayers[0].x += (rivalTarget - s.farPlayers[0].x) * Math.min(1, dt * aiTrackSpeed * 0.75);
      if (s.teamMode !== 'singles') {
        const r2Target = clamp(-s.farPlayers[0].x * 0.6 + s.ball.x * 0.35, -halfW + 0.6, halfW - 0.6);
        s.farPlayers[1].x += (r2Target - s.farPlayers[1].x) * Math.min(1, dt * 3.8);
      }

      if (s.phase === 'pointEnd') {
        s.phaseTimer -= dt;
        if (s.phaseTimer <= 0 && !s.match.winner) positionForServe(s);
        return null;
      }

      if (s.phase === 'serveHold') {
        s.phaseTimer -= dt;
        const playerServing = s.match.server === 'player' || s.match.format === 'practice';
        if (!playerServing) {
          if (s.phaseTimer <= 0) return launchOpponentShot(s, true);
          return null;
        }
        if (bestSwing && bestSwing.on) {
          // Off-hand toss OR decisive upward swing starts the toss.
          if (bestSwing.tossUp) {
            s.phase = 'tossFlight';
            s.ballAge = 0;
            s.ball.x = s.nearPlayers[0].x + (s.hand === 'left' ? -0.35 : 0.35);
            s.ball.y = 1.4;
            s.ball.z = COURT.nearBaselineZ - 0.5;
            s.ball.vy = 4.6;
            s.ball.vx = 0;
            s.ball.vz = 0;
            s.lastOutcome = 'SWING TO SERVE!';
            return { kind: 'toss' };
          }
          if (s.swingArmed && bestSwing.speed >= pace.minSwing * 1.1 && contactGate.consume(s.swingId, 'direct-serve')) {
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
        if (bestSwing && bestSwing.on && s.swingArmed && bestSwing.speed >= pace.minSwing * 0.9 && s.ballAge >= 0.12) {
          if (contactGate.consume(s.swingId, 'toss-serve')) {
            s.swingArmed = false;
            s.swingId++;
            return executePlayerHit(s, bestSwing, true);
          }
        }
        if (s.ball.y < 0.7 && s.ball.vy < 0) {
          s.phase = 'serveHold';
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
        if (s.phase === 'toOpponent' && s.rallyHits === 1) {
          // Serve clipped net -> fault!
          return registerFault(s);
        }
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
        if (s.phase === 'toBounce') {
          s.phase = 'toStrike';
        } else if (s.phase === 'toStrike' && s.ball.bouncesNear >= 2) {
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
          // Pro mode enforces real out-of-bounds lines.
          const isWide = Math.abs(s.ball.x) > halfW + 0.14;
          const isLong = s.ball.z < COURT.farBaselineZ - 0.18;
          if (!pace.forgivingNet && s.pace === 'pro' && (isWide || isLong)) {
            return scorePoint(s, 'opponent', isWide ? 'OUT · WIDE' : 'OUT · LONG');
          }
          // AI rival attempt to return.
          const distToBall = Math.abs(s.farPlayers[0].x - s.ball.x);
          const reachable = distToBall <= (s.pace === 'pro' ? 3.9 : s.pace === 'club' ? 3.3 : 2.8);
          if (!reachable || (s.lastShot === 'power' && distToBall > 2.2)) {
            return scorePoint(s, 'player', s.rallyHits === 1 ? 'ACE!' : 'WINNER!', s.rallyHits === 1);
          }
          return { kind: 'bounce', side: 'opponent', x: s.ball.x, z: s.ball.z, surface: s.surface };
        }
      }

      // Check player return contact (near court).
      if (s.phase === 'toStrike' || (s.phase === 'toBounce' && s.ball.z >= COURT.netZ + 2.5 && s.ball.y > 0.7)) {
        if (bestSwing && bestSwing.on && s.swingArmed && bestSwing.speed >= pace.minSwing) {
          const distX = Math.abs(s.nearPlayers[bestSwing.slot].x - s.ball.x);
          const distZ = Math.abs(s.ball.z - COURT.strikeZ);
          const reachX = s.pace === 'pro' ? 2.8 : s.pace === 'club' ? 3.8 : 4.8;
          if (distX <= reachX && distZ <= 3.6 && contactGate.consume(s.swingId, `rally-${s.rallyHits}`)) {
            s.swingArmed = false;
            s.swingId++;
            return executePlayerHit(s, bestSwing, false);
          }
        }
      }

      // Solo doubles AI partner can cleanly return near-net balls on its side.
      if (s.teamMode === 'solo-doubles' && s.phase === 'toStrike' && s.ball.z < COURT.strikeZ - 2.0) {
        if (Math.abs(s.nearPlayers[1].x - s.ball.x) < 1.9 && contactGate.consume(s.swingId, `partner-${s.rallyHits}`)) {
          s.swingId++;
          return executePlayerHit(
            s,
            { slot: 1, x: s.nearPlayers[1].x, hx: 0, hy: 0, vx: 0, vy: 0.4, speed: 1.2, jumping: false, tossUp: false, aimBias: 0, on: true },
            false,
          );
        }
      }

      // Rival returns ball after it crosses far baseline area.
      if (s.phase === 'toOpponent' && s.ball.z <= COURT.farBaselineZ + 1.4) {
        if (Math.abs(s.farPlayers[0].x - s.ball.x) > 4.2 || s.lastShot === 'power') {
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
    const sign = s.hand === 'left' ? -1 : 1;
    const wing: Wing = (inp.hx * sign >= -0.1) ? 'forehand' : 'backhand';

    const powered = !isServe && s.powerReady && inp.speed >= pace.minSwing * 1.1;
    let shot: ShotKind = isServe
      ? 'serve'
      : powered
        ? 'power'
        : inp.jumping && s.ball.y >= 1.45
          ? 'smash'
          : inp.vy >= 1.3
            ? 'topspin'
            : inp.vy <= -1.2
              ? 'slice'
              : inp.hy >= 0.65 && inp.vy > 0.3
                ? 'lob'
                : 'flat';

    // Aim across court using shoulder twist + swing direction.
    const aim = clamp(inp.aimBias * 0.65 + inp.hx * 0.45, -1, 1);
    const targetX = isServe
      ? (s.match.deuceSide === 'deuce' ? -1 : 1) * (1.2 + Math.abs(aim) * 2.1)
      : aim * halfW * (s.pace === 'pro' ? 0.88 : 0.72);
    const targetZ = isServe
      ? -COURT.serviceBoxZ * (0.65 + Math.min(0.25, Math.abs(inp.vy) * 0.08))
      : shot === 'lob'
        ? COURT.farBaselineZ + 1.0
        : -COURT.serviceBoxZ - (shot === 'slice' ? 0.5 : 2.9);

    const speedBoost = shot === 'power' ? 1.36 : shot === 'smash' ? 1.28 : shot === 'serve' ? 1.18 : shot === 'slice' ? 0.88 : 1.0;
    const duration = (isServe ? 0.72 : shot === 'lob' ? 1.45 : 1.08) / (pace.ballSpeed * speedBoost);
    const spinY = shot === 'topspin' ? 3.2 : shot === 'slice' ? -2.4 : shot === 'power' ? 2.5 : 0.7;
    const spinX = inp.vx * (s.pace === 'pro' ? 0.25 : 0.14);

    const origin = { x: s.nearPlayers[inp.slot].x, y: isServe ? (inp.jumping ? 2.55 : 2.25) : Math.max(0.85, s.ball.y), z: COURT.strikeZ - 0.3 };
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
      forgiveNet: pace.forgivingNet || shot === 'lob',
      paddleVy: inp.vy,
    });
    s.ball.vz = -Math.abs(s.ball.vz); // Toward far court (-Z)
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
    s.nearPlayers[inp.slot].swing = 1;

    if (powered) {
      s.powerReady = false;
      s.powerCharge = 0;
      s.lastOutcome = 'POWER SHOT!';
    } else if (!isServe) {
      s.powerCharge = Math.min(3, s.powerCharge + 1);
      if (s.powerCharge >= 3) s.powerReady = true;
      s.lastOutcome = shot === 'smash' ? 'SMASH!' : shot === 'slice' ? 'SLICE!' : shot === 'topspin' ? 'TOPSPIN!' : wing.toUpperCase();
    } else {
      s.lastOutcome = inp.jumping ? 'JUMP SERVE!' : 'CLEAN SERVE!';
    }

    return { kind: 'hit', side: 'player', shot, wing, powered, x: origin.x, y: origin.y, z: origin.z, slot: inp.slot };
  }
}
