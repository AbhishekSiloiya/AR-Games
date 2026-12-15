export type JackDifficulty = 'chill' | 'sport' | 'pro';

export type JackSettings = {
  difficulty: JackDifficulty;
  bountyDuel: boolean;
};

export type JackTuning = {
  label: string;
  descentScale: number;
  pulseSpeed: number;
  diveDuration: number;
  note: string;
};

const STORAGE_KEY = 'romp.jack.v1';

export const JACK_TUNING: Record<JackDifficulty, JackTuning> = {
  chill: {
    label: 'Chill',
    descentScale: 0.78,
    pulseSpeed: 15,
    diveDuration: 1.15,
    note: 'Slower alien descent & wider reaction window on dives',
  },
  sport: {
    label: 'Sport',
    descentScale: 1,
    pulseSpeed: 17,
    diveDuration: 0.95,
    note: 'Classic orbital pacing & balanced dive speed',
  },
  pro: {
    label: 'Pro',
    descentScale: 1.26,
    pulseSpeed: 20,
    diveDuration: 0.78,
    note: 'Hyper waves, rapid dives & blisteringly fast plasma shots',
  },
};

export const JACK_STAGE_NOTES: readonly string[] = [
  'Cadet Orbit · steady scout waves & clean Starfall charge',
  'Nebula Rush · mixed darts & earlier Purple Rapid ships',
  'Commander Alert · armored 8-hit flagships enter rotation',
  'Hyperdrive Sector · faster formations & tighter dive lines',
  'Galactic Finale · relentless arcade onslaught & max pace',
];

const DEFAULT_SETTINGS: JackSettings = {
  difficulty: 'sport',
  bountyDuel: true,
};

export function normalizeJackSettings(raw: unknown): JackSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const q = raw as { difficulty?: unknown; bountyDuel?: unknown };
  const difficulty: JackDifficulty =
    q.difficulty === 'chill' || q.difficulty === 'sport' || q.difficulty === 'pro'
      ? q.difficulty
      : DEFAULT_SETTINGS.difficulty;
  const bountyDuel =
    typeof q.bountyDuel === 'boolean' ? q.bountyDuel : DEFAULT_SETTINGS.bountyDuel;
  return { difficulty, bountyDuel };
}

export function jackSettings(): JackSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeJackSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveJackSettings(settings: JackSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeJackSettings(settings)));
  } catch {
    /* private mode */
  }
}

export function jackStageNote(stage: number): string {
  const idx = Math.max(0, Math.min(JACK_STAGE_NOTES.length - 1, Math.floor(stage) - 1));
  return JACK_STAGE_NOTES[idx];
}
