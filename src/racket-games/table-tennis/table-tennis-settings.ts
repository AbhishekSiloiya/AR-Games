export type Handedness = 'left' | 'right';
export type TableTennisPace = 'chill' | 'sport' | 'pro';
export type TableTennisMatchMode = 'set' | 'arcade';
export type TableTennisSettings = {
  hand: Handedness | null;
  input: 'hand' | 'racket';
  pace: TableTennisPace;
  matchMode: TableTennisMatchMode;
  circles: boolean;
  practice: boolean;
};

const KEY = 'air.racket.tabletennis.settings.v1';

/** Normalize stored Table Tennis preferences; an unset hand stays null so we ask explicitly. */
export function normalizeTableTennisSettings(value: Partial<TableTennisSettings> | null | undefined): TableTennisSettings {
  const hand: Handedness | null = value?.hand === 'left' ? 'left' : value?.hand === 'right' ? 'right' : null;
  const pace: TableTennisPace = value?.pace === 'chill' || value?.pace === 'pro' ? value.pace : 'sport';
  const matchMode: TableTennisMatchMode = value?.matchMode === 'arcade' ? 'arcade' : 'set';
  return {
    hand,
    input: value?.input === 'racket' ? 'racket' : 'hand',
    pace,
    matchMode,
    circles: value?.circles !== false,
    practice: value?.practice !== false,
  };
}

export function tableTennisSettings(): TableTennisSettings {
  try {
    return normalizeTableTennisSettings(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null'));
  } catch {
    return normalizeTableTennisSettings(null);
  }
}

export function saveTableTennisSettings(next: Partial<TableTennisSettings>) {
  const merged = normalizeTableTennisSettings({ ...tableTennisSettings(), ...next });
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(merged));
  } catch {
    // Session preference still applies when storage is unavailable.
  }
  return merged;
}

export const dominantHandIndex = (hand: Handedness): 0 | 1 => (hand === 'left' ? 0 : 1);
export const offHandIndex = (hand: Handedness): 0 | 1 => (hand === 'left' ? 1 : 0);

export const dominantJoints = (hand: Handedness) =>
  hand === 'left'
    ? { shoulder: 11, elbow: 13, wrist: 15 }
    : { shoulder: 12, elbow: 14, wrist: 16 };

export const paceFactor = (pace: TableTennisPace) => (pace === 'chill' ? 0.85 : pace === 'pro' ? 1.18 : 1);
