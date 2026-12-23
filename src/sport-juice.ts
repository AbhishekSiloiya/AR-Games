// Shared "Step 3 · Juice" engine contract across MOON games and UI flows:
// 1. Screen shake on hits  2. Particles on pickups & milestones
// 3. Sound for every action 4. Tight <50ms multi-channel feedback loop
import type { AudioPriority } from './audio-voices.ts';

export type JuiceAction =
  | 'toss'
  | 'hit'
  | 'spin'
  | 'target'
  | 'power-arm'
  | 'smash'
  | 'power'
  | 'ace'
  | 'net'
  | 'miss'
  | 'pickup'
  | 'damage'
  | 'low-power';

export type JuiceCueSpec = {
  trigger: string;
  durationMs: number;
  visualMeaning: string;
  particleCap: number;
  audioPriority: AudioPriority;
  reducedMotionFallback: string;
};

/** Single authoritative cue table: trigger, duration, visual meaning, particle cap, audio priority & reduced-motion fallback. */
export const JUICE_CUE_TABLE: Record<JuiceAction, JuiceCueSpec> = {
  toss: {
    trigger: 'Off-hand ball toss detected during serve',
    durationMs: 160,
    visualMeaning: 'Gold spark lift confirms serve is live',
    particleCap: 8,
    audioPriority: 'low',
    reducedMotionFallback: 'Subtle whoosh + toss chime; no particles',
  },
  hit: {
    trigger: 'Clean player strike or enemy kill',
    durationMs: 180,
    visualMeaning: 'Mint micro-shake + sparks confirm crisp contact',
    particleCap: 10,
    audioPriority: 'high',
    reducedMotionFallback: 'Pop label + hit sound; no shake or bursts',
  },
  spin: {
    trigger: 'Topspin/slice return or 5+ hit streak',
    durationMs: 220,
    visualMeaning: 'Cyan/gold tint + wider spark arc signal curved shot',
    particleCap: 14,
    audioPriority: 'high',
    reducedMotionFallback: 'Pop label + higher-pitched hit sound; no flash/shake',
  },
  target: {
    trigger: 'Ball lands in glowing corner bonus target',
    durationMs: 260,
    visualMeaning: 'Gold pop + brief pause emphasize bonus score',
    particleCap: 16,
    audioPriority: 'high',
    reducedMotionFallback: 'TARGET! pop + chime; no hit-stop/shake/bursts',
  },
  'power-arm': {
    trigger: '3-hit streak charges golden power shot',
    durationMs: 320,
    visualMeaning: 'Gold flash + halo ring announce armed strike',
    particleCap: 14,
    audioPriority: 'high',
    reducedMotionFallback: 'GOLDEN POWER READY! pop + charge chime',
  },
  pickup: {
    trigger: 'Capsule, coin, heart, or cell collected',
    durationMs: 240,
    visualMeaning: 'Accent burst confirms pickup benefit & streak',
    particleCap: 16,
    audioPriority: 'normal',
    reducedMotionFallback: 'Pop value label + pickup chime; no burst/shake',
  },
  smash: {
    trigger: 'Fast overhead smash or power serve contact',
    durationMs: 360,
    visualMeaning: 'Heavy shake + 50ms hit-stop sell peak velocity',
    particleCap: 18,
    audioPriority: 'high',
    reducedMotionFallback: 'SMASH! pop + crisp heavy hit sound; no hit-stop',
  },
  power: {
    trigger: 'Golden Power shot, Overdrive barrage, or bonus UFO drop',
    durationMs: 420,
    visualMeaning: 'Gold flash + 45ms hit-stop + 22 sparks highlight payoff',
    particleCap: 22,
    audioPriority: 'high',
    reducedMotionFallback: 'Pop + powerUp chime; no flash, shake, or burst',
  },
  ace: {
    trigger: 'Unreachable point winner or Boss KO',
    durationMs: 480,
    visualMeaning: 'Peak shake + gold celebration burst mark milestone',
    particleCap: 24,
    audioPriority: 'critical',
    reducedMotionFallback: 'ACE!/BOSS KO! pop + confirmation fanfare',
  },
  net: {
    trigger: 'Shot clips the net cord',
    durationMs: 240,
    visualMeaning: 'Rose flash + muted thud indicate fault without punishment spam',
    particleCap: 10,
    audioPriority: 'normal',
    reducedMotionFallback: 'NET! pop + low muted thud; no flash/shake',
  },
  miss: {
    trigger: 'Missed ball or fault outcome',
    durationMs: 240,
    visualMeaning: 'Red flash + label signal reset to center',
    particleCap: 0,
    audioPriority: 'normal',
    reducedMotionFallback: 'Reason label + muted fault thud; no flash/shake',
  },
  damage: {
    trigger: 'Player loses a heart / shield hit',
    durationMs: 480,
    visualMeaning: 'Crimson vignette + 65ms hit-stop + recoil + sparks show clear threat',
    particleCap: 22,
    audioPriority: 'critical',
    reducedMotionFallback: '-1 heart pop + critical impact sound; no shake/flash/burst/hit-stop',
  },
  'low-power': {
    trigger: 'Shot blocked by insufficient reactor power',
    durationMs: 280,
    visualMeaning: 'Amber text cue + tick prompt waiting or catching a cell',
    particleCap: 0,
    audioPriority: 'high',
    reducedMotionFallback: 'LOW POWER pop + crisp warning tick',
  },
};

export type JuicePolicy = {
  effectsOn: boolean;
  reducedMotion: boolean;
  streak?: number;
  points?: number;
  label?: string;
  accentHex?: string;
};

export type JuiceCue = {
  action: JuiceAction;
  shake: number;
  flashHex: string | null;
  hitStopMs: number;
  hitStopScale: number;
  particleCap: number;
  particles: { count: number; speed: number; hex: string } | null;
  sound: { family: string; vol: number; rate: number; fallbackFreq: number; priority: AudioPriority };
  pop: { text: string; hex: string } | null;
};

export type JuiceHudTarget = {
  shake: (amount?: number) => void;
  flash: (color: string) => void;
  pop: (x: number, y: number, text: string, color?: string, z?: number) => void;
};

export const CORE_JUICE_PRINCIPLES = [
  'Screen shake on hits',
  'Particles on pickups',
  'A sound for every action',
  'A tight feedback loop',
] as const;

export function resolveJuiceCue(action: JuiceAction, policy: JuicePolicy): JuiceCue {
  const spec = JUICE_CUE_TABLE[action];
  const visualOn = policy.effectsOn && !policy.reducedMotion;
  const streak = Math.max(0, Math.floor(policy.streak ?? 0));
  const rateBump = Math.min(0.35, streak * 0.035);
  const ptsText = policy.points && policy.points > 0 ? `+${policy.points}` : '';
  const tag = policy.label ? `${policy.label}${ptsText ? ` ${ptsText}` : ''}` : ptsText;
  const cap = (n: number) => Math.min(spec.particleCap, Math.max(0, n));

  const base = { action, particleCap: spec.particleCap };
  switch (action) {
    case 'toss':
      return {
        ...base,
        shake: 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: cap(8), speed: 2.8, hex: '#ffd84d' } : null,
        sound: { family: 'impactSoft_heavy', vol: 0.26, rate: 1.45, fallbackFreq: 520, priority: spec.audioPriority },
        pop: null,
      };
    case 'hit':
      return {
        ...base,
        shake: visualOn ? 0.12 : 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: cap(10), speed: 4.2, hex: policy.accentHex ?? '#7ef7df' } : null,
        sound: { family: 'impactWood_heavy', vol: 0.45, rate: 1.04 + rateBump, fallbackFreq: 660, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: policy.accentHex ?? '#ffffff' } : null,
      };
    case 'spin':
      return {
        ...base,
        shake: visualOn ? 0.22 : 0,
        flashHex: visualOn ? (policy.accentHex ?? '#7dd3fc') : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: cap(14), speed: 4.8, hex: policy.accentHex ?? '#7dd3fc' } : null,
        sound: { family: 'impactWood_heavy', vol: 0.5, rate: 1.18 + rateBump, fallbackFreq: 760, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: policy.accentHex ?? '#ffda66' } : null,
      };
    case 'target':
      return {
        ...base,
        shake: visualOn ? 0.28 : 0,
        flashHex: visualOn ? '#ffda66' : null,
        hitStopMs: visualOn ? 25 : 0,
        hitStopScale: 0.2,
        particles: visualOn ? { count: cap(16), speed: 5.2, hex: '#ffda66' } : null,
        sound: { family: 'select', vol: 0.52, rate: 1.2 + rateBump, fallbackFreq: 880, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: '#ffda66' } : { text: 'TARGET!', hex: '#ffda66' },
      };
    case 'power-arm':
      return {
        ...base,
        shake: visualOn ? 0.18 : 0,
        flashHex: visualOn ? '#ffd23f' : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: cap(14), speed: 4.8, hex: '#ffd23f' } : null,
        sound: { family: 'powerUp', vol: 0.36, rate: 1.05, fallbackFreq: 980, priority: spec.audioPriority },
        pop: { text: 'GOLDEN POWER READY!', hex: '#ffd23f' },
      };
    case 'pickup':
      return {
        ...base,
        shake: visualOn ? 0.14 : 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: cap(16), speed: 5.0, hex: policy.accentHex ?? '#fde047' } : null,
        sound: { family: 'select', vol: 0.5, rate: 1.1 + Math.min(0.4, streak * 0.08), fallbackFreq: 820, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: policy.accentHex ?? '#fde047' } : null,
      };
    case 'smash':
      return {
        ...base,
        shake: visualOn ? 0.52 : 0,
        flashHex: visualOn ? '#ffd84d' : null,
        hitStopMs: visualOn ? 50 : 0,
        hitStopScale: 0.12,
        particles: visualOn ? { count: cap(18), speed: 6.0, hex: '#ffd84d' } : null,
        sound: { family: 'powerUp', vol: 0.4, rate: 1.15, fallbackFreq: 920, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: '#ffd84d' } : { text: 'SMASH!', hex: '#ffd84d' },
      };
    case 'power':
      return {
        ...base,
        shake: visualOn ? 0.65 : 0,
        flashHex: visualOn ? '#ffd23f' : null,
        hitStopMs: visualOn ? 45 : 0,
        hitStopScale: 0.14,
        particles: visualOn ? { count: cap(22), speed: 6.2, hex: '#ffd23f' } : null,
        sound: { family: 'powerUp', vol: 0.48, rate: 1.25, fallbackFreq: 1040, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: '#ffd23f' } : { text: 'GOLDEN POWER!', hex: '#ffd23f' },
      };
    case 'ace':
      return {
        ...base,
        shake: visualOn ? 0.8 : 0,
        flashHex: visualOn ? '#ffda66' : null,
        hitStopMs: visualOn ? 35 : 0,
        hitStopScale: 0.2,
        particles: visualOn ? { count: cap(24), speed: 6.5, hex: '#ffda66' } : null,
        sound: { family: 'confirmation', vol: 0.62, rate: 1.05, fallbackFreq: 1100, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: '#ffda66' } : { text: 'ACE!', hex: '#ffda66' },
      };
    case 'net':
      return {
        ...base,
        shake: visualOn ? 0.35 : 0,
        flashHex: visualOn ? '#fb7185' : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: cap(10), speed: 3.2, hex: '#fb7185' } : null,
        sound: { family: 'impactSoft_heavy', vol: 0.24, rate: 0.72, fallbackFreq: 240, priority: spec.audioPriority },
        pop: { text: 'NET!', hex: '#fb7185' },
      };
    case 'miss':
      return {
        ...base,
        shake: visualOn ? 0.32 : 0,
        flashHex: visualOn ? '#ef4444' : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: null,
        sound: { family: 'impactSoft_heavy', vol: 0.18, rate: 0.68, fallbackFreq: 210, priority: spec.audioPriority },
        pop: policy.label ? { text: policy.label, hex: '#ef4444' } : null,
      };
    case 'damage':
      return {
        ...base,
        shake: visualOn ? 1.35 : 0,
        flashHex: visualOn ? '#ff2244' : null,
        hitStopMs: visualOn ? 65 : 0,
        hitStopScale: 0.08,
        particles: visualOn ? { count: cap(22), speed: 4.4, hex: policy.accentHex ?? '#ff2e4c' } : null,
        sound: { family: 'impactMetal_heavy', vol: 0.42, rate: 0.96, fallbackFreq: 180, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: '#ff2e4c' } : null,
      };
    case 'low-power':
      return {
        ...base,
        shake: 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: null,
        sound: { family: 'tick', vol: 0.32, rate: 0.82, fallbackFreq: 320, priority: spec.audioPriority },
        pop: tag ? { text: tag, hex: '#f97316' } : { text: 'LOW POWER', hex: '#f97316' },
      };
  }
}

export function applySportJuice(
  cue: JuiceCue,
  opts: {
    hud?: JuiceHudTarget;
    burst?: (x: number, y: number, z: number, hex: string, count: number, speed: number) => void;
    hitStop?: (ms: number, scale?: number) => void;
    playSound?: (s: JuiceCue['sound']) => void;
    pos?: { x: number; y: number; z: number };
  },
) {
  if (cue.hitStopMs > 0) opts.hitStop?.(cue.hitStopMs, cue.hitStopScale);
  if (cue.shake > 0) opts.hud?.shake(cue.shake);
  if (cue.flashHex) opts.hud?.flash(cue.flashHex);
  if (cue.particles && opts.pos && cue.particleCap > 0) {
    const count = Math.min(cue.particleCap, cue.particles.count);
    if (count > 0) {
      opts.burst?.(opts.pos.x, opts.pos.y, opts.pos.z, cue.particles.hex, count, cue.particles.speed);
    }
  }
  if (cue.pop && opts.pos) {
    opts.hud?.pop(opts.pos.x, opts.pos.y + 0.22, cue.pop.text, cue.pop.hex, opts.pos.z);
  }
  opts.playSound?.(cue.sound);
}
