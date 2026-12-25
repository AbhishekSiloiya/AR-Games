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

export type FootState = {
  /** Normalized offset from that foot's resting HOME position (-1..+1 X left/right, -1..+1 Z back/front). */
  dx: number;
  dz: number;
  /** Upward lift amount relative to standing baseline (0 = planted, 1 = high lift). */
  lift: number;
  /** Pad currently occupied by this foot (null = resting on HOME). */
  pad: StepPadId | null;
};

export type FloorInputState = {
  calibrated: boolean;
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

/**
 * Body-relative two-foot MediaPipe tracker mapped onto the Option A 3x3 floor matrix.
 * Measures each ankle RELATIVE to the player's own hip center and neutral leg length,
 * so standing slightly left/right on the rug or closer/farther from the camera NEVER
 * throws the L/R boots far away across the floor!
 */
export function createFloorTracker() {
  let baseLRelX = -0.22;
  let baseRRelX = 0.22;
  let baseLLeg = 1.65;
  let baseRLeg = 1.65;
  let baseHipX = 0.5;
  let baseHipY = 0.58;
  let lastHipX = NaN;
  let lastHipY = NaN;
  let samples = 0;
  let calibrated = false;
  let leftPad: StepPadId | null = null;
  let rightPad: StepPadId | null = null;
  let lastTrigger: Partial<Record<StepPadId, number>> = {};
  let prevJump = false;

  const REARM_SEC = 0.20;

  const classifyFoot = (
    dx: number,
    dz: number,
    lift: number,
    side: 'left' | 'right',
    padCount: 3 | 6,
  ): StepPadId | null => {
    const enterX = 0.22;
    const enterZ = 0.16;
    if (padCount === 3) {
      // Natural light side tap OR knee/foot lift OR forward step hits reliably from living-room distance!
      if (dx <= -enterX) return 'left';
      if (dx >= enterX) return 'right';
      if (dz >= enterZ || lift >= 0.16) return 'front';
      if (lift >= 0.12 && Math.abs(dx) >= enterX * 0.65) return side === 'left' ? 'left' : 'right';
      return null;
    }
    if (dz >= enterZ) {
      if (dx <= -enterX * 0.8) return 'fl';
      if (dx >= enterX * 0.8) return 'fr';
      return 'front';
    }
    if (dz <= -enterZ) return 'back';
    if (dx <= -enterX) return 'left';
    if (dx >= enterX) return 'right';
    return null;
  };

  return {
    reset() {
      baseLRelX = -0.22;
      baseRRelX = 0.22;
      baseLLeg = baseRLeg = 1.65;
      baseHipX = 0.5;
      baseHipY = 0.58;
      lastHipX = lastHipY = NaN;
      samples = 0;
      calibrated = false;
      leftPad = rightPad = null;
      lastTrigger = {};
      prevJump = false;
    },
    recenter() {
      lastHipX = lastHipY = NaN;
      samples = 0;
      calibrated = false;
      leftPad = rightPad = null;
    },
    update(
      body: number[][],
      present: boolean,
      nowSec: number,
      padCount: 3 | 6 = 6,
      allowJump = true,
    ): FloorInputState {
      const triggered: StepPadId[] = [];
      const neutral: FootState = { dx: 0, dz: 0, lift: 0, pad: null };
      const la = body[27];
      const ra = body[28];
      const lh = body[23];
      const rh = body[24];
      const ls = body[11];
      const rs = body[12];
      // Forgiving visibility hysteresis: require 0.25 to acquire, tolerate 0.16 mid-step on patterned rugs.
      const minVis = calibrated ? 0.16 : 0.25;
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
        la[1] <= 1.05 &&
        ra[1] <= 1.05;

      if (!feetVisible) {
        leftPad = rightPad = null;
        return {
          calibrated,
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

      const sw = Math.max(0.06, Math.abs(ls[0] - rs[0]));
      const hipX = (lh[0] + rh[0]) * 0.5;
      const hipY = (lh[1] + rh[1]) * 0.5;
      // Body-relative ankle positions (in shoulder widths) — invariant to camera distance & rug position!
      const lRelX = (la[0] - hipX) / sw;
      const rRelX = (ra[0] - hipX) / sw;
      const lLeg = (la[1] - hipY) / sw;
      const rLeg = (ra[1] - hipY) / sw;

      if (!calibrated) {
        const move = Number.isFinite(lastHipX) ? Math.hypot(hipX - lastHipX, hipY - lastHipY) : 0;
        lastHipX = hipX;
        lastHipY = hipY;
        // Ignore only large walking bursts; normal webcam jitter never blocks HOME lock-in!
        if (samples > 0 && move > sw * 0.55) {
          samples = 0;
        }
        const k = 1 / (samples + 1);
        baseLRelX = samples === 0 ? lRelX : baseLRelX + (lRelX - baseLRelX) * k;
        baseRRelX = samples === 0 ? rRelX : baseRRelX + (rRelX - baseRRelX) * k;
        baseLLeg = samples === 0 ? lLeg : baseLLeg + (lLeg - baseLLeg) * k;
        baseRLeg = samples === 0 ? rLeg : baseRLeg + (rLeg - baseRLeg) * k;
        baseHipX = samples === 0 ? hipX : baseHipX + (hipX - baseHipX) * k;
        baseHipY = samples === 0 ? hipY : baseHipY + (hipY - baseHipY) * k;
        samples++;
        if (samples >= 6) calibrated = true;
        return {
          calibrated,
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

      // Compute clean, bounded step offsets relative to each foot's resting hip-relative anchor.
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      const hipShiftX = clamp((hipX - baseHipX) / sw, -0.5, 0.5);
      // Responsive gain: even a casual 15-20 cm tap swings the boot cleanly onto LEFT/RIGHT!
      const ldx = clamp((lRelX - baseLRelX) * 1.45 + hipShiftX * 0.65, -1.0, 1.0);
      const rdx = clamp((rRelX - baseRRelX) * 1.45 + hipShiftX * 0.65, -1.0, 1.0);

      // Leg shortening (knee lift / tap forward) vs extension (step forward closer to camera)
      const lLegRatio = (baseLLeg - lLeg) / Math.max(0.5, baseLLeg);
      const rLegRatio = (baseRLeg - rLeg) / Math.max(0.5, baseRLeg);
      const lLift = clamp(lLegRatio * 3.0, 0, 1);
      const rLift = clamp(rLegRatio * 3.0, 0, 1);

      // Pure ankle forward/back shift relative to hipY delta (suppressed during whole-body jump!).
      const hipRise = (baseHipY - hipY) / sw;
      const bothRise = hipRise > 0.26 && lLegRatio > 0.07 && rLegRatio > 0.07;
      const ldz = clamp(((la[1] - hipY) / sw - baseLLeg) * 2.8, -0.95, 0.95);
      const rdz = clamp(((ra[1] - hipY) / sw - baseRLeg) * 2.8, -0.95, 0.95);

      // Slow drift absorption so shifting 10-15 cm across the rug gradually recenters HOME.
      if (!bothRise && Math.abs(ldx) < 0.22 && Math.abs(rdx) < 0.22 && lLift < 0.14 && rLift < 0.14) {
        const g = 0.015;
        baseHipX += (hipX - baseHipX) * g;
        baseHipY += (hipY - baseHipY) * g;
        baseLLeg += (lLeg - baseLLeg) * (g * 0.5);
        baseRLeg += (rLeg - baseRLeg) * (g * 0.5);
      }

      if (allowJump && bothRise && !prevJump && nowSec - (lastTrigger.jump ?? -9) > REARM_SEC) {
        triggered.push('jump');
        lastTrigger.jump = nowSec;
      }
      prevJump = bothRise;

      const nextLeft: StepPadId | null = bothRise ? 'jump' : classifyFoot(ldx, ldz, lLift, 'left', padCount);
      const nextRight: StepPadId | null = bothRise ? 'jump' : classifyFoot(rdx, rdz, rLift, 'right', padCount);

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

      const activePads = Array.from(new Set([leftPad, rightPad].filter((p): p is StepPadId => p !== null)));
      const dx = Math.abs(ldx) > Math.abs(rdx) ? ldx : rdx;
      const dz = Math.abs(ldz) > Math.abs(rdz) ? ldz : rdz;

      return {
        calibrated,
        dx,
        dz,
        left: { dx: ldx, dz: ldz, lift: lLift, pad: leftPad },
        right: { dx: rdx, dz: rdz, lift: rLift, pad: rightPad },
        activePad: activePads[0] ?? null,
        activePads,
        triggered,
        feetVisible: true,
      };
    },
  };
}
