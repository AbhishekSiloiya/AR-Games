export type RacketSkinId = 'classic' | 'emerald' | 'clay' | 'neon' | 'gold';

export type RacketSkin = {
  id: RacketSkinId;
  name: string;
  frameHex: string;
  stringHex: string;
  trailHex: string;
  unlockHint: string;
};

export const RACKET_SKINS: readonly RacketSkin[] = [
  { id: 'classic', name: 'Club Classic', frameHex: '#e2e8f0', stringHex: '#f8fafc', trailHex: '#fde047', unlockHint: 'Starter racket' },
  { id: 'emerald', name: 'Centre Grass', frameHex: '#84cc16', stringHex: '#dcfce7', trailHex: '#fde047', unlockHint: 'Win 1 match' },
  { id: 'clay', name: 'Terra Spin', frameHex: '#f97316', stringHex: '#ffedd5', trailHex: '#fb923c', unlockHint: 'Hit 10 rally streak' },
  { id: 'neon', name: 'Azure Arc', frameHex: '#38bdf8', stringHex: '#e0f2fe', trailHex: '#22d3ee', unlockHint: 'Score 3 Aces' },
  { id: 'gold', name: 'Finals Gold', frameHex: '#facc15', stringHex: '#fef9c3', trailHex: '#fbbf24', unlockHint: 'Win a Pro match' },
] as const;

export type TennisProgress = {
  v: 1;
  selectedSkin: RacketSkinId;
  unlocked: RacketSkinId[];
  wins: number;
  proWins: number;
  aces: number;
  bestRally: number;
  surfacesWon: string[];
};

export const TENNIS_PROGRESS_KEY = 'air.racket.tennis.progress.v1';

const defaultProgress = (): TennisProgress => ({
  v: 1,
  selectedSkin: 'classic',
  unlocked: ['classic'],
  wins: 0,
  proWins: 0,
  aces: 0,
  bestRally: 0,
  surfacesWon: [],
});

export function tennisProgress(): TennisProgress {
  try {
    const raw = JSON.parse(localStorage.getItem(TENNIS_PROGRESS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return defaultProgress();
    const validIds = new Set(RACKET_SKINS.map((s) => s.id));
    const unlocked = Array.isArray(raw.unlocked)
      ? raw.unlocked.filter((id: unknown): id is RacketSkinId => typeof id === 'string' && validIds.has(id as RacketSkinId))
      : ['classic'];
    if (!unlocked.includes('classic')) unlocked.unshift('classic');
    const selectedSkin =
      typeof raw.selectedSkin === 'string' && unlocked.includes(raw.selectedSkin as RacketSkinId)
        ? (raw.selectedSkin as RacketSkinId)
        : 'classic';
    return {
      v: 1,
      selectedSkin,
      unlocked,
      wins: Math.max(0, Number(raw.wins) || 0),
      proWins: Math.max(0, Number(raw.proWins) || 0),
      aces: Math.max(0, Number(raw.aces) || 0),
      bestRally: Math.max(0, Number(raw.bestRally) || 0),
      surfacesWon: Array.isArray(raw.surfacesWon) ? raw.surfacesWon.filter((s: unknown): s is string => typeof s === 'string') : [],
    };
  } catch {
    return defaultProgress();
  }
}

export function selectTennisSkin(id: RacketSkinId): TennisProgress {
  const cur = tennisProgress();
  if (!cur.unlocked.includes(id)) return cur;
  const next = { ...cur, selectedSkin: id };
  try {
    localStorage.setItem(TENNIS_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode failures.
  }
  return next;
}

export function activeTennisSkin(): RacketSkin {
  const p = tennisProgress();
  return RACKET_SKINS.find((s) => s.id === p.selectedSkin) ?? RACKET_SKINS[0];
}

export function recordTennisMatch(result: {
  won: boolean;
  pro: boolean;
  surface: string;
  aces: number;
  bestRally: number;
}): { progress: TennisProgress; newlyUnlocked: RacketSkin[] } {
  const cur = tennisProgress();
  const surfacesWon =
    result.won && !cur.surfacesWon.includes(result.surface)
      ? [...cur.surfacesWon, result.surface]
      : cur.surfacesWon;
  const next: TennisProgress = {
    ...cur,
    wins: cur.wins + (result.won ? 1 : 0),
    proWins: cur.proWins + (result.won && result.pro ? 1 : 0),
    aces: cur.aces + Math.max(0, result.aces),
    bestRally: Math.max(cur.bestRally, result.bestRally),
    surfacesWon,
    unlocked: [...cur.unlocked],
  };

  const newlyUnlocked: RacketSkin[] = [];
  const grant = (id: RacketSkinId) => {
    if (!next.unlocked.includes(id)) {
      next.unlocked.push(id);
      const skin = RACKET_SKINS.find((s) => s.id === id);
      if (skin) newlyUnlocked.push(skin);
    }
  };
  if (next.wins >= 1) grant('emerald');
  if (next.bestRally >= 10) grant('clay');
  if (next.aces >= 3) grant('neon');
  if (next.proWins >= 1) grant('gold');

  try {
    localStorage.setItem(TENNIS_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
  return { progress: next, newlyUnlocked };
}
