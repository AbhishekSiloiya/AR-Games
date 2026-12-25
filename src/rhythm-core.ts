// Shared rhythm core for STEP GRID (Option A 3x3 Air Floor, future Option B 2x3 Deck)
// and BEAT KIT (future Hands + Feet Drums & Steps). Zero DOM or PlayCanvas dependencies.
import { SONGS, WARMUP_SONG, arrange, type Section, type Song } from './song.ts';
import { createSweptContactGate } from './sport-contract.ts';

export type StepPadId = 'fl' | 'front' | 'fr' | 'left' | 'right' | 'back' | 'jump';
export type HandLaneId = 'snare' | 'hat' | 'crash';
export type RhythmLaneId = StepPadId | HandLaneId;
export type Judgement = 'perfect' | 'great' | 'good' | 'miss';

export type StepPadSpec = {
  id: StepPadId;
  arrow: string;
  label: string;
  shortLabel: string;
  color: string;
  /** 3x3 matrix coordinate (0..2). Jump maps onto center HOME tile. */
  row: 0 | 1 | 2;
  col: 0 | 1 | 2;
  /** Horizontal highway lane index (0 = left column, 1 = center column, 2 = right column). */
  lane: 0 | 1 | 2;
  key: string;
};

/** Option A — 3x3 Neon Floor Matrix with 6 active glowing pads + center HOME / JUMP stance. */
export const STEP_PADS: readonly StepPadSpec[] = [
  { id: 'fl', arrow: '↖', label: 'FL', shortLabel: '↖ FL', color: '#ff4d8d', row: 0, col: 0, lane: 0, key: 'q' },
  { id: 'front', arrow: '↑', label: 'FRONT', shortLabel: '↑ FRONT', color: '#deff75', row: 0, col: 1, lane: 1, key: 'w' },
  { id: 'fr', arrow: '↗', label: 'FR', shortLabel: '↗ FR', color: '#2ef2c2', row: 0, col: 2, lane: 2, key: 'e' },
  { id: 'left', arrow: '←', label: 'LEFT', shortLabel: '← LEFT', color: '#ff4d8d', row: 1, col: 0, lane: 0, key: 'a' },
  { id: 'right', arrow: '→', label: 'RIGHT', shortLabel: '→ RIGHT', color: '#2ef2c2', row: 1, col: 2, lane: 2, key: 'd' },
  { id: 'back', arrow: '↓', label: 'BACK', shortLabel: '↓ BACK', color: '#3b82f6', row: 2, col: 1, lane: 1, key: 's' },
] as const;

export const JUMP_PAD: StepPadSpec = {
  id: 'jump',
  arrow: '⤒',
  label: 'JUMP',
  shortLabel: '⤒ JUMP',
  color: '#fbbf24',
  row: 1,
  col: 1,
  lane: 1,
  key: ' ',
};

export const padSpec = (id: StepPadId): StepPadSpec =>
  id === 'jump' ? JUMP_PAD : (STEP_PADS.find((p) => p.id === id) ?? STEP_PADS[1]);

export const RHYTHM_WINDOWS = {
  perfect: 0.135,
  great: 0.23,
  good: 0.34,
} as const;

export const JUDGEMENT_POINTS: Record<Judgement, number> = {
  perfect: 300,
  great: 200,
  good: 100,
  miss: 0,
};

export const JUDGEMENT_LABEL: Record<Judgement, string> = {
  perfect: 'PERFECT!',
  great: 'GREAT!',
  good: 'GOOD',
  miss: 'MISS',
};

export const JUDGEMENT_COLOR: Record<Judgement, string> = {
  perfect: '#deff75',
  great: '#2ef2c2',
  good: '#38bdf8',
  miss: '#ff5d82',
};

export type RhythmEvent = {
  id: string;
  beat: number;
  timeSec: number;
  pad: StepPadId;
  kind: 'foot' | 'jump';
  section: Section;
};

export type StepGridStageSpec = {
  stage: number;
  songId: string;
  title: string;
  cue: string;
  subCue: string;
  /** Number of active pads taught in this stage (3 = warmup, 6 = full 3x3). */
  padCount: 3 | 6;
  allowJump: boolean;
  /** Minimum beat spacing between notes inside verse / drop sections. */
  verseStep: number;
  dropStep: number;
  /** Seconds visible on the runway before reaching the hit pad. */
  leadSec: number;
  /** Max round duration cap in seconds (clean ~65–78s arcade flow). */
  maxSec: number;
};

export const STEP_GRID_STAGES: readonly StepGridStageSpec[] = [
  {
    stage: 1,
    songId: 'warmup',
    title: 'STAGE 1 · WARMUP GROOVE',
    cue: 'LEFT, FRONT & RIGHT',
    subCue: 'Center tile is HOME · Step on the beat',
    padCount: 3,
    allowJump: false,
    verseStep: 2,
    dropStep: 1,
    leadSec: 2.35,
    maxSec: 68,
  },
  {
    stage: 2,
    songId: '',
    title: 'STAGE 2 · 6-PAD FLOW',
    cue: 'ALL 6 PADS UNLOCKED',
    subCue: 'Add FL, FR & BACK around your HOME box',
    padCount: 6,
    allowJump: false,
    verseStep: 2,
    dropStep: 1,
    leadSec: 2.1,
    maxSec: 70,
  },
  {
    stage: 3,
    songId: 'afterglow',
    title: 'STAGE 3 · JUMP THE DROP',
    cue: 'WATCH FOR GOLD JUMPS',
    subCue: 'Hop on the HOME box when gold bars arrive',
    padCount: 6,
    allowJump: true,
    verseStep: 1.5,
    dropStep: 1,
    leadSec: 1.9,
    maxSec: 72,
  },
  {
    stage: 4,
    songId: 'afterglow',
    title: 'STAGE 4 · CORNER RUSH',
    cue: 'DIAGONAL COMBOS',
    subCue: 'Fast corner switches · Stay light on your feet',
    padCount: 6,
    allowJump: true,
    verseStep: 1,
    dropStep: 1,
    leadSec: 1.75,
    maxSec: 74,
  },
  {
    stage: 5,
    songId: 'hyperline',
    title: 'STAGE 5 · HYPERLINE FINALE',
    cue: 'FULL FLOOR OVERDRIVE',
    subCue: '138 BPM synthwave showdown · Chain ×8!',
    padCount: 6,
    allowJump: true,
    verseStep: 1,
    dropStep: 0.5,
    leadSec: 1.65,
    maxSec: 68,
  },
] as const;

export const stepGridStage = (stage: number): StepGridStageSpec =>
  STEP_GRID_STAGES[Math.max(0, Math.min(STEP_GRID_STAGES.length - 1, Math.round(stage) - 1))];

export const findSong = (songId: string): Song =>
  songId === WARMUP_SONG.id ? WARMUP_SONG : (SONGS.find((s) => s.id === songId) ?? SONGS[0]);

const WARMUP_POOL: readonly StepPadId[] = ['left', 'front', 'right'];
const SIX_POOL: readonly StepPadId[] = ['left', 'front', 'right', 'fl', 'fr', 'back'];

/** Builds a deterministic, audio-clock-locked chart straight from `arrange(song)` so notes never drift. */
export function buildStepGridChart(stage: number): {
  spec: StepGridStageSpec;
  song: Song;
  events: RhythmEvent[];
  durationSec: number;
} {
  const spec = stepGridStage(stage);
  const song = findSong(spec.songId);
  const { events: songEvents, seconds } = arrange(song);
  const secPerBeat = 60 / song.bpm;
  const pool = spec.padCount === 3 ? WARMUP_POOL : SIX_POOL;

  const events: RhythmEvent[] = [];
  let lastBeat = -99;
  let lastPad: StepPadId | null = null;
  let cursor = stage * 3;
  let seq = 0;

  for (const e of songEvents) {
    if (e.kind !== 'kick' && e.kind !== 'snare') continue;
    if (e.section === 'intro' && e.beat < 8) continue;
    if (e.section === 'outro') continue;
    const t = e.beat * secPerBeat;
    if (t > spec.maxSec - 2.5) break;

    const minGap = e.section === 'drop' ? spec.dropStep : e.section === 'build' ? Math.max(1, spec.dropStep) : spec.verseStep;
    if (e.beat - lastBeat < minGap - 0.01) continue;

    // Musical jump cue on strong downbeats of drops/builds in Stages 3+.
    const wantJump = spec.allowJump && e.kind === 'kick' && e.section === 'drop' && e.beat % 8 === 0 && lastPad !== 'jump';
    let pad: StepPadId;
    if (wantJump) {
      pad = 'jump';
    } else {
      // Deterministic musical pattern avoiding boring immediate repeats.
      const stepPick = e.kind === 'snare' && spec.padCount === 6 && seq % 3 === 0 ? 3 : 1;
      cursor = (cursor + stepPick + (e.section === 'drop' ? 2 : 0)) % pool.length;
      pad = pool[cursor];
      if (pad === lastPad) {
        cursor = (cursor + 1) % pool.length;
        pad = pool[cursor];
      }
    }

    lastBeat = e.beat;
    lastPad = pad;
    seq++;
    events.push({
      id: `n-${seq}`,
      beat: e.beat,
      timeSec: t,
      pad,
      kind: pad === 'jump' ? 'jump' : 'foot',
      section: e.section,
    });
  }

  return {
    spec,
    song,
    events,
    durationSec: Math.min(spec.maxSec, seconds),
  };
}

export function judgeTiming(deltaSec: number): Judgement {
  const abs = Math.abs(deltaSec);
  if (abs <= RHYTHM_WINDOWS.perfect) return 'perfect';
  if (abs <= RHYTHM_WINDOWS.great) return 'great';
  if (abs <= RHYTHM_WINDOWS.good) return 'good';
  return 'miss';
}

export function multiplierFor(combo: number): number {
  if (combo >= 28) return 8;
  if (combo >= 18) return 6;
  if (combo >= 10) return 4;
  if (combo >= 5) return 2;
  return 1;
}

export function grooveLabel(groove: number): { label: string; color: string } {
  if (groove >= 90) return { label: 'OVERDRIVE', color: '#fbbf24' };
  if (groove >= 70) return { label: 'ON FIRE', color: '#deff75' };
  if (groove >= 40) return { label: 'LOCKED IN', color: '#2ef2c2' };
  return { label: 'WARMING UP', color: '#b8b2d6' };
}

export type RhythmStats = {
  score: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  groove: number;
  perfect: number;
  great: number;
  good: number;
  miss: number;
  accuracy: number;
  judgedCount: number;
};

export type HitFeedback = {
  eventId: string;
  pad: StepPadId;
  judgement: Judgement;
  points: number;
  deltaSec: number;
  timeSec: number;
};

export function createRhythmSession(events: readonly RhythmEvent[]) {
  const gate = createSweptContactGate();
  const resolved = new Set<string>();
  const stats: RhythmStats = {
    score: 0,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    groove: 22,
    perfect: 0,
    great: 0,
    good: 0,
    miss: 0,
    accuracy: 100,
    judgedCount: 0,
  };

  const recomputeAccuracy = () => {
    const total = stats.perfect + stats.great + stats.good + stats.miss;
    if (!total) {
      stats.accuracy = 100;
      return;
    }
    const weighted = stats.perfect + stats.great * 0.72 + stats.good * 0.4;
    stats.accuracy = Math.round((weighted / total) * 100);
  };

  const applyJudgement = (ev: RhythmEvent, judgement: Judgement, deltaSec: number, nowSec: number): HitFeedback => {
    resolved.add(ev.id);
    stats.judgedCount++;
    if (judgement === 'miss') {
      stats.combo = 0;
      stats.miss++;
      stats.groove = Math.max(0, stats.groove - 12);
    } else {
      stats.combo++;
      if (stats.combo > stats.maxCombo) stats.maxCombo = stats.combo;
      stats[judgement]++;
      stats.groove = Math.min(100, stats.groove + (judgement === 'perfect' ? 9 : judgement === 'great' ? 6 : 3));
    }
    stats.multiplier = multiplierFor(stats.combo);
    const points = JUDGEMENT_POINTS[judgement] * stats.multiplier;
    stats.score += points;
    recomputeAccuracy();
    return { eventId: ev.id, pad: ev.pad, judgement, points, deltaSec, timeSec: nowSec };
  };

  return {
    stats,
    resolved,
    reset() {
      gate.reset();
      resolved.clear();
      Object.assign(stats, {
        score: 0,
        combo: 0,
        maxCombo: 0,
        multiplier: 1,
        groove: 22,
        perfect: 0,
        great: 0,
        good: 0,
        miss: 0,
        accuracy: 100,
        judgedCount: 0,
      });
    },
    /** Attempts to match a foot/jump press on `pad` at audio-synced `nowSec`. Uses once-only contact gating. */
    hit(pad: StepPadId, nowSec: number): HitFeedback | null {
      let best: RhythmEvent | null = null;
      let bestAbs = Infinity;
      for (const ev of events) {
        if (resolved.has(ev.id) || ev.pad !== pad) continue;
        const abs = Math.abs(nowSec - ev.timeSec);
        if (abs <= RHYTHM_WINDOWS.good && abs < bestAbs) {
          best = ev;
          bestAbs = abs;
        }
      }
      if (!best) return null;
      if (!gate.consume(1, best.id)) return null;
      const delta = nowSec - best.timeSec;
      return applyJudgement(best, judgeTiming(delta), delta, nowSec);
    },
    /** Marks any notes that have scrolled cleanly past the GOOD window as misses. */
    sweepMisses(nowSec: number): HitFeedback[] {
      const missed: HitFeedback[] = [];
      for (const ev of events) {
        if (resolved.has(ev.id)) continue;
        if (nowSec - ev.timeSec > RHYTHM_WINDOWS.good + 0.03) {
          if (gate.consume(0, ev.id)) {
            missed.push(applyJudgement(ev, 'miss', nowSec - ev.timeSec, nowSec));
          }
        }
      }
      return missed;
    },
  };
}

export function timingCue(deltaSec: number): 'early' | 'late' | 'spot' {
  if (Math.abs(deltaSec) <= RHYTHM_WINDOWS.perfect * 0.85) return 'spot';
  return deltaSec < 0 ? 'early' : 'late';
}

export type FootState = {
  /** Normalized offset from that foot's resting HOME position (-1..+1 X left/right, -1..+1 Z back/front). */
  dx: number;
  dz: number;
  /** Upward lift amount relative to standing baseline (0 = planted, 1 = high lift). */
  lift: number;
  /** Filtered velocity (normalized units/s) for intent-based early step detection & trail glow. */
  vx: number;
  vlift: number;
  /** Pad this foot is accelerating toward even before crossing the full threshold (0..1 strength). */
  intentPad: StepPadId | null;
  intentStrength: number;
  /** Pad currently occupied by this foot (null = resting on HOME). */
  pad: StepPadId | null;
};

export type FloorInputState = {
  calibrated: boolean;
  /** Smooth 0..1 progress while holding steady in the sweet spot. */
  calibrationProgress: number;
  /** Plain-English onboarding instruction ("Step back", "Hold steady...", "READY!"). */
  calibrationCue: string;
  /** True when the player is framed cleanly in the camera sweet spot (feet visible & centered). */
  inSweetSpot: boolean;
  /** Per-foot onboarding readiness so L FOOT & R FOOT badges light independently. */
  leftInSpot: boolean;
  rightInSpot: boolean;
  /** Combined midpoint offset for legacy consumers. */
  dx: number;
  dz: number;
  /** Independent Left (screen-left, joint 27) & Right (screen-right, joint 28) foot tracking. */
  left: FootState;
  right: FootState;
  /** Primary occupied pad (null = neutral HOME stance). */
  activePad: StepPadId | null;
  /** All pads currently touched by either foot. */
  activePads: StepPadId[];
  /** Pads freshly entered this frame (edge-triggered so standing on a pad never spam-fires). */
  triggered: StepPadId[];
  /** Raw ankle visibility confidence (0..1). */
  feetVisible: boolean;
};

const median = (arr: number[]) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) * 0.5;
};

/**
 * Adaptive One-Euro Filter tuned for fast lower-extremity tracking:
 * rock-solid still on HOME, near-zero lag the instant a foot snaps outward or upward.
 */
function makeOneEuro(minCutoff = 1.4, beta = 0.038, dCutoff = 1.4) {
  let xPrev = NaN;
  let dxHat = 0;
  let tPrev = NaN;
  const alpha = (dt: number, cutoff: number) => {
    const r = 2 * Math.PI * cutoff * dt;
    return r / (r + 1);
  };
  return {
    reset() {
      xPrev = NaN;
      dxHat = 0;
      tPrev = NaN;
    },
    get vel() {
      return dxHat;
    },
    next(x: number, t: number): number {
      if (!Number.isFinite(xPrev) || !Number.isFinite(tPrev) || t <= tPrev) {
        xPrev = x;
        tPrev = t;
        dxHat = 0;
        return x;
      }
      const dt = Math.max(0.008, Math.min(0.15, t - tPrev));
      const rawDx = (x - xPrev) / dt;
      dxHat += alpha(dt, dCutoff) * (rawDx - dxHat);
      // Scale beta to normalized camera units (0..1) where a crisp step moves ~1.5 units/sec.
      const cutoff = minCutoff + beta * 60 * Math.abs(dxHat);
      const a = alpha(dt, cutoff);
      xPrev += a * (x - xPrev);
      tPrev = t;
      return xPrev;
    },
  };
}

/**
 * Sweet-spot calibrated two-foot tracker:
 * - Locks a constant torso-stabilized `baseScale` during onboarding so breathing/shoulder twists
 *   NEVER trigger fake BACK/FRONT/LEFT/RIGHT moves!
 * - Uses pure ankle landmarks (27/28) — zero heel/toe visibility-drop jumps on patterned rugs!
 * - Adaptive One-Euro filter (calm on HOME, snappy on real steps) + conservative velocity intent.
 */
export function createFloorTracker() {
  // Floor-anchored baselines locked during calm sweet-spot onboarding.
  // Measuring directly against the room floor (NOT the moving hip!) ensures stepping left/right
  // tracks the stepping leg 1:1 while the planted leg stays glued at 0.00 on HOME!
  let baseLX = 0.45;
  let baseRX = 0.55;
  let baseLY = 0.86;
  let baseRY = 0.86;
  let baseHipY = 0.58;
  let baseUnit = 0.22; // aspect-corrected torso height/shoulder span

  // Calibration buffer (median-averaged across calm sweet-spot frames)
  const HOLD_SEC = 1.8;
  let holdElapsed = 0;
  let lastHoldSec = NaN;
  let lastMidX = NaN;
  let lastMidY = NaN;
  let bufLX: number[] = [];
  let bufRX: number[] = [];
  let bufLY: number[] = [];
  let bufRY: number[] = [];
  let bufHipY: number[] = [];
  let bufUnit: number[] = [];

  // Adaptive One-Euro filters: calm at rest, near-zero lag during genuine leg motion.
  const fLX = makeOneEuro(1.6, 0.045, 1.8);
  const fRX = makeOneEuro(1.6, 0.045, 1.8);
  const fLY = makeOneEuro(1.6, 0.045, 1.8);
  const fRY = makeOneEuro(1.6, 0.045, 1.8);
  const fHipY = makeOneEuro(1.1, 0.02, 1.2);
  const clearSmooth = () => {
    fLX.reset();
    fRX.reset();
    fLY.reset();
    fRY.reset();
    fHipY.reset();
  };

  let calibrated = false;
  let leftPad: StepPadId | null = null;
  let rightPad: StepPadId | null = null;
  let lastTrigger: Partial<Record<StepPadId, number>> = {};
  let prevJump = false;

  const REARM_SEC = 0.22;

  const clearCalBuffer = () => {
    holdElapsed = 0;
    lastHoldSec = NaN;
    lastMidX = lastMidY = NaN;
    bufLX = [];
    bufRX = [];
    bufLY = [];
    bufRY = [];
    bufHipY = [];
    bufUnit = [];
  };

  const classifyWithHysteresis = (
    dx: number,
    dz: number,
    lift: number,
    vx: number,
    vlift: number,
    side: 'left' | 'right',
    prev: StepPadId | null,
    padCount: 3 | 6,
  ): StepPadId | null => {
    // Aspect-corrected, floor-plane anchored thresholds (feel natural from ~2.5–3.5 m on a living-room rug!).
    const enterX = 0.30;
    const exitX = 0.16;
    const intentX = 0.20;
    const fastX = 1.45;

    const enterBack = 0.42;
    const exitBack = 0.22;
    // Foot must lift clearly above the OTHER planted foot on the rug (eliminates posture/distance float!).
    const enterLift = 0.34;
    const exitLift = 0.17;
    const intentLift = 0.24;
    const fastLift = 1.50;

    if (padCount === 3) {
      // Keep anatomical side clarity: L hits LEFT/FRONT, R hits RIGHT/FRONT!
      if (side === 'left') {
        const xHit = prev === 'left' ? dx <= -exitX : dx <= -enterX || (dx <= -intentX && vx <= -fastX);
        if (xHit) return 'left';
      } else {
        const xHit = prev === 'right' ? dx >= exitX : dx >= enterX || (dx >= intentX && vx >= fastX);
        if (xHit) return 'right';
      }
      const fHit =
        prev === 'front'
          ? lift >= exitLift
          : lift >= enterLift || (lift >= intentLift && vlift >= fastLift);
      return fHit ? 'front' : null;
    }

    // 6-pad Option A matrix with strict side integrity (L never jumps onto RIGHT/FR, R never jumps onto LEFT/FL!)
    const inFront = prev === 'front' || prev === 'fl' || prev === 'fr' ? lift >= exitLift : lift >= enterLift || (lift >= intentLift && vlift >= fastLift);
    const inBack = prev === 'back' ? dz <= -exitBack : dz <= -enterBack;
    if (side === 'left') {
      const inLeft = prev === 'left' || prev === 'fl' ? dx <= -exitX : dx <= -enterX || (dx <= -intentX && vx <= -fastX);
      if (inFront) return inLeft ? 'fl' : 'front';
      if (inLeft) return 'left';
      if (inBack) return 'back';
      return null;
    }
    const inRight = prev === 'right' || prev === 'fr' ? dx >= exitX : dx >= enterX || (dx >= intentX && vx >= fastX);
    if (inFront) return inRight ? 'fr' : 'front';
    if (inRight) return 'right';
    if (inBack) return 'back';
    return null;
  };

  const detectIntent = (
    dx: number,
    lift: number,
    vx: number,
    vlift: number,
    side: 'left' | 'right',
  ): { pad: StepPadId | null; strength: number } => {
    const sideDir = side === 'left' ? Math.max(0, -dx) : Math.max(0, dx);
    const sideVel = side === 'left' ? Math.max(0, -vx) : Math.max(0, vx);
    const sideStrength = Math.min(1, sideDir * 2.0 + sideVel * 0.25);
    const frontStrength = Math.min(1, lift * 2.0 + Math.max(0, vlift) * 0.25);
    if (sideStrength >= 0.42 && sideStrength >= frontStrength) {
      return { pad: side === 'left' ? 'left' : 'right', strength: sideStrength };
    }
    if (frontStrength >= 0.42) {
      return { pad: 'front', strength: frontStrength };
    }
    return { pad: null, strength: 0 };
  };

  return {
    reset() {
      baseLX = 0.45;
      baseRX = 0.55;
      baseLY = baseRY = 0.86;
      baseHipY = 0.58;
      baseUnit = 0.22;
      clearCalBuffer();
      clearSmooth();
      calibrated = false;
      leftPad = rightPad = null;
      lastTrigger = {};
      prevJump = false;
    },
    recenter() {
      clearCalBuffer();
      clearSmooth();
      calibrated = false;
      leftPad = rightPad = null;
    },
    update(
      body: number[][],
      present: boolean,
      nowSec: number,
      padCount: 3 | 6 = 6,
      allowJump = true,
      aspect = 16 / 9,
    ): FloorInputState {
      const triggered: StepPadId[] = [];
      const neutral: FootState = { dx: 0, dz: 0, lift: 0, vx: 0, vlift: 0, intentPad: null, intentStrength: 0, pad: null };
      // Use pure ankles (27/28) — eliminates heel/toe visibility-drop jumps on patterned living-room rugs!
      const la = body[27];
      const ra = body[28];
      const lh = body[23];
      const rh = body[24];
      const ls = body[11];
      const rs = body[12];

      const hasUpper = present && !!lh && !!rh && !!ls && !!rs && lh[2] >= 0.25 && rh[2] >= 0.25;
      const rawSw = hasUpper ? Math.abs(ls[0] - rs[0]) : 0;
      const rawHipX = hasUpper ? (lh[0] + rh[0]) * 0.5 : 0.5;
      const rawHipY = hasUpper ? (lh[1] + rh[1]) * 0.5 : 0.5;
      const shX = hasUpper ? (ls[0] + rs[0]) * 0.5 : 0.5;
      const shY = hasUpper ? (ls[1] + rs[1]) * 0.5 : 0.3;
      const safeAspect = Number.isFinite(aspect) && aspect > 0.4 ? aspect : 16 / 9;
      // Real isotropic torso height (aspect-corrected!) — invariant to shoulder twists and frame ratio!
      const frameUnit = hasUpper ? Math.max(rawSw * safeAspect, Math.hypot((shX - rawHipX) * safeAspect, shY - rawHipY)) : 0;
      const framed = hasUpper && frameUnit >= 0.11 && frameUnit <= 0.56 && rawHipX >= 0.22 && rawHipX <= 0.78;

      // Per-foot readiness for live onboarding badges (L FOOT coral-pink / R FOOT cyber-mint).
      const footReadyVis = calibrated ? 0.2 : 0.30;
      const leftReady = present && !!la && la[2] >= footReadyVis && la[1] <= 0.99;
      const rightReady = present && !!ra && ra[2] >= footReadyVis && ra[1] <= 0.99;
      const leftInSpot = calibrated ? leftReady : framed && leftReady;
      const rightInSpot = calibrated ? rightReady : framed && rightReady;

      const minVis = calibrated ? 0.2 : 0.35;
      const feetVisible =
        present &&
        !!la &&
        !!ra &&
        !!lh &&
        !!rh &&
        !!ls &&
        !!rs &&
        la[2] >= minVis &&
        ra[2] >= minVis &&
        lh[2] >= minVis &&
        rh[2] >= minVis &&
        la[1] <= 0.99 &&
        ra[1] <= 0.99;

      if (!feetVisible) {
        if (!calibrated) clearCalBuffer();
        clearSmooth();
        leftPad = rightPad = null;
        return {
          calibrated,
          calibrationProgress: calibrated ? 1 : 0,
          calibrationCue: present ? 'Step back or tilt camera to show both feet' : 'Step into view of the camera',
          inSweetSpot: false,
          leftInSpot,
          rightInSpot,
          dx: 0,
          dz: 0,
          left: neutral,
          right: neutral,
          activePad: null,
          activePads: [],
          triggered,
          feetVisible: false,
        };
      }

      const hipX = (lh[0] + rh[0]) * 0.5;
      // Adaptive One-Euro filter directly on floor-space ankle positions!
      const lX = fLX.next(la[0], nowSec);
      const rX = fRX.next(ra[0], nowSec);
      const lY = fLY.next(la[1], nowSec);
      const rY = fRY.next(ra[1], nowSec);
      const hipY = fHipY.next(rawHipY, nowSec);

      // Sweet-spot framing checks (like Table Tennis!)
      if (!calibrated) {
        if (frameUnit < 0.11) {
          clearCalBuffer();
          return { calibrated: false, calibrationProgress: 0, calibrationCue: 'Come a little closer', inSweetSpot: false, leftInSpot: false, rightInSpot: false, dx: 0, dz: 0, left: neutral, right: neutral, activePad: null, activePads: [], triggered, feetVisible: true };
        }
        if (frameUnit > 0.56) {
          clearCalBuffer();
          return { calibrated: false, calibrationProgress: 0, calibrationCue: 'Step back slightly for full-body view', inSweetSpot: false, leftInSpot: false, rightInSpot: false, dx: 0, dz: 0, left: neutral, right: neutral, activePad: null, activePads: [], triggered, feetVisible: true };
        }
        if (hipX < 0.22) {
          clearCalBuffer();
          return { calibrated: false, calibrationProgress: 0, calibrationCue: 'Move a little to your right', inSweetSpot: false, leftInSpot: false, rightInSpot: false, dx: 0, dz: 0, left: neutral, right: neutral, activePad: null, activePads: [], triggered, feetVisible: true };
        }
        if (hipX > 0.78) {
          clearCalBuffer();
          return { calibrated: false, calibrationProgress: 0, calibrationCue: 'Move a little to your left', inSweetSpot: false, leftInSpot: false, rightInSpot: false, dx: 0, dz: 0, left: neutral, right: neutral, activePad: null, activePads: [], triggered, feetVisible: true };
        }

        const dt = Number.isFinite(lastHoldSec) ? Math.max(0, Math.min(0.1, nowSec - lastHoldSec)) : 0.033;
        lastHoldSec = nowSec;
        const move = Number.isFinite(lastMidX) ? Math.hypot((hipX - lastMidX) * safeAspect, (la[1] + ra[1]) * 0.5 - lastMidY) : 0;
        lastMidX = hipX;
        lastMidY = (la[1] + ra[1]) * 0.5;

        if (move > frameUnit * 0.22) {
          holdElapsed = Math.max(0, holdElapsed - dt * 1.5);
          return {
            calibrated: false,
            calibrationProgress: holdElapsed / HOLD_SEC,
            calibrationCue: 'Hold still inside HOME…',
            inSweetSpot: true,
            leftInSpot,
            rightInSpot,
            dx: 0,
            dz: 0,
            left: neutral,
            right: neutral,
            activePad: null,
            activePads: [],
            triggered,
            feetVisible: true,
          };
        }

        holdElapsed += dt;
        bufLX.push(lX);
        bufRX.push(rX);
        bufLY.push(lY);
        bufRY.push(rY);
        bufHipY.push(hipY);
        bufUnit.push(frameUnit);

        if (holdElapsed >= HOLD_SEC && bufLX.length >= 6) {
          baseUnit = Math.max(0.11, median(bufUnit));
          baseLX = median(bufLX);
          baseRX = median(bufRX);
          baseLY = median(bufLY);
          baseRY = median(bufRY);
          baseHipY = median(bufHipY);
          calibrated = true;
          clearCalBuffer();
          return {
            calibrated: true,
            calibrationProgress: 1,
            calibrationCue: 'LOCKED & LOADED!',
            inSweetSpot: true,
            leftInSpot: true,
            rightInSpot: true,
            dx: 0,
            dz: 0,
            left: neutral,
            right: neutral,
            activePad: null,
            activePads: [],
            triggered,
            feetVisible: true,
          };
        }

        return {
          calibrated: false,
          calibrationProgress: Math.min(0.99, holdElapsed / HOLD_SEC),
          calibrationCue: 'Sweet spot! Hold steady…',
          inSweetSpot: true,
          leftInSpot,
          rightInSpot,
          dx: 0,
          dz: 0,
          left: neutral,
          right: neutral,
          activePad: null,
          activePads: [],
          triggered,
          feetVisible: true,
        };
      }

      // TRUE ROOM-FLOOR ANCHORED X + LIVE PLANTED-FOOT FLOOR PLANE FOR Y!
      // On a living-room rug, stepping 6 inches closer/farther shifts baseLY slightly — so
      // measuring lift against the OTHER planted foot (max(lY, rY)) kills permanent floating-on-FRONT bugs!
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      const xScale = Math.max(0.06, baseUnit * 0.52);
      const yScale = Math.max(0.075, baseUnit * 0.46);

      const ldx = clamp(((lX - baseLX) * safeAspect) / xScale, -1.0, 1.0);
      const rdx = clamp(((rX - baseRX) * safeAspect) / xScale, -1.0, 1.0);
      const lvx = clamp((fLX.vel * safeAspect) / xScale, -6, 6);
      const rvx = clamp((fRX.vel * safeAspect) / xScale, -6, 6);

      const hipRise = (baseHipY - hipY) / yScale;
      const lAbsLift = clamp((baseLY - lY) / yScale, 0, 1);
      const rAbsLift = clamp((baseRY - rY) / yScale, 0, 1);
      // True two-foot jump: BOTH feet high above locked rug baseline AND hips clearly rising.
      const bothRise = hipRise > 0.36 && Math.min(lAbsLift, rAbsLift) >= 0.40;

      // Single-leg lift is measured relative to the planted foot right now on the floor!
      // Standing flat ANYWHERE on the rug (closer, farther, leaning) gives 0.00 lift on BOTH feet!
      const floorY = Math.max(lY, rY);
      const lFloorLift = bothRise ? lAbsLift : clamp((floorY - lY) / yScale, 0, 1);
      const rFloorLift = bothRise ? rAbsLift : clamp((floorY - rY) / yScale, 0, 1);
      const lvlift = clamp(-fLY.vel / yScale, -6, 6);
      const rvlift = clamp(-fRY.vel / yScale, -6, 6);

      // BACK (Stage 2): requires ONLY one foot stepping clearly lower than the locked baseline
      // while the other foot stays calm near HOME (prevents distance shifts & lifted legs from triggering BACK!).
      const lNearHomeY = Math.abs(lY - baseLY) < yScale * 0.28;
      const rNearHomeY = Math.abs(rY - baseRY) < yScale * 0.28;
      const lBackDrop = rNearHomeY ? clamp((lY - baseLY) / yScale, 0, 1) : 0;
      const rBackDrop = lNearHomeY ? clamp((rY - baseRY) / yScale, 0, 1) : 0;

      const ldz = lFloorLift > lBackDrop ? lFloorLift : -lBackDrop;
      const rdz = rFloorLift > rBackDrop ? rFloorLift : -rBackDrop;

      if (allowJump && bothRise && !prevJump && nowSec - (lastTrigger.jump ?? -9) > REARM_SEC) {
        triggered.push('jump');
        lastTrigger.jump = nowSec;
      }
      prevJump = bothRise;

      let nextLeft: StepPadId | null = bothRise
        ? 'jump'
        : classifyWithHysteresis(ldx, ldz, lFloorLift, lvx, lvlift, 'left', leftPad, padCount);
      let nextRight: StepPadId | null = bothRise
        ? 'jump'
        : classifyWithHysteresis(rdx, rdz, rFloorLift, rvx, rvlift, 'right', rightPad, padCount);

      // Table-Tennis-style single-dominant-limb isolation:
      // Lifting ONLY one leg must NEVER drag the planted foot onto FRONT!
      if (!bothRise) {
        if (nextLeft === 'front' && nextRight === 'front') {
          if (rFloorLift > lFloorLift * 1.25 || rFloorLift > lFloorLift + 0.08) {
            nextLeft = null;
          } else if (lFloorLift > rFloorLift * 1.25 || lFloorLift > rFloorLift + 0.08) {
            nextRight = null;
          } else if (rightPad === 'front' && leftPad !== 'front') {
            nextLeft = null;
          } else if (leftPad === 'front' && rightPad !== 'front') {
            nextRight = null;
          } else if (rFloorLift >= lFloorLift) {
            nextLeft = null;
          } else {
            nextRight = null;
          }
        }
      }

      for (const [prev, next] of [
        [leftPad, nextLeft],
        [rightPad, nextRight],
      ] as const) {
        if (next && next !== 'jump' && next !== prev && !triggered.includes(next) && nowSec - (lastTrigger[next] ?? -9) > REARM_SEC) {
          triggered.push(next);
          lastTrigger[next] = nowSec;
        }
      }
      leftPad = nextLeft;
      rightPad = nextRight;

      const lIntent = detectIntent(ldx, lFloorLift, lvx, lvlift, 'left');
      const rIntent = detectIntent(rdx, rFloorLift, rvx, rvlift, 'right');

      const activePads = Array.from(new Set([leftPad, rightPad].filter((p): p is StepPadId => p !== null)));
      const dx = Math.abs(ldx) > Math.abs(rdx) ? ldx : rdx;
      const dz = Math.abs(ldz) > Math.abs(rdz) ? ldz : rdz;

      return {
        calibrated: true,
        calibrationProgress: 1,
        calibrationCue: 'LOCKED & LOADED!',
        inSweetSpot: true,
        leftInSpot: true,
        rightInSpot: true,
        dx,
        dz,
        left: {
          dx: ldx,
          dz: ldz,
          lift: lFloorLift,
          vx: lvx,
          vlift: lvlift,
          intentPad: lIntent.pad,
          intentStrength: lIntent.strength,
          pad: leftPad,
        },
        right: {
          dx: rdx,
          dz: rdz,
          lift: rFloorLift,
          vx: rvx,
          vlift: rvlift,
          intentPad: rIntent.pad,
          intentStrength: rIntent.strength,
          pad: rightPad,
        },
        activePad: activePads[0] ?? null,
        activePads,
        triggered,
        feetVisible: true,
      };
    },
  };
}
