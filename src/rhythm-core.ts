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
  perfect: 0.115,
  great: 0.195,
  good: 0.28,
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

export type FloorInputState = {
  calibrated: boolean;
  /** Offset in normalized floor coords (-1..+1 X left/right, -1..+1 Z back/front). */
  dx: number;
  dz: number;
  /** Pad currently occupied (null = neutral HOME stance). */
  activePad: StepPadId | null;
  /** Pads freshly entered this frame (edge-triggered so standing on a pad never spam-fires). */
  triggered: StepPadId[];
  /** Raw ankle visibility confidence (0..1). */
  feetVisible: boolean;
};

/**
 * Maps full-body MediaPipe ankle/hip landmarks onto the Option A 3x3 floor matrix.
 * Auto-calibrates neutral HOME stance on the first steady frames so kids & adults get
 * identical comfortable step sensitivity regardless of camera distance.
 */
export function createFloorTracker() {
  let baseMidX = 0;
  let baseAnkleY = 0;
  let baseHipY = 0;
  let samples = 0;
  let calibrated = false;
  let activePad: StepPadId | null = null;
  let lastTrigger: Partial<Record<StepPadId, number>> = {};
  let prevJump = false;

  const REARM_SEC = 0.24;

  return {
    reset() {
      baseMidX = 0;
      baseAnkleY = 0;
      baseHipY = 0;
      samples = 0;
      calibrated = false;
      activePad = null;
      lastTrigger = {};
      prevJump = false;
    },
    recenter() {
      samples = 0;
      calibrated = false;
      activePad = null;
    },
    update(
      body: number[][],
      present: boolean,
      nowSec: number,
      padCount: 3 | 6 = 6,
      allowJump = true,
    ): FloorInputState {
      const triggered: StepPadId[] = [];
      const la = body[27];
      const ra = body[28];
      const lh = body[23];
      const rh = body[24];
      const ls = body[11];
      const rs = body[12];
      const feetVisible =
        present &&
        !!la &&
        !!ra &&
        !!lh &&
        !!rh &&
        !!ls &&
        !!rs &&
        la[2] >= 0.3 &&
        ra[2] >= 0.3;

      if (!feetVisible) {
        return { calibrated, dx: 0, dz: 0, activePad, triggered, feetVisible: false };
      }

      const sw = Math.max(0.05, Math.abs(ls[0] - rs[0]));
      const midX = (la[0] + ra[0]) * 0.5;
      const ankleY = (la[1] + ra[1]) * 0.5;
      const hipY = (lh[1] + rh[1]) * 0.5;

      // Also track widest foot excursion so stepping one foot out (keeping anchor foot on HOME) works naturally!
      const lx = (la[0] - baseMidX) / sw;
      const rx = (ra[0] - baseMidX) / sw;
      const leadX = Math.abs(lx) > Math.abs(rx) ? lx : rx;

      if (!calibrated) {
        baseMidX += (midX - baseMidX) / (samples + 1);
        baseAnkleY += (ankleY - baseAnkleY) / (samples + 1);
        baseHipY += (hipY - baseHipY) / (samples + 1);
        samples++;
        if (samples >= 12) calibrated = true;
        return { calibrated, dx: 0, dz: 0, activePad: null, triggered, feetVisible: true };
      }

      // Normalize left/right step and forward/back shift relative to shoulder width.
      const rawDx = leadX * 0.72 + ((midX - baseMidX) / sw) * 0.45;
      // Moving forward makes ankles appear slightly lower on screen (larger y); back makes them slightly higher.
      const ankleShift = (ankleY - baseAnkleY) / sw;
      const hipDrop = (baseHipY - hipY) / sw; // positive when rising/jumping
      const dx = Math.max(-1.2, Math.min(1.2, rawDx));
      const dz = Math.max(-1.2, Math.min(1.2, ankleShift * 2.1));

      // Jump detection: both hips & ankles rise sharply together above HOME.
      const bothRise = hipDrop > 0.34 && (baseAnkleY - ankleY) / sw > 0.14;
      if (allowJump && bothRise && !prevJump && nowSec - (lastTrigger.jump ?? -9) > REARM_SEC) {
        triggered.push('jump');
        lastTrigger.jump = nowSec;
      }
      prevJump = bothRise;

      // Determine active pad inside 3x3 Option A matrix with comfortable dead zone around HOME.
      let pad: StepPadId | null = null;
      const enterX = 0.42;
      const enterZ = 0.34;
      if (bothRise) {
        pad = 'jump';
      } else if (padCount === 3) {
        if (dx <= -enterX) pad = 'left';
        else if (dx >= enterX) pad = 'right';
        else if (Math.abs(dz) >= enterZ * 0.85) pad = 'front';
      } else {
        if (dz >= enterZ) {
          if (dx <= -enterX * 0.85) pad = 'fl';
          else if (dx >= enterX * 0.85) pad = 'fr';
          else pad = 'front';
        } else if (dz <= -enterZ) {
          pad = 'back';
        } else if (dx <= -enterX) {
          pad = 'left';
        } else if (dx >= enterX) {
          pad = 'right';
        }
      }

      if (pad && pad !== 'jump' && pad !== activePad && nowSec - (lastTrigger[pad] ?? -9) > REARM_SEC) {
        triggered.push(pad);
        lastTrigger[pad] = nowSec;
      }
      activePad = pad;

      return { calibrated, dx, dz, activePad, triggered, feetVisible: true };
    },
  };
}
