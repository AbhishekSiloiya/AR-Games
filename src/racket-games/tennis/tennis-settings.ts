import { defaultPartnerFor, defaultRivalsFor, ensureUniqueLineup, type TennisAthleteId } from './tennis-cast.ts';
import type { TennisSurfaceId } from './tennis-surfaces.ts';

export type Handedness = 'left' | 'right';
export type TennisPace = 'chill' | 'club' | 'pro';
export type TennisMatchFormat = 'practice' | 'rally' | 'quick' | 'bo3' | 'bo5';
export type TennisFootwork = 'assisted' | 'body-led';
export type TennisTeamMode = 'singles' | 'solo-doubles' | 'coop-doubles';
export type TennisMusicChoice = 'auto' | 'procedural' | 'funky-disco' | 'city-loop' | 'ascend-loop' | 'off';

export type TennisSettings = {
  hand: Handedness | null;
  p2Hand: Handedness;
  surface: TennisSurfaceId;
  pace: TennisPace;
  format: TennisMatchFormat;
  teamMode: TennisTeamMode;
  footwork: TennisFootwork;
  hero: TennisAthleteId;
  partner: TennisAthleteId;
  rival: TennisAthleteId;
  rival2: TennisAthleteId;
  music: TennisMusicChoice;
  targetGuides: boolean;
  finalSetSuperTiebreak: boolean;
};

export const TENNIS_SETTINGS_KEY = 'air.racket.tennis.settings.v1';

const isAthlete = (v: unknown): v is TennisAthleteId =>
  v === 'leo' || v === 'maya' || v === 'kai' || v === 'zoe';
const isSurface = (v: unknown): v is TennisSurfaceId =>
  v === 'grass' || v === 'clay' || v === 'hard' || v === 'night';
const isPace = (v: unknown): v is TennisPace => v === 'chill' || v === 'club' || v === 'pro';
const isFormat = (v: unknown): v is TennisMatchFormat =>
  v === 'practice' || v === 'rally' || v === 'quick' || v === 'bo3' || v === 'bo5';
const isTeamMode = (v: unknown): v is TennisTeamMode =>
  v === 'singles' || v === 'solo-doubles' || v === 'coop-doubles';
const isMusic = (v: unknown): v is TennisMusicChoice =>
  v === 'auto' || v === 'procedural' || v === 'funky-disco' || v === 'city-loop' || v === 'ascend-loop' || v === 'off';

export function defaultTennisSettings(): TennisSettings {
  const [rival, rival2] = defaultRivalsFor('leo', 'maya');
  return {
    hand: null,
    p2Hand: 'right',
    surface: 'grass',
    pace: 'club',
    format: 'quick',
    teamMode: 'singles',
    footwork: 'assisted',
    hero: 'leo',
    partner: defaultPartnerFor('leo'),
    rival,
    rival2,
    music: 'auto',
    targetGuides: true,
    finalSetSuperTiebreak: true,
  };
}

export function paceProfile(pace: TennisPace) {
  if (pace === 'chill') {
    return { ballSpeed: 0.8, minSwing: 0.58, assist: 0.88, forgivingNet: true, rivalSkill: 0.52, activeMs: 240 };
  }
  if (pace === 'pro') {
    return { ballSpeed: 1.28, minSwing: 1.05, assist: 0.25, forgivingNet: false, rivalSkill: 0.9, activeMs: 135 };
  }
  return { ballSpeed: 1.0, minSwing: 0.82, assist: 0.62, forgivingNet: false, rivalSkill: 0.72, activeMs: 190 };
}

export function dominantHandIndex(hand: Handedness): 0 | 1 {
  return hand === 'left' ? 0 : 1;
}

export function offHandIndex(hand: Handedness): 0 | 1 {
  return hand === 'left' ? 1 : 0;
}

export function tennisSettings(): TennisSettings {
  const fallback = defaultTennisSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(TENNIS_SETTINGS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return fallback;
    const hero = isAthlete(raw.hero) ? raw.hero : fallback.hero;
    const rawPartner = isAthlete(raw.partner) ? raw.partner : defaultPartnerFor(hero);
    const [defR1, defR2] = defaultRivalsFor(hero, rawPartner);
    const lineup = ensureUniqueLineup({
      hero,
      partner: rawPartner,
      rival: isAthlete(raw.rival) ? raw.rival : defR1,
      rival2: isAthlete(raw.rival2) ? raw.rival2 : defR2,
    });
    return {
      hand: raw.hand === 'left' || raw.hand === 'right' ? raw.hand : null,
      p2Hand: raw.p2Hand === 'left' || raw.p2Hand === 'right' ? raw.p2Hand : 'right',
      surface: isSurface(raw.surface) ? raw.surface : fallback.surface,
      pace: isPace(raw.pace) ? raw.pace : fallback.pace,
      format: isFormat(raw.format) ? raw.format : fallback.format,
      teamMode: isTeamMode(raw.teamMode) ? raw.teamMode : fallback.teamMode,
      footwork: raw.footwork === 'body-led' ? 'body-led' : 'assisted',
      ...lineup,
      music: isMusic(raw.music) ? raw.music : fallback.music,
      targetGuides: typeof raw.targetGuides === 'boolean' ? raw.targetGuides : fallback.targetGuides,
      finalSetSuperTiebreak:
        typeof raw.finalSetSuperTiebreak === 'boolean' ? raw.finalSetSuperTiebreak : fallback.finalSetSuperTiebreak,
    };
  } catch {
    return fallback;
  }
}

let sessionSettingsOverride: TennisSettings | null = null;

/** Temporary in-memory override (e.g. Quick Play) that never mutates persisted preferences. */
export function setSessionTennisSettings(override: TennisSettings | null) {
  sessionSettingsOverride = override;
}

export function activeTennisSettings(): TennisSettings {
  return sessionSettingsOverride ?? tennisSettings();
}

export function saveTennisSettings(patch: Partial<TennisSettings>): TennisSettings {
  const next = { ...tennisSettings(), ...patch };
  try {
    localStorage.setItem(TENNIS_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Private browsing or quota full; keep working in memory.
  }
  return next;
}
