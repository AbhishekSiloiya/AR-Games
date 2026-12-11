// Shared "Step 3 · Juice" engine contract across MOON games and UI flows:
// 1. Screen shake on hits  2. Particles on pickups & milestones
// 3. Sound for every action 4. Tight <50ms multi-channel feedback loop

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
  | 'pickup';

export type JuicePolicy = {
  effectsOn: boolean;
  reducedMotion: boolean;
  streak?: number;
  points?: number;
  label?: string;
  accentHex?: string;
};

export type JuiceCue = {
  shake: number;
  flashHex: string | null;
  hitStopMs: number;
  hitStopScale: number;
  particles: { count: number; speed: number; hex: string } | null;
  sound: { family: string; vol: number; rate: number; fallbackFreq: number };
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
  const visualOn = policy.effectsOn && !policy.reducedMotion;
  const streak = Math.max(0, Math.floor(policy.streak ?? 0));
  const rateBump = Math.min(0.35, streak * 0.035);
  const ptsText = policy.points && policy.points > 0 ? `+${policy.points}` : '';
  const tag = policy.label ? `${policy.label}${ptsText ? ` ${ptsText}` : ''}` : ptsText;

  switch (action) {
    case 'toss':
      return {
        shake: 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: 8, speed: 2.8, hex: '#ffd84d' } : null,
        sound: { family: 'impactSoft_heavy', vol: 0.26, rate: 1.45, fallbackFreq: 520 },
        pop: null,
      };
    case 'hit':
      return {
        shake: visualOn ? 0.12 : 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: 10, speed: 4.2, hex: policy.accentHex ?? '#7ef7df' } : null,
        sound: { family: 'impactWood_heavy', vol: 0.45, rate: 1.04 + rateBump, fallbackFreq: 660 },
        pop: tag ? { text: tag, hex: policy.accentHex ?? '#ffffff' } : null,
      };
    case 'spin':
      return {
        shake: visualOn ? 0.22 : 0,
        flashHex: visualOn ? (policy.accentHex ?? '#7dd3fc') : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: 14, speed: 4.8, hex: policy.accentHex ?? '#7dd3fc' } : null,
        sound: { family: 'impactWood_heavy', vol: 0.5, rate: 1.18 + rateBump, fallbackFreq: 760 },
        pop: tag ? { text: tag, hex: policy.accentHex ?? '#ffda66' } : null,
      };
    case 'target':
      return {
        shake: visualOn ? 0.28 : 0,
        flashHex: visualOn ? '#ffda66' : null,
        hitStopMs: 25,
        hitStopScale: 0.2,
        particles: visualOn ? { count: 16, speed: 5.2, hex: '#ffda66' } : null,
        sound: { family: 'select', vol: 0.52, rate: 1.2 + rateBump, fallbackFreq: 880 },
        pop: tag ? { text: tag, hex: '#ffda66' } : { text: 'TARGET!', hex: '#ffda66' },
      };
    case 'power-arm':
      return {
        shake: visualOn ? 0.18 : 0,
        flashHex: visualOn ? '#ffd23f' : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: 14, speed: 4.8, hex: '#ffd23f' } : null,
        sound: { family: 'powerUp', vol: 0.36, rate: 1.05, fallbackFreq: 980 },
        pop: { text: 'GOLDEN POWER READY!', hex: '#ffd23f' },
      };
    case 'pickup':
      return {
        shake: visualOn ? 0.14 : 0,
        flashHex: null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: 16, speed: 5.0, hex: policy.accentHex ?? '#fde047' } : null,
        sound: { family: 'select', vol: 0.5, rate: 1.1 + Math.min(0.4, streak * 0.08), fallbackFreq: 820 },
        pop: tag ? { text: tag, hex: policy.accentHex ?? '#fde047' } : null,
      };
    case 'smash':
      return {
        shake: visualOn ? 0.52 : 0,
        flashHex: visualOn ? '#ffd84d' : null,
        hitStopMs: 50,
        hitStopScale: 0.12,
        particles: visualOn ? { count: 18, speed: 6.0, hex: '#ffd84d' } : null,
        sound: { family: 'powerUp', vol: 0.4, rate: 1.15, fallbackFreq: 920 },
        pop: tag ? { text: tag, hex: '#ffd84d' } : { text: 'SMASH!', hex: '#ffd84d' },
      };
    case 'power':
      return {
        shake: visualOn ? 0.65 : 0,
        flashHex: visualOn ? '#ffd23f' : null,
        hitStopMs: 45,
        hitStopScale: 0.14,
        particles: visualOn ? { count: 22, speed: 6.2, hex: '#ffd23f' } : null,
        sound: { family: 'powerUp', vol: 0.48, rate: 1.25, fallbackFreq: 1040 },
        pop: tag ? { text: tag, hex: '#ffd23f' } : { text: 'GOLDEN POWER!', hex: '#ffd23f' },
      };
    case 'ace':
      return {
        shake: visualOn ? 0.8 : 0,
        flashHex: visualOn ? '#ffda66' : null,
        hitStopMs: 35,
        hitStopScale: 0.2,
        particles: visualOn ? { count: 24, speed: 6.5, hex: '#ffda66' } : null,
        sound: { family: 'confirmation', vol: 0.62, rate: 1.05, fallbackFreq: 1100 },
        pop: tag ? { text: tag, hex: '#ffda66' } : { text: 'ACE!', hex: '#ffda66' },
      };
    case 'net':
      return {
        shake: visualOn ? 0.35 : 0,
        flashHex: visualOn ? '#fb7185' : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: visualOn ? { count: 10, speed: 3.2, hex: '#fb7185' } : null,
        sound: { family: 'impactSoft_heavy', vol: 0.24, rate: 0.72, fallbackFreq: 240 },
        pop: { text: 'NET!', hex: '#fb7185' },
      };
    case 'miss':
      return {
        shake: visualOn ? 0.32 : 0,
        flashHex: visualOn ? '#ef4444' : null,
        hitStopMs: 0,
        hitStopScale: 1,
        particles: null,
        sound: { family: 'impactSoft_heavy', vol: 0.18, rate: 0.68, fallbackFreq: 210 },
        pop: policy.label ? { text: policy.label, hex: '#ef4444' } : null,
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
  if (cue.particles && opts.pos) {
    opts.burst?.(opts.pos.x, opts.pos.y, opts.pos.z, cue.particles.hex, cue.particles.count, cue.particles.speed);
  }
  if (cue.pop && opts.pos) {
    opts.hud?.pop(opts.pos.x, opts.pos.y + 0.22, cue.pop.text, cue.pop.hex, opts.pos.z);
  }
  opts.playSound?.(cue.sound);
}
