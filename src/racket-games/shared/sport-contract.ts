/** Shared racket & target sport contract for Air Racket Games. */
export type RacketSportId = 'tabletennis' | 'tennis' | 'squash' | 'badminton' | 'golf';

export type SwingWindowSpec = {
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  minSpeed: number;
  rearmRatio: number;
};

export type RacketSportContract = {
  id: RacketSportId;
  displayName: string;
  grip: 'single-hand' | 'dual-hand-midpoint';
  hasNet: boolean;
  hasWalls: boolean;
  supportsSpin: boolean;
  supportsTossServe: boolean;
  supportsDoubles: boolean;
  swingWindow: SwingWindowSpec;
  reuseShare: number;
};

export const RACKET_SPORT_CONTRACTS: Record<RacketSportId, RacketSportContract> = {
  tabletennis: {
    id: 'tabletennis',
    displayName: 'Table Tennis',
    grip: 'single-hand',
    hasNet: true,
    hasWalls: false,
    supportsSpin: true,
    supportsTossServe: true,
    supportsDoubles: false,
    swingWindow: { startupMs: 45, activeMs: 140, recoveryMs: 180, minSpeed: 0.75, rearmRatio: 0.45 },
    reuseShare: 0.78,
  },
  tennis: {
    id: 'tennis',
    displayName: 'Lawn Tennis',
    grip: 'single-hand',
    hasNet: true,
    hasWalls: false,
    supportsSpin: true,
    supportsTossServe: true,
    supportsDoubles: true,
    swingWindow: { startupMs: 70, activeMs: 190, recoveryMs: 260, minSpeed: 0.9, rearmRatio: 0.42 },
    reuseShare: 0.76,
  },
  squash: {
    id: 'squash',
    displayName: 'Squash',
    grip: 'single-hand',
    hasNet: false,
    hasWalls: true,
    supportsSpin: true,
    supportsTossServe: false,
    supportsDoubles: false,
    swingWindow: { startupMs: 50, activeMs: 165, recoveryMs: 200, minSpeed: 0.85, rearmRatio: 0.42 },
    reuseShare: 0.74,
  },
  badminton: {
    id: 'badminton',
    displayName: 'Badminton',
    grip: 'single-hand',
    hasNet: true,
    hasWalls: false,
    supportsSpin: false,
    supportsTossServe: false,
    supportsDoubles: true,
    swingWindow: { startupMs: 40, activeMs: 155, recoveryMs: 170, minSpeed: 0.85, rearmRatio: 0.4 },
    reuseShare: 0.74,
  },
  golf: {
    id: 'golf',
    displayName: 'Mini-Golf',
    grip: 'dual-hand-midpoint',
    hasNet: false,
    hasWalls: true,
    supportsSpin: false,
    supportsTossServe: false,
    supportsDoubles: false,
    swingWindow: { startupMs: 90, activeMs: 220, recoveryMs: 320, minSpeed: 0.35, rearmRatio: 0.35 },
    reuseShare: 0.72,
  },
};

/** Once-only swept contact guard so fast consecutive frames never double-hit the same ball. */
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
