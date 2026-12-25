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
 * Independent two-foot MediaPipe ankle/hip tracker mapped onto the Option A 3x3 floor matrix.
 * - Calibrates each foot's resting HOME anchor once standing still (ignores walking-in motion).
 * - Gently adapts to slow drift only when both feet rest near HOME.
 * - Uses forgiving living-room thresholds so natural side/front taps (or a clean knee lift for
 *   FRONT in Stage 1) trigger effortlessly with either foot.
 */
export function createFloorTracker() {
  let baseLX = 0;
  let baseLY = 0;
  let baseRX = 0;
  let baseRY = 0;
  let baseMidX = 0;
  let baseHipY = 0;
  let lastCalmX = NaN;
  let lastCalmY = NaN;
  let samples = 0;
  let calibrated = false;
  let leftPad: StepPadId | null = null;
  let rightPad: StepPadId | null = null;
  let lastTrigger: Partial<Record<StepPadId, number>> = {};
  let prevJump = false;

  const REARM_SEC = 0.22;

  const classifyFoot = (
    dx: number,
    dz: number,
    lift: number,
    side: 'left' | 'right',
    padCount: 3 | 6,
  ): StepPadId | null => {
    const enterX = 0.30;
    const enterZ = 0.24;
    if (padCount === 3) {
      // Natural side step OR forward tap OR clean foot/knee lift hits FRONT effortlessly!
      if (dx <= -enterX) return 'left';
      if (dx >= enterX) return 'right';
      if (dz >= enterZ * 0.85 || dz <= -enterZ * 1.15 || lift >= 0.26) return 'front';
      // Small outward bias on the active foot makes alternating taps even snappier.
      if (lift >= 0.16 && Math.abs(dx) >= enterX * 0.6) return side === 'left' ? 'left' : 'right';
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
      baseLX = baseLY = baseRX = baseRY = baseMidX = baseHipY = 0;
      lastCalmX = lastCalmY = NaN;
      samples = 0;
      calibrated = false;
      leftPad = rightPad = null;
      lastTrigger = {};
      prevJump = false;
    },
    recenter() {
      lastCalmX = lastCalmY = NaN;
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
      const feetVisible =
        present &&
        !!la &&
        !!ra &&
        !!lh &&
        !!rh &&
        !!ls &&
        !!rs &&
        la[2] >= 0.28 &&
        ra[2] >= 0.28;

      if (!feetVisible) {
        return {
          calibrated,
          dx: 0,
          dz: 0,
          left: { ...neutral, pad: leftPad },
          right: { ...neutral, pad: rightPad },
          activePad: rightPad ?? leftPad,
          activePads: [leftPad, rightPad].filter((p): p is StepPadId => p !== null),
          triggered,
          feetVisible: false,
        };
      }

      const sw = Math.max(0.05, Math.abs(ls[0] - rs[0]));
      const midX = (la[0] + ra[0]) * 0.5;
      const midY = (la[1] + ra[1]) * 0.5;
      const hipY = (lh[1] + rh[1]) * 0.5;

      // Only average calm standing frames when learning HOME so walking back from setup doesn't skew center!
      if (!calibrated) {
        const jumpDist = Number.isFinite(lastCalmX) ? Math.hypot(midX - lastCalmX, midY - lastCalmY) : 0;
        lastCalmX = midX;
        lastCalmY = midY;
        if (samples > 0 && jumpDist > sw * 0.28) {
          samples = 0;
          baseLX = baseLY = baseRX = baseRY = baseMidX = baseHipY = 0;
        }
        const k = 1 / (samples + 1);
        baseLX += (la[0] - baseLX) * k;
        baseLY += (la[1] - baseLY) * k;
        baseRX += (ra[0] - baseRX) * k;
        baseRY += (ra[1] - baseRY) * k;
        baseMidX += (midX - baseMidX) * k;
        baseHipY += (hipY - baseHipY) * k;
        samples++;
        if (samples >= 10) calibrated = true;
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

      // Compute independent Left & Right offsets from each foot's resting HOME anchor.
      const ldx = Math.max(-1.25, Math.min(1.25, ((la[0] - baseLX) / sw) * 1.15));
      const rdx = Math.max(-1.25, Math.min(1.25, ((ra[0] - baseRX) / sw) * 1.15));
      // Moving forward brings ankles lower in screen y; back raises them higher (note: jump lifts BOTH hips+ankles together!).
      const lAnkleShift = (la[1] - baseLY) / sw;
      const rAnkleShift = (ra[1] - baseRY) / sw;
      const hipRise = (baseHipY - hipY) / sw;
      const bothRise = hipRise > 0.30 && (baseLY - la[1]) / sw > 0.12 && (baseRY - ra[1]) / sw > 0.12;

      const lLift = Math.max(0, Math.min(1, ((baseLY - la[1]) / sw) * 2.1));
      const rLift = Math.max(0, Math.min(1, ((baseRY - ra[1]) / sw) * 2.1));
      // For dz, downward ankle displacement = stepping forward; suppress false "back" when lifting one knee up.
      const ldz = Math.max(-1.2, Math.min(1.2, lAnkleShift * 2.6));
      const rdz = Math.max(-1.2, Math.min(1.2, rAnkleShift * 2.6));

      // Gentle HOME drift absorption only when both feet rest quietly inside center.
      if (!bothRise && Math.abs(ldx) < 0.16 && Math.abs(rdx) < 0.16 && Math.abs(ldz) < 0.16 && Math.abs(rdz) < 0.16 && lLift < 0.12 && rLift < 0.12) {
        const g = 0.012;
        baseLX += (la[0] - baseLX) * g;
        baseLY += (la[1] - baseLY) * g;
        baseRX += (ra[0] - baseRX) * g;
        baseRY += (ra[1] - baseRY) * g;
        baseMidX += (midX - baseMidX) * g;
        baseHipY += (hipY - baseHipY) * g;
      }

      if (allowJump && bothRise && !prevJump && nowSec - (lastTrigger.jump ?? -9) > REARM_SEC) {
        triggered.push('jump');
        lastTrigger.jump = nowSec;
      }
      prevJump = bothRise;

      const nextLeft: StepPadId | null = bothRise ? 'jump' : classifyFoot(ldx, ldz, lLift, 'left', padCount);
      const nextRight: StepPadId | null = bothRise ? 'jump' : classifyFoot(rdx, rdz, rLift, 'right', padCount);

      // Edge-trigger freshly entered pads from EITHER foot (deduped in one frame).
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
