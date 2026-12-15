export type SliceDifficulty = 'chill' | 'sport' | 'pro';

export type SliceSettings = {
  difficulty: SliceDifficulty;
  blitzBounty: boolean;
};

export type SliceTuning = {
  label: string;
  spawnScale: number;
  sliceSpeed: number;
  critSpeed: number;
  bombRate: number;
  gravityScale: number;
  reachMult: number;
  note: string;
};

const STORAGE_KEY = 'romp.slice.v1';

export const SLICE_TUNING: Record<SliceDifficulty, SliceTuning> = {
  chill: {
    label: 'Chill',
    spawnScale: 0.78,
    sliceSpeed: 3.8,
    critSpeed: 10.5,
    bombRate: 0.65,
    gravityScale: 0.85,
    reachMult: 1.15,
    note: 'Wider blades, gentler arcs & fewer bombs',
  },
  sport: {
    label: 'Sport',
    spawnScale: 1,
    sliceSpeed: 5,
    critSpeed: 12.5,
    bombRate: 1,
    gravityScale: 1,
    reachMult: 1,
    note: 'Balanced arcade speed & precision cuts',
  },
  pro: {
    label: 'Pro',
    spawnScale: 1.24,
    sliceSpeed: 6.2,
    critSpeed: 13.8,
    bombRate: 1.35,
    gravityScale: 1.12,
    reachMult: 0.92,
    note: 'Faster launches, crisp blades & high-stakes bombs',
  },
};

export const SLICE_STAGE_NOTES: readonly string[] = [
  'Warm-up orchard · clean singles, pairs & sweeping fans',
  'Stacked columns & rising arcs · aim for 3+ multi-slashes',
  'Fast fountains & daring bomb-split triples',
  'Tempo twists · Moon float & double-point Bomb storms',
  'Championship frenzy · nonstop fountains & mega melon finale',
];

const DEFAULT_SETTINGS: SliceSettings = {
  difficulty: 'sport',
  blitzBounty: true,
};

export function normalizeSliceSettings(raw: unknown): SliceSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const q = raw as { difficulty?: unknown; blitzBounty?: unknown };
  const difficulty: SliceDifficulty =
    q.difficulty === 'chill' || q.difficulty === 'sport' || q.difficulty === 'pro'
      ? q.difficulty
      : DEFAULT_SETTINGS.difficulty;
  const blitzBounty =
    typeof q.blitzBounty === 'boolean' ? q.blitzBounty : DEFAULT_SETTINGS.blitzBounty;
  return { difficulty, blitzBounty };
}

export function sliceSettings(): SliceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeSliceSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSliceSettings(settings: SliceSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeSliceSettings(settings)));
  } catch {
    /* private mode */
  }
}

export function sliceStageNote(stage: number): string {
  const index = Math.max(0, Math.min(SLICE_STAGE_NOTES.length - 1, Math.floor(stage) - 1));
  return SLICE_STAGE_NOTES[index];
}
