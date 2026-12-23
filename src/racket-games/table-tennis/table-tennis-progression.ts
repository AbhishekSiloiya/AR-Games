import { createSportLockerStore, type SportQuestStatus } from '../../sport-progression.ts';

export type PaddleSkinId = 'classic' | 'ice' | 'solar' | 'carbon' | 'champion';

export type PaddleSkin = {
  id: PaddleSkinId;
  name: string;
  unlockHint: string;
  frontHex: string;
  backHex: string;
  edgeHex: string;
  trailHex: string;
};

export const PADDLE_SKINS: readonly PaddleSkin[] = [
  {
    id: 'classic',
    name: 'Classic Club',
    unlockHint: 'Starter paddle',
    frontHex: '#e84a4f',
    backHex: '#16233d',
    edgeHex: '#f8fafc',
    trailHex: '#7ef7df',
  },
  {
    id: 'ice',
    name: 'Neon Ice',
    unlockHint: 'Land 2 Slice chops',
    frontHex: '#38bdf8',
    backHex: '#0c4a6e',
    edgeHex: '#e0f2fe',
    trailHex: '#7dd3fc',
  },
  {
    id: 'solar',
    name: 'Solar Spin',
    unlockHint: 'Land 2 Topspin loops',
    frontHex: '#f97316',
    backHex: '#7c2d12',
    edgeHex: '#fef08a',
    trailHex: '#fbbf24',
  },
  {
    id: 'carbon',
    name: 'Shadow Carbon',
    unlockHint: 'Land 2 Backhands',
    frontHex: '#1e293b',
    backHex: '#0f172a',
    edgeHex: '#4ade80',
    trailHex: '#4ade80',
  },
  {
    id: 'champion',
    name: 'Royal Champion',
    unlockHint: 'Win a First-to-5 Set',
    frontHex: '#8b5cf6',
    backHex: '#3b0764',
    edgeHex: '#ffd23f',
    trailHex: '#ffd23f',
  },
] as const;

export type TableTennisProgress = {
  v: 1;
  selectedSkin: PaddleSkinId;
  unlocked: PaddleSkinId[];
  matches: number;
  wins: number;
  serves: number;
  slices: number;
  topspins: number;
  backhands: number;
  aces: number;
  bestStreak: number;
  stagesWon: number[];
};

export type MatchSummary = {
  stage: number;
  won: boolean;
  serves: number;
  slices: number;
  topspins: number;
  backhands: number;
  aces: number;
  bestStreak: number;
};

export type TableTennisQuest = SportQuestStatus;

const PROGRESS_KEY = 'air.racket.tabletennis.progress.v1';

export function defaultTableTennisProgress(): TableTennisProgress {
  return {
    v: 1,
    selectedSkin: 'classic',
    unlocked: ['classic'],
    matches: 0,
    wins: 0,
    serves: 0,
    slices: 0,
    topspins: 0,
    backhands: 0,
    aces: 0,
    bestStreak: 0,
    stagesWon: [],
  };
}

export function evaluateUnlocks(p: TableTennisProgress): PaddleSkinId[] {
  const set = new Set<PaddleSkinId>(['classic', ...p.unlocked]);
  if (p.slices >= 2) set.add('ice');
  if (p.topspins >= 2) set.add('solar');
  if (p.backhands >= 2) set.add('carbon');
  if (p.wins >= 1) set.add('champion');
  return PADDLE_SKINS.map((s) => s.id).filter((id) => set.has(id));
}

const nonNeg = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);

const lockerStore = createSportLockerStore<PaddleSkinId, PaddleSkin, TableTennisProgress>({
  storageKey: PROGRESS_KEY,
  skins: PADDLE_SKINS,
  defaultProgress: defaultTableTennisProgress,
  normalizeFields: (raw) => ({
    matches: nonNeg(raw.matches),
    wins: nonNeg(raw.wins),
    serves: nonNeg(raw.serves),
    slices: nonNeg(raw.slices),
    topspins: nonNeg(raw.topspins),
    backhands: nonNeg(raw.backhands),
    aces: nonNeg(raw.aces),
    bestStreak: nonNeg(raw.bestStreak),
    stagesWon: Array.isArray(raw.stagesWon)
      ? [...new Set(raw.stagesWon.filter((s): s is number => typeof s === 'number' && s >= 1 && s <= 5))]
      : [],
  }),
  evaluateUnlocks,
  questRules: [
    { id: 'slice-ice', label: 'Land 2 Slice chops', target: 2, reward: 'Neon Ice Paddle', value: (p) => p.slices },
    { id: 'spin-solar', label: 'Land 2 Topspin loops', target: 2, reward: 'Solar Spin Paddle', value: (p) => p.topspins },
    { id: 'backhand-carbon', label: 'Hit 2 Backhands', target: 2, reward: 'Shadow Carbon Paddle', value: (p) => p.backhands },
    { id: 'win-champ', label: 'Win a First-to-5 Set', target: 1, reward: 'Royal Champion Paddle', value: (p) => p.wins },
  ],
});

export const normalizeProgress = lockerStore.normalize;
export const tableTennisProgress = lockerStore.load;
export const saveTableTennisProgress = lockerStore.save;
export const selectPaddleSkin = lockerStore.selectSkin;
export const activePaddleSkin = lockerStore.activeSkin;
export const tableTennisQuests = lockerStore.quests;

export function recordTableTennisMatch(summary: MatchSummary): {
  progress: TableTennisProgress;
  newlyUnlocked: PaddleSkin[];
} {
  return lockerStore.applyProgressUpdate((cur) => ({
    ...cur,
    matches: cur.matches + 1,
    wins: cur.wins + (summary.won ? 1 : 0),
    serves: cur.serves + Math.max(0, summary.serves),
    slices: cur.slices + Math.max(0, summary.slices),
    topspins: cur.topspins + Math.max(0, summary.topspins),
    backhands: cur.backhands + Math.max(0, summary.backhands),
    aces: cur.aces + Math.max(0, summary.aces),
    bestStreak: Math.max(cur.bestStreak, Math.max(0, summary.bestStreak)),
    stagesWon: summary.won
      ? [...new Set([...cur.stagesWon, Math.max(1, Math.min(5, Math.floor(summary.stage)))])]
      : cur.stagesWon,
  }));
}
