// Single reusable contract for Moon racket & target sports:
// Table Tennis -> Tennis -> Badminton -> Mini-Golf.
// Unifies swing timing windows, once-only swept contact IDs, physics profiles,
// grip mode, and HUD slots so future sports reuse >= 70% of the core engine.
import { SPORT_PHYSICS, type SportId, type SportPhysicsProfile } from './sport-physics.ts';

export type SwingWindowSpec = {
  /** Preparation window before contact can register (ms). */
  startupMs: number;
  /** Live hit window where swept contact succeeds (ms). */
  activeMs: number;
  /** Cooldown before the next swing can arm (ms). */
  recoveryMs: number;
  /** Minimum normalized hand/club speed required to trigger a valid swing. */
  minSpeed: number;
  /** Hysteresis fraction of minSpeed required before re-arming. */
  rearmRatio: number;
};

export type SportHudSlots = {
  brand: 'top-left';
  score: 'top-left-stack';
  cue: 'top-center';
  tools: 'top-right';
  power: 'cue-pips-or-bottom-left';
  vitals: 'top-left-hearts' | 'none';
};

export type SportSharedModules = readonly [
  'sport-input',
  'sport-physics',
  'sport-juice',
  'sport-progression',
  'sport-hud-slots',
];

export type SportContract = {
  id: SportId;
  displayName: string;
  grip: 'single-hand' | 'dual-hand-midpoint';
  hasNet: boolean;
  supportsSpin: boolean;
  supportsTossServe: boolean;
  swingWindow: SwingWindowSpec;
  physics: SportPhysicsProfile;
  hudSlots: SportHudSlots;
  sharedModules: SportSharedModules;
  /** Estimated share of runtime code reused from shared sport modules (target >= 0.70). */
  reuseShare: number;
};

const SHARED_CORE: SportSharedModules = [
  'sport-input',
  'sport-physics',
  'sport-juice',
  'sport-progression',
  'sport-hud-slots',
];

const DEFAULT_HUD_SLOTS: SportHudSlots = {
  brand: 'top-left',
  score: 'top-left-stack',
  cue: 'top-center',
  tools: 'top-right',
  power: 'cue-pips-or-bottom-left',
  vitals: 'none',
};

export const SPORT_CONTRACTS: Record<SportId, SportContract> = {
  tabletennis: {
    id: 'tabletennis',
    displayName: 'Table Tennis',
    grip: 'single-hand',
    hasNet: true,
    supportsSpin: true,
    supportsTossServe: true,
    swingWindow: { startupMs: 45, activeMs: 140, recoveryMs: 180, minSpeed: 0.75, rearmRatio: 0.45 },
    physics: SPORT_PHYSICS.tabletennis,
    hudSlots: DEFAULT_HUD_SLOTS,
    sharedModules: SHARED_CORE,
    reuseShare: 0.78,
  },
  tennis: {
    id: 'tennis',
    displayName: 'Tennis',
    grip: 'single-hand',
    hasNet: true,
    supportsSpin: true,
    supportsTossServe: true,
    swingWindow: { startupMs: 70, activeMs: 190, recoveryMs: 260, minSpeed: 0.9, rearmRatio: 0.42 },
    physics: SPORT_PHYSICS.tennis,
    hudSlots: DEFAULT_HUD_SLOTS,
    sharedModules: SHARED_CORE,
    reuseShare: 0.76,
  },
  badminton: {
    id: 'badminton',
    displayName: 'Badminton',
    grip: 'single-hand',
    hasNet: true,
    supportsSpin: false,
    supportsTossServe: false,
    swingWindow: { startupMs: 40, activeMs: 155, recoveryMs: 170, minSpeed: 0.85, rearmRatio: 0.4 },
    physics: SPORT_PHYSICS.badminton,
    hudSlots: DEFAULT_HUD_SLOTS,
    sharedModules: SHARED_CORE,
    reuseShare: 0.74,
  },
  golf: {
    id: 'golf',
    displayName: 'Mini-Golf',
    grip: 'dual-hand-midpoint',
    hasNet: false,
    supportsSpin: false,
    supportsTossServe: false,
    swingWindow: { startupMs: 90, activeMs: 220, recoveryMs: 320, minSpeed: 0.35, rearmRatio: 0.35 },
    physics: SPORT_PHYSICS.golf,
    hudSlots: { ...DEFAULT_HUD_SLOTS, vitals: 'none' },
    sharedModules: SHARED_CORE,
    reuseShare: 0.72,
  },
};

/**
 * Guarantees once-only swept contact resolution per (swingId, targetId) pair
 * so a fast frame sequence never registers a double-hit on the same ball or shuttle.
 */
export function createSweptContactGate() {
  const consumed = new Set<string>();
  return {
    consume(swingId: number | string, targetId: number | string): boolean {
      const key = `${swingId}:${targetId}`;
      if (consumed.has(key)) return false;
      consumed.add(key);
      return true;
    },
    has(swingId: number | string, targetId: number | string): boolean {
      return consumed.has(`${swingId}:${targetId}`);
    },
    reset() {
      consumed.clear();
    },
    get size() {
      return consumed.size;
    },
  };
}
