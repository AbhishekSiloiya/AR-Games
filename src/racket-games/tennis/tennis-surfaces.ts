import { SPORT_PHYSICS, type SportPhysicsProfile } from '../../sport-physics.ts';

export type TennisSurfaceId = 'grass' | 'clay' | 'hard' | 'night';

export type TennisSurfaceSpec = {
  id: TennisSurfaceId;
  name: string;
  shortName: string;
  tagline: string;
  skyTop: string;
  skyBottom: string;
  fogHex: string;
  courtHex: string;
  stripeHex: string;
  apronHex: string;
  lineHex: string;
  wallHex: string;
  wallAccentHex: string;
  standHex: string;
  netHex: string;
  ballHex: string;
  ballTrailHex: string;
  racketTrailHex: string;
  dustHex: string;
  sunHex: string;
  sunIntensity: number;
  ambientIntensity: number;
  isNight: boolean;
  /** Surface physics overrides applied over SPORT_PHYSICS.tennis. */
  physics: SportPhysicsProfile;
  /** Recommended soundtrack option. */
  musicMode: 'procedural-grass' | 'funky-disco' | 'city-loop' | 'ascend-loop';
  bounceSfxRate: number;
  bounceSfxFamily: string;
  backdropUrl: string;
  cardUrl: string;
  stats: { speedLabel: string; speedPct: number; bounceLabel: string; bouncePct: number; spinLabel: string; spinPct: number };
};

const base = SPORT_PHYSICS.tennis;

export const TENNIS_SURFACES: Record<TennisSurfaceId, TennisSurfaceSpec> = {
  grass: {
    id: 'grass',
    name: 'Championship Grass',
    shortName: 'Grass',
    tagline: 'Fast, low skidding bounce · golden ball streak',
    skyTop: '#5ca9e6',
    skyBottom: '#dceefb',
    fogHex: '#cde5f5',
    courtHex: '#3f8a36',
    stripeHex: '#4f9c41',
    apronHex: '#2f6d2c',
    lineHex: '#f8fafc',
    wallHex: '#184e38',
    wallAccentHex: '#6b3fa0',
    standHex: '#284a3e',
    netHex: '#1e293b',
    ballHex: '#e9f72e',
    ballTrailHex: '#ffd84d',
    racketTrailHex: '#fde047',
    dustHex: '#dcfce7',
    sunHex: '#fff6d8',
    sunIntensity: 1.55,
    ambientIntensity: 0.78,
    isNight: false,
    physics: { ...base, drag: 0.24, restitution: 0.68, magnusLift: base.magnusLift * 0.85, magnusCurve: base.magnusCurve * 0.85 },
    musicMode: 'procedural-grass',
    bounceSfxRate: 0.92,
    bounceSfxFamily: 'impactSoft_medium',
    backdropUrl: '/assets/racket-games/tennis/stadium-grass.jpg',
    cardUrl: '/assets/racket-games/tennis/card-grass.jpg',
    stats: { speedLabel: 'Fast', speedPct: 90, bounceLabel: 'Low', bouncePct: 45, spinLabel: '0.85×', spinPct: 65 },
  },
  clay: {
    id: 'clay',
    name: 'Parisian Red Clay',
    shortName: 'Red Clay',
    tagline: 'High bouncing rallies · terracotta dust puffs',
    skyTop: '#6cb2ea',
    skyBottom: '#fae5cb',
    fogHex: '#f0dbc1',
    courtHex: '#c85a32',
    stripeHex: '#be522c',
    apronHex: '#b34b28',
    lineHex: '#fffdf7',
    wallHex: '#1d563c',
    wallAccentHex: '#84cc16',
    standHex: '#d6c3ad',
    netHex: '#3b241c',
    ballHex: '#f2ff3d',
    ballTrailHex: '#fde047',
    racketTrailHex: '#fb923c',
    dustHex: '#e08b65',
    sunHex: '#ffe8bf',
    sunIntensity: 1.65,
    ambientIntensity: 0.82,
    isNight: false,
    physics: { ...base, drag: 0.34, restitution: 0.82, magnusLift: base.magnusLift * 1.3, magnusCurve: base.magnusCurve * 1.25 },
    musicMode: 'funky-disco',
    bounceSfxRate: 0.78,
    bounceSfxFamily: 'impactWood_medium',
    backdropUrl: '/assets/racket-games/tennis/stadium-clay.jpg',
    cardUrl: '/assets/racket-games/tennis/card-clay.jpg',
    stats: { speedLabel: 'Med-Slow', speedPct: 55, bounceLabel: 'High', bouncePct: 92, spinLabel: '1.30×', spinPct: 95 },
  },
  hard: {
    id: 'hard',
    name: 'Championship Blue Hard',
    shortName: 'Blue Hard',
    tagline: 'True even bounce · electric cyan racket arc',
    skyTop: '#4aa3ea',
    skyBottom: '#e0f2fe',
    fogHex: '#cfe9f8',
    courtHex: '#2563a8',
    stripeHex: '#2b6cb3',
    apronHex: '#3e848d',
    lineHex: '#ffffff',
    wallHex: '#1b3e5a',
    wallAccentHex: '#38bdf8',
    standHex: '#cbd5e1',
    netHex: '#0f172a',
    ballHex: '#f4ff38',
    ballTrailHex: '#38bdf8',
    racketTrailHex: '#22d3ee',
    dustHex: '#bae6fd',
    sunHex: '#fff9eb',
    sunIntensity: 1.6,
    ambientIntensity: 0.8,
    isNight: false,
    physics: { ...base, drag: 0.28, restitution: 0.76 },
    musicMode: 'city-loop',
    bounceSfxRate: 1.22,
    bounceSfxFamily: 'impactWood_medium',
    backdropUrl: '/assets/racket-games/tennis/stadium-hard.jpg',
    cardUrl: '/assets/racket-games/tennis/card-hard.jpg',
    stats: { speedLabel: 'Med-Fast', speedPct: 76, bounceLabel: 'True', bouncePct: 72, spinLabel: '1.00×', spinPct: 74 },
  },
  night: {
    id: 'night',
    name: 'Night Finals Arena',
    shortName: 'Night Pro',
    tagline: 'Floodlit stadium · golden serve ribbon & crowd roar',
    skyTop: '#0f1730',
    skyBottom: '#29396b',
    fogHex: '#1c284d',
    courtHex: '#244b85',
    stripeHex: '#295492',
    apronHex: '#4f7a3e',
    lineHex: '#f8fafc',
    wallHex: '#172340',
    wallAccentHex: '#fbbf24',
    standHex: '#1e293b',
    netHex: '#0b1120',
    ballHex: '#f9ff47',
    ballTrailHex: '#fbbf24',
    racketTrailHex: '#facc15',
    dustHex: '#fef08a',
    sunHex: '#fff3cc',
    sunIntensity: 1.45,
    ambientIntensity: 0.62,
    isNight: true,
    physics: { ...base, drag: 0.26, restitution: 0.78, magnusLift: base.magnusLift * 1.12, magnusCurve: base.magnusCurve * 1.12 },
    musicMode: 'ascend-loop',
    bounceSfxRate: 1.32,
    bounceSfxFamily: 'impactWood_heavy',
    backdropUrl: '/assets/racket-games/tennis/stadium-night.jpg',
    cardUrl: '/assets/racket-games/tennis/card-night.jpg',
    stats: { speedLabel: 'Fast', speedPct: 86, bounceLabel: 'Snappy', bouncePct: 78, spinLabel: '1.12×', spinPct: 84 },
  },
};

export const TENNIS_SURFACE_LIST: readonly TennisSurfaceSpec[] = [
  TENNIS_SURFACES.grass,
  TENNIS_SURFACES.clay,
  TENNIS_SURFACES.hard,
  TENNIS_SURFACES.night,
];
