/** Dedicated Lawn Tennis cast matching the Wii-Sports arcade concepts (4 unique players for 2v2 Doubles). */
export type TennisAthleteId = 'leo' | 'maya' | 'kai' | 'zoe';

export type TennisAthleteProfile = {
  id: TennisAthleteId;
  name: string;
  gender: 'boy' | 'girl';
  styleTag: string;
  handDefault: 'right' | 'left';
  hairStyle: 'short' | 'ponytail' | 'spiky' | 'bob';
  bottomStyle: 'shorts' | 'skirt';
  visor: boolean;
  skinHex: string;
  hairHex: string;
  shirtHex: string;
  trimHex: string;
  bottomHex: string;
  shoeHex: string;
  racketHex: string;
  trailHex: string;
  portraitUrl: string;
  /** Slot for future high-detail rigged GLB upgrade without changing gameplay code. */
  glbUrl: string | null;
};

export const TENNIS_CAST: readonly TennisAthleteProfile[] = [
  {
    id: 'leo',
    name: 'Leo',
    gender: 'boy',
    styleTag: 'Grass Ace · Power Drive',
    handDefault: 'right',
    hairStyle: 'short',
    bottomStyle: 'shorts',
    visor: false,
    skinHex: '#e6b894',
    hairHex: '#5c3b28',
    shirtHex: '#84cc16',
    trimHex: '#6d28d9',
    bottomHex: '#5b21b6',
    shoeHex: '#f8fafc',
    racketHex: '#84cc16',
    trailHex: '#fde047',
    portraitUrl: '/assets/racket-games/tennis/portrait-leo.jpg',
    glbUrl: '/assets/racket-games/tennis/models/leo.glb',
  },
  {
    id: 'maya',
    name: 'Maya',
    gender: 'girl',
    styleTag: 'Clay Spin · Quick Footwork',
    handDefault: 'right',
    hairStyle: 'ponytail',
    bottomStyle: 'skirt',
    visor: true,
    skinHex: '#e9bd9d',
    hairHex: '#6b4226',
    shirtHex: '#fb7185',
    trimHex: '#c4b5fd',
    bottomHex: '#a78bfa',
    shoeHex: '#fdf2f8',
    racketHex: '#f472b6',
    trailHex: '#facc15',
    portraitUrl: '/assets/racket-games/tennis/portrait-maya.jpg',
    glbUrl: '/assets/racket-games/tennis/models/maya.glb',
  },
  {
    id: 'kai',
    name: 'Kai',
    gender: 'boy',
    styleTag: 'Hard Court · Net Charger',
    handDefault: 'right',
    hairStyle: 'spiky',
    bottomStyle: 'shorts',
    visor: false,
    skinHex: '#d9a47b',
    hairHex: '#4f3222',
    shirtHex: '#14b8a6',
    trimHex: '#f97316',
    bottomHex: '#0f766e',
    shoeHex: '#f8fafc',
    racketHex: '#22d3ee',
    trailHex: '#38bdf8',
    portraitUrl: '/assets/racket-games/tennis/portrait-kai.jpg',
    glbUrl: '/assets/racket-games/tennis/models/kai.glb',
  },
  {
    id: 'zoe',
    name: 'Zoe',
    gender: 'girl',
    styleTag: 'Pro Finals · Big Serve',
    handDefault: 'left',
    hairStyle: 'bob',
    bottomStyle: 'skirt',
    visor: true,
    skinHex: '#c68d65',
    hairHex: '#241c1b',
    shirtHex: '#1e3a8a',
    trimHex: '#facc15',
    bottomHex: '#1d4ed8',
    shoeHex: '#fefce8',
    racketHex: '#facc15',
    trailHex: '#fbbf24',
    portraitUrl: '/assets/racket-games/tennis/portrait-zoe.jpg',
    glbUrl: '/assets/racket-games/tennis/models/zoe.glb',
  },
] as const;

export function athleteOf(id?: string): TennisAthleteProfile {
  return TENNIS_CAST.find((a) => a.id === id) ?? TENNIS_CAST[0];
}

export function defaultPartnerFor(hero: TennisAthleteId): TennisAthleteId {
  return TENNIS_CAST.find((a) => a.id !== hero)?.id ?? 'maya';
}

export function defaultRivalsFor(hero: TennisAthleteId, partner?: TennisAthleteId): [TennisAthleteId, TennisAthleteId] {
  const pool = TENNIS_CAST.map((a) => a.id).filter((id) => id !== hero && id !== partner);
  return [pool[0] ?? 'kai', pool[1] ?? 'zoe'];
}

export type CastSlot = 'hero' | 'partner' | 'rival' | 'rival2';
export type CastLineup = {
  hero: TennisAthleteId;
  partner: TennisAthleteId;
  rival: TennisAthleteId;
  rival2: TennisAthleteId;
};

/** Assigns `id` to `slot` while keeping all 4 cast members unique by cleanly swapping duplicates. */
export function assignCastSlot(lineup: CastLineup, slot: CastSlot, id: TennisAthleteId): CastLineup {
  const prev = lineup[slot];
  if (prev === id) return lineup;
  const next: CastLineup = { ...lineup, [slot]: id };
  for (const other of ['hero', 'partner', 'rival', 'rival2'] as const) {
    if (other !== slot && next[other] === id) next[other] = prev;
  }
  return next;
}

/** Repairs any persisted lineup that has duplicate characters (e.g. older saved Leo vs Leo). */
export function ensureUniqueLineup(lineup: CastLineup): CastLineup {
  const used = new Set<TennisAthleteId>([lineup.hero]);
  const pick = (preferred: TennisAthleteId) => {
    if (!used.has(preferred)) {
      used.add(preferred);
      return preferred;
    }
    const free = TENNIS_CAST.find((a) => !used.has(a.id))!.id;
    used.add(free);
    return free;
  };
  return {
    hero: lineup.hero,
    partner: pick(lineup.partner),
    rival: pick(lineup.rival),
    rival2: pick(lineup.rival2),
  };
}
