// Shared rhythm core for STEP GRID V2 (Option 2: Feet L/R + Air Hands L/R + Clap + Jump)
// and future BEAT KIT (Hands + Feet Drums). Zero DOM or PlayCanvas dependencies.
import { SONGS, WARMUP_SONG, arrange, type Section, type Song } from './song.ts';
import { createSweptContactGate } from './sport-contract.ts';

export type StepPadId = 'left' | 'right' | 'lhand' | 'rhand' | 'clap' | 'jump';
export type PadZone = 'floor' | 'air' | 'wave';
export type Judgement = 'perfect' | 'great' | 'good' | 'miss';
export type CalStage = 'framing' | 'home' | 'tapLeft' | 'tapRight' | 'clap' | 'ready';

export type StepPadSpec = {
  id: StepPadId;
  zone: PadZone;
  arrow: string;
  label: string;
  shortLabel: string;
  color: string;
  key: string;
};

/** Option 2 — 6 unmistakable webcam-native controls (zero depth guesswork, zero squats!). */
export const STEP_PADS: readonly StepPadSpec[] = [
  { id: 'lhand', zone: 'air', arrow: '↖', label: 'L HAND', shortLabel: 'L HAND', color: '#ff4d8d', key: 'q' },
  { id: 'clap', zone: 'air', arrow: '✦', label: 'CLAP', shortLabel: 'CLAP!', color: '#fbbf24', key: 'w' },
  { id: 'rhand', zone: 'air', arrow: '↗', label: 'R HAND', shortLabel: 'R HAND', color: '#2ef2c2', key: 'e' },
  { id: 'left', zone: 'floor', arrow: '←', label: 'L FOOT', shortLabel: '← L FOOT', color: '#ff4d8d', key: 'a' },
  { id: 'right', zone: 'floor', arrow: '→', label: 'R FOOT', shortLabel: '→ R FOOT', color: '#2ef2c2', key: 'd' },
  { id: 'jump', zone: 'wave', arrow: '⤒', label: 'JUMP', shortLabel: '⤒ JUMP!', color: '#fbbf24', key: ' ' },
] as const;

export const JUMP_PAD: StepPadSpec = STEP_PADS[5];

export const padSpec = (id: StepPadId): StepPadSpec =>
  STEP_PADS.find((p) => p.id === id) ?? STEP_PADS[3];

export const RHYTHM_WINDOWS = {
  perfect: 0.14,
  great: 0.24,
  good: 0.35,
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
  zone: PadZone;
  section: Section;
};

export type StepGridStageSpec = {
  stage: number;
  songId: string;
  title: string;
  cue: string;
  subCue: string;
  /** Pool of active moves introduced in this stage. */
  pool: readonly StepPadId[];
  allowClap: boolean;
  allowJump: boolean;
  /** Minimum beat spacing between notes inside verse / drop sections. */
  verseStep: number;
  dropStep: number;
  /** Seconds visible before reaching the target pad/ring. */
  leadSec: number;
  /** Max round duration cap in seconds (~65–74s arcade flow). */
  maxSec: number;
};

export const STEP_GRID_STAGES: readonly StepGridStageSpec[] = [
  {
    stage: 1,
    songId: 'warmup',
    title: 'STAGE 1 · WARMUP GROOVE',
    cue: 'HANDS & FEET',
    subCue: 'Top orbs = L/R hands · Bottom bars = L/R feet',
    pool: ['left', 'right', 'lhand', 'rhand'],
    allowClap: false,
    allowJump: false,
    verseStep: 2,
    dropStep: 1.5,
    leadSec: 2.3,
    maxSec: 66,
  },
  {
    stage: 2,
    songId: '',
    title: 'STAGE 2 · NEON DRIVE',
    cue: 'ALTERNATE THE BEAT',
    subCue: 'Smooth left-right hand & foot combos!',
    pool: ['left', 'rhand', 'right', 'lhand'],
    allowClap: false,
    allowJump: false,
    verseStep: 2,
    dropStep: 1,
    leadSec: 2.1,
    maxSec: 68,
  },
  {
    stage: 3,
    songId: 'afterglow',
    title: 'STAGE 3 · CLAP THE DROP',
    cue: 'CLAP THE DROP',
    subCue: 'Two gold orbs meet top-center — clap on the beat!',
    pool: ['left', 'right', 'lhand', 'rhand'],
    allowClap: true,
    allowJump: false,
    verseStep: 1.5,
    dropStep: 1,
    leadSec: 1.95,
    maxSec: 70,
  },
  {
    stage: 4,
    songId: 'afterglow',
    title: 'STAGE 4 · JUMP THE BEAT',
    cue: 'JUMP THE BEAT',
    subCue: 'Wide gold bar = light hop, both feet off the rug!',
    pool: ['left', 'right', 'lhand', 'rhand'],
    allowClap: true,
    allowJump: true,
    verseStep: 1.5,
    dropStep: 1,
    leadSec: 1.85,
    maxSec: 72,
  },
  {
    stage: 5,
    songId: 'hyperline',
    title: 'STAGE 5 · HYPERLINE FINALE',
    cue: 'FULL ARCADE PARTY',
    subCue: '138 BPM · Hands, feet, claps & jumps!',
    pool: ['left', 'right', 'lhand', 'rhand'],
    allowClap: true,
    allowJump: true,
    verseStep: 1,
    dropStep: 1,
    leadSec: 1.7,
    maxSec: 68,
  },
] as const;

export const stepGridStage = (stage: number): StepGridStageSpec =>
  STEP_GRID_STAGES[Math.max(0, Math.min(STEP_GRID_STAGES.length - 1, Math.round(stage) - 1))];

export const findSong = (songId: string): Song =>
  songId === WARMUP_SONG.id ? WARMUP_SONG : (SONGS.find((s) => s.id === songId) ?? SONGS[0]);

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
  const pool = spec.pool;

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

    const minGap =
      e.section === 'drop'
        ? spec.dropStep
        : e.section === 'build'
          ? Math.max(1, spec.dropStep)
          : spec.verseStep;
    if (e.beat - lastBeat < minGap - 0.01) continue;

    // Musical Jump on strong drop downbeats (Stage 4+); Clap on energetic snares (Stage 3+).
    const wantJump =
      spec.allowJump && e.kind === 'kick' && e.section === 'drop' && e.beat % 8 === 0 && lastPad !== 'jump';
    const wantClap =
      !wantJump &&
      spec.allowClap &&
      e.kind === 'snare' &&
      (e.section === 'drop' || e.section === 'build') &&
      seq % 3 === 1 &&
      lastPad !== 'clap';

    let pad: StepPadId;
    if (wantJump) {
      pad = 'jump';
    } else if (wantClap) {
      pad = 'clap';
    } else {
      cursor = (cursor + 1 + (e.section === 'drop' ? 1 : 0)) % pool.length;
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
      zone: padSpec(pad).zone,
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

export function timingCue(deltaSec: number): 'early' | 'late' | 'spot' {
  if (Math.abs(deltaSec) <= RHYTHM_WINDOWS.perfect * 0.85) return 'spot';
  return deltaSec < 0 ? 'early' : 'late';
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
    /** Attempts to match a foot, hand, clap, or jump input at audio-synced `nowSec`. Once-only contact gating. */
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
    /** Marks any notes cleanly past the GOOD window as misses. */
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

export type FootState = {
  /** Normalized outward step offset (-1..0 left, 0..+1 right) relative to locked personal reach. */
  dx: number;
  /** Upward lift relative to standing floor baseline (0..1). */
  lift: number;
  vx: number;
  pad: 'left' | 'right' | 'jump' | null;
};

export type HandState = {
  /** 0..1 raise strength toward this side's air target orb. */
  raise: number;
  active: boolean;
  /** Smoothed normalized viewport coordinates (0..1) for free-flowing drumsticks / hands. */
  x: number;
  y: number;
  vx: number;
  vy: number;
};

export type FloorInputState = {
  calibrated: boolean;
  /** True once neutral HOME stance is locked (allows instant `Let's Dance ↗` skip during 3-tap check!). */
  homeLocked: boolean;
  calStage: CalStage;
  /** Smooth 0..1 progress for the current calibration step. */
  calibrationProgress: number;
  calibrationCue: string;
  inSweetSpot: boolean;
  leftInSpot: boolean;
  rightInSpot: boolean;
  handsReady: boolean;
  /** Personalized comfort reach measured during 3-tap onboarding (aspect-corrected normalized units). */
  leftReach: number;
  rightReach: number;
  /** Live anchor coords (normalized 0..1) so onboarding rings hug the player's actual feet! */
  footAnchorL: [number, number];
  footAnchorR: [number, number];
  left: FootState;
  right: FootState;
  lhand: HandState;
  rhand: HandState;
  clap: boolean;
  jumping: boolean;
  /** Live two-foot hop meter (0..1.5, >= 1 triggers JUMP!). */
  jumpHeight: number;
  /** All currently active pads across feet, hands, clap & jump. */
  activePads: StepPadId[];
  /** Freshly edge-triggered pads this frame (never spam-fires when held!). */
  triggered: StepPadId[];
  feetVisible: boolean;
};

const median = (arr: number[]) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) * 0.5;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function makeOneEuro(minCutoff = 1.6, beta = 0.045, dCutoff = 1.8) {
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
      const cutoff = minCutoff + beta * 60 * Math.abs(dxHat);
      const a = alpha(dt, cutoff);
      xPrev += a * (x - xPrev);
      tPrev = t;
      return xPrev;
    },
  };
}

/**
 * Step Grid V2 Hybrid Tracker (Option 2: Feet L/R + Air Hands L/R + Clap + Jump):
 * - Neutral `HOME` lock (1.4s) -> quick 3-tap personal reach mapping (`tapLeft` -> `tapRight` -> `clap`).
 * - Floor-anchored feet (`27`/`28`) with zero hip-transfer crosstalk.
 * - Shoulder-relative wrists (`15`/`16`) proven in Table Tennis for crisp `L HAND`, `R HAND`, and `CLAP`.
 * - Two-foot `JUMP` requires BOTH ankles off the rug AND hips rising together (zero confusion with Clap/Steps!).
 */
export function createFloorTracker() {
  let baseLX = 0.45;
  let baseRX = 0.55;
  let baseLY = 0.84;
  let baseRY = 0.84;
  let baseHipY = 0.58;
  let baseUnit = 0.24;
  let leftReach = 0.11;
  let rightReach = 0.11;

  // Onboarding state
  const HOLD_SEC = 1.4;
  let calStage: CalStage = 'framing';
  let homeLocked = false;
  let calibrated = false;
  let holdElapsed = 0;
  let lastHoldSec = NaN;
  let lastMidX = NaN;
  let lastMidY = NaN;
  let peakLeftTap = 0;
  let peakRightTap = 0;
  let tapHold = 0;
  let bufLX: number[] = [];
  let bufRX: number[] = [];
  let bufLY: number[] = [];
  let bufRY: number[] = [];
  let bufHipY: number[] = [];
  let bufUnit: number[] = [];

  // Adaptive One-Euro filters for floor ankles, hips & responsive wrists (free-flowing drumsticks!)
  const fLX = makeOneEuro(1.6, 0.045, 1.8);
  const fRX = makeOneEuro(1.6, 0.045, 1.8);
  const fLY = makeOneEuro(1.6, 0.045, 1.8);
  const fRY = makeOneEuro(1.6, 0.045, 1.8);
  const fHipY = makeOneEuro(2.0, 0.08, 1.6);
  const fLWX = makeOneEuro(2.8, 0.14, 2.2);
  const fLWY = makeOneEuro(2.8, 0.14, 2.2);
  const fRWX = makeOneEuro(2.8, 0.14, 2.2);
  const fRWY = makeOneEuro(2.8, 0.14, 2.2);
  const clearSmooth = () => {
    fLX.reset();
    fRX.reset();
    fLY.reset();
    fRY.reset();
    fHipY.reset();
    fLWX.reset();
    fLWY.reset();
    fRWX.reset();
    fRWY.reset();
  };

  // Edge-trigger latch state
  let prevLeft = false;
  let prevRight = false;
  let prevLHand = false;
  let prevRHand = false;
  let prevClap = false;
  let prevJump = false;
  let lastTrigger: Partial<Record<StepPadId, number>> = {};
  const REARM_SEC = 0.22;
  const DRUM_REARM_SEC = 0.15;

  const clearCalBuffer = () => {
    holdElapsed = 0;
    lastHoldSec = NaN;
    lastMidX = lastMidY = NaN;
    peakLeftTap = peakRightTap = tapHold = 0;
    bufLX = [];
    bufRX = [];
    bufLY = [];
    bufRY = [];
    bufHipY = [];
    bufUnit = [];
  };

  const fire = (pad: StepPadId, nowSec: number, out: StepPadId[]) => {
    const gap = pad === 'lhand' || pad === 'rhand' ? DRUM_REARM_SEC : REARM_SEC;
    if (nowSec - (lastTrigger[pad] ?? -9) > gap) {
      out.push(pad);
      lastTrigger[pad] = nowSec;
    }
  };

  return {
    reset() {
      baseLX = 0.45;
      baseRX = 0.55;
      baseLY = baseRY = 0.84;
      baseHipY = 0.58;
      baseUnit = 0.24;
      leftReach = rightReach = 0.11;
      calStage = 'framing';
      homeLocked = calibrated = false;
      clearCalBuffer();
      clearSmooth();
      prevLeft = prevRight = prevLHand = prevRHand = prevClap = prevJump = false;
      lastTrigger = {};
    },
    recenter() {
      calStage = 'framing';
      homeLocked = calibrated = false;
      clearCalBuffer();
      clearSmooth();
      prevLeft = prevRight = prevLHand = prevRHand = prevClap = prevJump = false;
    },
    /** Lets players jump straight in after HOME lock using smart torso-scaled defaults for any skipped taps. */
    lockWithDefaults() {
      if (!homeLocked) return;
      if (calStage === 'tapLeft') leftReach = clamp(baseUnit * 0.36, 0.06, 0.18);
      if (calStage === 'tapLeft' || calStage === 'tapRight') rightReach = clamp(baseUnit * 0.36, 0.06, 0.18);
      calibrated = true;
      calStage = 'ready';
    },
    update(
      body: number[][],
      present: boolean,
      nowSec: number,
      allowClap = true,
      allowJump = true,
      aspect = 16 / 9,
    ): FloorInputState {
      const triggered: StepPadId[] = [];
      const safeAspect = Number.isFinite(aspect) && aspect > 0.4 ? aspect : 16 / 9;
      const neutralFoot: FootState = { dx: 0, lift: 0, vx: 0, pad: null };
      const neutralHandL: HandState = { raise: 0, active: false, x: 0.28, y: 0.44, vx: 0, vy: 0 };
      const neutralHandR: HandState = { raise: 0, active: false, x: 0.72, y: 0.44, vx: 0, vy: 0 };

      const la = body[27];
      const ra = body[28];
      const lh = body[23];
      const rh = body[24];
      const ls = body[11];
      const rs = body[12];
      const lw = body[15];
      const rw = body[16];

      const hasUpper = present && !!lh && !!rh && !!ls && !!rs && lh[2] >= 0.25 && rh[2] >= 0.25;
      const rawSw = hasUpper ? Math.abs(ls[0] - rs[0]) : 0;
      const rawHipX = hasUpper ? (lh[0] + rh[0]) * 0.5 : 0.5;
      const rawHipY = hasUpper ? (lh[1] + rh[1]) * 0.5 : 0.5;
      const shX = hasUpper ? (ls[0] + rs[0]) * 0.5 : 0.5;
      const shY = hasUpper ? (ls[1] + rs[1]) * 0.5 : 0.3;
      const torsoWorld = hasUpper ? Math.hypot((shX - rawHipX) * safeAspect, shY - rawHipY) : 0;
      const frameUnit = hasUpper ? Math.max(rawSw * safeAspect, torsoWorld) : 0;
      const framed = hasUpper && frameUnit >= 0.11 && frameUnit <= 0.56 && rawHipX >= 0.20 && rawHipX <= 0.80;

      const footReadyVis = calibrated || homeLocked ? 0.2 : 0.30;
      const leftReady = present && !!la && la[2] >= footReadyVis && la[1] <= 0.99;
      const rightReady = present && !!ra && ra[2] >= footReadyVis && ra[1] <= 0.99;
      const leftInSpot = calibrated || homeLocked ? leftReady : framed && leftReady;
      const rightInSpot = calibrated || homeLocked ? rightReady : framed && rightReady;
      const handsReady = present && !!lw && !!rw && (lw[2] ?? 0) >= 0.25 && (rw[2] ?? 0) >= 0.25;

      const minVis = calibrated || homeLocked ? 0.2 : 0.35;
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

      const anchorL: [number, number] = la && leftReady ? [la[0], la[1]] : [baseLX, baseLY];
      const anchorR: [number, number] = ra && rightReady ? [ra[0], ra[1]] : [baseRX, baseRY];

      if (!feetVisible) {
        if (!homeLocked) {
          clearCalBuffer();
          calStage = 'framing';
        }
        clearSmooth();
        prevLeft = prevRight = prevLHand = prevRHand = prevClap = prevJump = false;
        return {
          calibrated,
          homeLocked,
          calStage: homeLocked ? calStage : 'framing',
          calibrationProgress: homeLocked ? 1 : 0,
          calibrationCue: present ? 'Step back or tilt camera to show both feet' : 'Step into view of the camera',
          inSweetSpot: false,
          leftInSpot,
          rightInSpot,
          handsReady,
          leftReach,
          rightReach,
          footAnchorL: anchorL,
          footAnchorR: anchorR,
          left: neutralFoot,
          right: neutralFoot,
          lhand: neutralHandL,
          rhand: neutralHandR,
          clap: false,
          jumping: false,
          jumpHeight: 0,
          activePads: [],
          triggered,
          feetVisible: false,
        };
      }

      const lX = fLX.next(la[0], nowSec);
      const rX = fRX.next(ra[0], nowSec);
      const lY = fLY.next(la[1], nowSec);
      const rY = fRY.next(ra[1], nowSec);
      const hipY = fHipY.next(rawHipY, nowSec);

      // Hand & Clap geometry (responsive One-Euro smoothed wrists -> free-flowing drumsticks!)
      const activeUnit = Math.max(0.11, homeLocked ? baseUnit : frameUnit);
      const swWorld = Math.max(0.08, rawSw * safeAspect);
      const lwOk = !!lw && (lw[2] ?? 0) >= 0.24;
      const rwOk = !!rw && (rw[2] ?? 0) >= 0.24;
      const lwX = lwOk ? fLWX.next(lw[0], nowSec) : 0.28;
      const lwY = lwOk ? fLWY.next(lw[1], nowSec) : 0.44;
      const rwX = rwOk ? fRWX.next(rw[0], nowSec) : 0.72;
      const rwY = rwOk ? fRWY.next(rw[1], nowSec) : 0.44;
      const lHandVx = lwOk ? fLWX.vel : 0;
      const lHandVy = lwOk ? fLWY.vel : 0;
      const rHandVx = rwOk ? fRWX.vel : 0;
      const rHandVy = rwOk ? fRWY.vel : 0;

      const wristDistWorld = lwOk && rwOk ? Math.hypot((lwX - rwX) * safeAspect, lwY - rwY) : Infinity;
      const clapAvgY = lwOk && rwOk ? (lwY + rwY) * 0.5 : 1;
      // Clap: both wrists come close together AND raised to chest/shoulder/overhead height!
      const isClapRaw =
        lwOk &&
        rwOk &&
        wristDistWorld <= Math.max(0.075, swWorld * 0.55) &&
        clapAvgY <= rawHipY - activeUnit * 0.18;

      // Air Hand Left / Right: crisp non-sticky raise (small hysteresis!) + velocity strike anywhere above hips!
      const lHandHeight = lwOk ? (ls[1] + activeUnit * 0.04 - lwY) / (activeUnit * 0.42) : 0;
      const lHandOut = lwOk ? ((ls[0] - lwX) * safeAspect) / (swWorld * 0.6) : 0;
      const lRaise = clamp(Math.max(0, lHandHeight * 0.8 + Math.max(0, lHandOut) * 0.2), 0, 1);

      const rHandHeight = rwOk ? (rs[1] + activeUnit * 0.04 - rwY) / (activeUnit * 0.42) : 0;
      const rHandOut = rwOk ? ((rwX - rs[0]) * safeAspect) / (swWorld * 0.6) : 0;
      const rRaise = clamp(Math.max(0, rHandHeight * 0.8 + Math.max(0, rHandOut) * 0.2), 0, 1);

      const lRaiseHit = lwOk && lwY <= ls[1] - activeUnit * (prevLHand ? 0.04 : 0.12);
      const rRaiseHit = rwOk && rwY <= rs[1] - activeUnit * (prevRHand ? 0.04 : 0.12);
      const lFlickHit = lwOk && lwY <= rawHipY - activeUnit * 0.05 && Math.abs(lHandVy) >= 1.25 && Math.hypot(lHandVx, lHandVy) >= 1.5;
      const rFlickHit = rwOk && rwY <= rawHipY - activeUnit * 0.05 && Math.abs(rHandVy) >= 1.25 && Math.hypot(rHandVx, rHandVy) >= 1.5;

      const isLHandRaw = !isClapRaw && (lRaiseHit || lFlickHit);
      const isRHandRaw = !isClapRaw && (rRaiseHit || rFlickHit);
      const lHandState = (active: boolean): HandState => ({ raise: lRaise, active, x: lwX, y: lwY, vx: lHandVx, vy: lHandVy });
      const rHandState = (active: boolean): HandState => ({ raise: rRaise, active, x: rwX, y: rwY, vx: rHandVx, vy: rHandVy });

      // ---- PHASE 1: Neutral HOME Lock ----
      if (!homeLocked) {
        if (!framed) {
          clearCalBuffer();
          calStage = 'framing';
          const cue =
            frameUnit < 0.11
              ? 'Come a little closer'
              : frameUnit > 0.56
                ? 'Step back slightly for full-body view'
                : rawHipX < 0.20
                  ? 'Move a little to your right'
                  : 'Move a little to your left';
          return {
            calibrated: false,
            homeLocked: false,
            calStage: 'framing',
            calibrationProgress: 0,
            calibrationCue: cue,
            inSweetSpot: false,
            leftInSpot: false,
            rightInSpot: false,
            handsReady,
            leftReach,
            rightReach,
            footAnchorL: anchorL,
            footAnchorR: anchorR,
            left: neutralFoot,
            right: neutralFoot,
            lhand: lHandState(false),
            rhand: rHandState(false),
            clap: false,
            jumping: false,
            jumpHeight: 0,
            activePads: [],
            triggered,
            feetVisible: true,
          };
        }

        calStage = 'home';
        const dt = Number.isFinite(lastHoldSec) ? Math.max(0, Math.min(0.1, nowSec - lastHoldSec)) : 0.033;
        lastHoldSec = nowSec;
        const move = Number.isFinite(lastMidX) ? Math.hypot((rawHipX - lastMidX) * safeAspect, (la[1] + ra[1]) * 0.5 - lastMidY) : 0;
        lastMidX = rawHipX;
        lastMidY = (la[1] + ra[1]) * 0.5;

        if (move > frameUnit * 0.22) {
          holdElapsed = Math.max(0, holdElapsed - dt * 1.4);
          return {
            calibrated: false,
            homeLocked: false,
            calStage: 'home',
            calibrationProgress: holdElapsed / HOLD_SEC,
            calibrationCue: 'Hold still inside HOME…',
            inSweetSpot: true,
            leftInSpot,
            rightInSpot,
            handsReady,
            leftReach,
            rightReach,
            footAnchorL: anchorL,
            footAnchorR: anchorR,
            left: neutralFoot,
            right: neutralFoot,
            lhand: lHandState(false),
            rhand: rHandState(false),
            clap: false,
            jumping: false,
            jumpHeight: 0,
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
          // Sensible torso-scaled defaults before the 3-tap check refines them.
          leftReach = clamp(baseUnit * 0.36, 0.06, 0.18);
          rightReach = clamp(baseUnit * 0.36, 0.06, 0.18);
          homeLocked = true;
          calStage = 'tapLeft';
          tapHold = 0;
          peakLeftTap = peakRightTap = 0;
          lastHoldSec = nowSec;
          return {
            calibrated: false,
            homeLocked: true,
            calStage: 'tapLeft',
            calibrationProgress: 0,
            calibrationCue: 'Step 1/3 · Tap your LEFT foot out!',
            inSweetSpot: true,
            leftInSpot: true,
            rightInSpot: true,
            handsReady,
            leftReach,
            rightReach,
            footAnchorL: [baseLX, baseLY],
            footAnchorR: [baseRX, baseRY],
            left: neutralFoot,
            right: neutralFoot,
            lhand: lHandState(isLHandRaw),
            rhand: rHandState(isRHandRaw),
            clap: isClapRaw,
            jumping: false,
            jumpHeight: 0,
            activePads: [],
            triggered,
            feetVisible: true,
          };
        }

        return {
          calibrated: false,
          homeLocked: false,
          calStage: 'home',
          calibrationProgress: Math.min(0.99, holdElapsed / HOLD_SEC),
          calibrationCue: 'Sweet spot! Hold steady…',
          inSweetSpot: true,
          leftInSpot,
          rightInSpot,
          handsReady,
          leftReach,
          rightReach,
          footAnchorL: anchorL,
          footAnchorR: anchorR,
          left: neutralFoot,
          right: neutralFoot,
          lhand: lHandState(false),
          rhand: rHandState(false),
          clap: false,
          jumping: false,
          jumpHeight: 0,
          activePads: [],
          triggered,
          feetVisible: true,
        };
      }

      // ---- PHASE 2: Quick 3-Tap Personal Reach Calibration ----
      if (!calibrated) {
        const dt = Number.isFinite(lastHoldSec) ? Math.max(0, Math.min(0.1, nowSec - lastHoldSec)) : 0.033;
        lastHoldSec = nowSec;
        const leftDist = Math.max(0, (baseLX - lX) * safeAspect);
        const rightDist = Math.max(0, (rX - baseRX) * safeAspect);
        const minTap = Math.max(0.035, baseUnit * 0.16);

        if (calStage === 'tapLeft') {
          if (leftDist >= minTap) {
            peakLeftTap = Math.max(peakLeftTap, leftDist);
            tapHold += dt;
            if (tapHold >= 0.14) {
              leftReach = clamp(peakLeftTap * 0.72, 0.05, 0.20);
              calStage = 'tapRight';
              tapHold = 0;
            }
          } else {
            tapHold = Math.max(0, tapHold - dt);
          }
          return {
            calibrated: false,
            homeLocked: true,
            calStage,
            calibrationProgress: clamp(tapHold / 0.14, 0, 1),
            calibrationCue: calStage === 'tapRight' ? 'Step 2/3 · Tap your RIGHT foot out!' : 'Step 1/3 · Tap your LEFT foot out!',
            inSweetSpot: true,
            leftInSpot: true,
            rightInSpot: true,
            handsReady,
            leftReach,
            rightReach,
            footAnchorL: [baseLX, baseLY],
            footAnchorR: [baseRX, baseRY],
            left: { dx: -clamp(leftDist / leftReach, 0, 1), lift: 0, vx: 0, pad: leftDist >= minTap ? 'left' : null },
            right: neutralFoot,
            lhand: lHandState(isLHandRaw),
            rhand: rHandState(isRHandRaw),
            clap: isClapRaw,
            jumping: false,
            jumpHeight: 0,
            activePads: leftDist >= minTap ? ['left'] : [],
            triggered,
            feetVisible: true,
          };
        }

        if (calStage === 'tapRight') {
          if (rightDist >= minTap) {
            peakRightTap = Math.max(peakRightTap, rightDist);
            tapHold += dt;
            if (tapHold >= 0.14) {
              rightReach = clamp(peakRightTap * 0.72, 0.05, 0.20);
              calStage = 'clap';
              tapHold = 0;
            }
          } else {
            tapHold = Math.max(0, tapHold - dt);
          }
          return {
            calibrated: false,
            homeLocked: true,
            calStage,
            calibrationProgress: clamp(tapHold / 0.14, 0, 1),
            calibrationCue: calStage === 'clap' ? 'Step 3/3 · Give a high CLAP!' : 'Step 2/3 · Tap your RIGHT foot out!',
            inSweetSpot: true,
            leftInSpot: true,
            rightInSpot: true,
            handsReady,
            leftReach,
            rightReach,
            footAnchorL: [baseLX, baseLY],
            footAnchorR: [baseRX, baseRY],
            left: neutralFoot,
            right: { dx: clamp(rightDist / rightReach, 0, 1), lift: 0, vx: 0, pad: rightDist >= minTap ? 'right' : null },
            lhand: lHandState(isLHandRaw),
            rhand: rHandState(isRHandRaw),
            clap: isClapRaw,
            jumping: false,
            jumpHeight: 0,
            activePads: rightDist >= minTap ? ['right'] : [],
            triggered,
            feetVisible: true,
          };
        }

        // Step 3/3: High clap!
        if (isClapRaw) {
          tapHold += dt;
          if (tapHold >= 0.08) {
            calibrated = true;
            calStage = 'ready';
          }
        }
        return {
          calibrated,
          homeLocked: true,
          calStage,
          calibrationProgress: calibrated ? 1 : clamp(tapHold / 0.08, 0, 1),
          calibrationCue: calibrated ? 'LOCKED & LOADED!' : 'Step 3/3 · Give a high CLAP!',
          inSweetSpot: true,
          leftInSpot: true,
          rightInSpot: true,
          handsReady,
          leftReach,
          rightReach,
          footAnchorL: [baseLX, baseLY],
          footAnchorR: [baseRX, baseRY],
          left: neutralFoot,
          right: neutralFoot,
          lhand: lHandState(isLHandRaw),
          rhand: rHandState(isRHandRaw),
          clap: isClapRaw,
          jumping: false,
          jumpHeight: 0,
          activePads: isClapRaw ? ['clap'] : [],
          triggered,
          feetVisible: true,
        };
      }

      // ---- PHASE 3: Live 6-Move Gameplay Tracking (Personalized Reach!) ----
      const ldx = clamp(((lX - baseLX) * safeAspect) / Math.max(0.045, leftReach), -1, 1);
      const rdx = clamp(((rX - baseRX) * safeAspect) / Math.max(0.045, rightReach), -1, 1);
      const lvx = clamp((fLX.vel * safeAspect) / Math.max(0.045, leftReach), -6, 6);
      const rvx = clamp((fRX.vel * safeAspect) / Math.max(0.045, rightReach), -6, 6);

      const yScale = Math.max(0.075, baseUnit * 0.44);
      const hipRise = (baseHipY - hipY) / yScale;
      const lAbsLift = clamp((baseLY - lY) / yScale, 0, 1);
      const rAbsLift = clamp((baseRY - rY) / yScale, 0, 1);
      // Responsive two-foot JUMP: light living-room hop triggers reliably, still requires BOTH ankles + hips rising!
      const jumpHeight = clamp(Math.min(hipRise / 0.24, Math.min(lAbsLift, rAbsLift) / 0.22), 0, 1.5);
      const jumping = allowJump && hipRise > 0.24 && Math.min(lAbsLift, rAbsLift) >= 0.22;

      // Personalized foot hit thresholds (enter 0.65 of measured tap reach, exit 0.36)
      const leftOn = !jumping && (prevLeft ? ldx <= -0.36 : ldx <= -0.65 || (ldx <= -0.45 && lvx <= -1.8));
      const rightOn = !jumping && (prevRight ? rdx >= 0.36 : rdx >= 0.65 || (rdx >= 0.45 && rvx >= 1.8));

      const clapOn = allowClap && isClapRaw;
      const lHandOn = !clapOn && isLHandRaw;
      const rHandOn = !clapOn && isRHandRaw;

      if (leftOn && !prevLeft) fire('left', nowSec, triggered);
      if (rightOn && !prevRight) fire('right', nowSec, triggered);
      if (lHandOn && !prevLHand) fire('lhand', nowSec, triggered);
      if (rHandOn && !prevRHand) fire('rhand', nowSec, triggered);
      if (clapOn && !prevClap) fire('clap', nowSec, triggered);
      if (jumping && !prevJump) fire('jump', nowSec, triggered);
      // Extra non-sticky air-drum re-trigger on crisp flick strikes even when already held aloft!
      if (!clapOn && lFlickHit && prevLHand) fire('lhand', nowSec, triggered);
      if (!clapOn && rFlickHit && prevRHand) fire('rhand', nowSec, triggered);

      prevLeft = leftOn;
      prevRight = rightOn;
      prevLHand = lHandOn;
      prevRHand = rHandOn;
      prevClap = clapOn;
      prevJump = jumping;

      const activePads: StepPadId[] = [];
      if (leftOn) activePads.push('left');
      if (rightOn) activePads.push('right');
      if (lHandOn) activePads.push('lhand');
      if (rHandOn) activePads.push('rhand');
      if (clapOn) activePads.push('clap');
      if (jumping) activePads.push('jump');

      return {
        calibrated: true,
        homeLocked: true,
        calStage: 'ready',
        calibrationProgress: 1,
        calibrationCue: 'LOCKED & LOADED!',
        inSweetSpot: true,
        leftInSpot: true,
        rightInSpot: true,
        handsReady,
        leftReach,
        rightReach,
        footAnchorL: [baseLX, baseLY],
        footAnchorR: [baseRX, baseRY],
        left: { dx: ldx, lift: lAbsLift, vx: lvx, pad: jumping ? 'jump' : leftOn ? 'left' : null },
        right: { dx: rdx, lift: rAbsLift, vx: rvx, pad: jumping ? 'jump' : rightOn ? 'right' : null },
        lhand: lHandState(lHandOn),
        rhand: rHandState(rHandOn),
        clap: clapOn,
        jumping,
        jumpHeight,
        activePads,
        triggered,
        feetVisible: true,
      };
    },
  };
}
