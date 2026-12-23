import type { Handedness } from './table-tennis-settings.ts';

export const TABLE_TENNIS_STAGES = [
  {
    stage: 1,
    title: 'Forehand warm-up',
    short: 'Forehand rallies',
    world: 'Sunlit Hall',
    rivalName: 'Pip',
    rivalColor: '#3fb0ff',
    rivalBack: '#154e80',
    rivalTag: 'Steady forehand trainer',
    instruction: 'Wait for the bounce on your table, then swing through the ball.',
    music: 'stadium',
    level: 0.3,
    sky: '#cbe2eb',
    ambient: '#fff4df',
    sun: '#fff4d8',
    power: 1.05,
    opponentSpeed: 2.3,
    opponentReach: 0.95,
    flightBase: 0.95,
  },
  {
    stage: 2,
    title: 'Wings & crossovers',
    short: 'Forehand + backhand',
    world: 'Practice Court',
    rivalName: 'Momo',
    rivalColor: '#ff4d6d',
    rivalBack: '#7c1a34',
    rivalTag: 'Alternates left & right lanes',
    instruction: 'Switch smoothly between forehand and backhand wings.',
    music: 'keeperCorners',
    level: 0.4,
    sky: '#c2dce7',
    ambient: '#fff0d6',
    sun: '#ffe8bf',
    power: 1.08,
    opponentSpeed: 2.75,
    opponentReach: 0.92,
    flightBase: 0.88,
  },
  {
    stage: 3,
    title: 'Corner targets',
    short: 'Aim for glowing corners',
    world: 'Club Match',
    rivalName: 'Ren',
    rivalColor: '#ffa63d',
    rivalBack: '#8a4a0b',
    rivalTag: 'Dares you into corner zones',
    instruction: 'Steer swings into glowing corner targets for bonus points.',
    music: 'keeperHeights',
    level: 0.5,
    sky: '#e5baa6',
    ambient: '#ffeade',
    sun: '#ffd5b2',
    power: 1.05,
    opponentSpeed: 3.15,
    opponentReach: 0.88,
    flightBase: 0.82,
  },
  {
    stage: 4,
    title: 'High loops & curve',
    short: 'Smash lobs · read curve',
    world: 'Golden Arena',
    rivalName: 'Curve',
    rivalColor: '#8a5cff',
    rivalBack: '#412099',
    rivalTag: 'Curls sideways spins & lobs',
    instruction: 'Smash high bouncing loops and track curved spins to the ring.',
    music: 'keeperCurve',
    level: 0.58,
    sky: '#7f93b8',
    ambient: '#e8f1ff',
    sun: '#eff5ff',
    power: 1.15,
    opponentSpeed: 3.55,
    opponentReach: 0.84,
    flightBase: 0.77,
  },
  {
    stage: 5,
    title: 'Championship rally',
    short: 'Mixed pace showdown',
    world: 'Finals Court',
    rivalName: 'Nova',
    rivalColor: '#ffd23f',
    rivalBack: '#8f6407',
    rivalTag: 'Fast finals pro racket',
    instruction: 'Anticipate deep drives, short drops and fast rallies.',
    music: 'keeperFinal',
    level: 0.65,
    sky: '#6e82aa',
    ambient: '#e4eeff',
    sun: '#eef4ff',
    power: 1.2,
    opponentSpeed: 4.05,
    opponentReach: 0.8,
    flightBase: 0.72,
  },
] as const;

export const tableTennisStage = (stage: number) =>
  TABLE_TENNIS_STAGES[Math.max(0, Math.min(4, Math.floor(stage) - 1))];

type FeedSpec = readonly [x: number, z: number, bend?: number, lob?: boolean];

// Feeds are authored for a right-handed player (+x forehand) and mirrored across x for left-handed play.
const STAGE1: FeedSpec[] = [[0.95, -2.7], [1.45, -2.5], [0.7, -2.9], [1.65, -2.4], [1.15, -2.6], [0.85, -2.8]];
const STAGE2: FeedSpec[] = [[1.25, -2.6], [-1.25, -2.6], [1.55, -2.5], [-1.55, -2.5], [0.75, -2.8], [-0.95, -2.7]];
const STAGE3: FeedSpec[] = [[1.75, -2.4], [-1.8, -2.4], [0.95, -3.1], [-1.35, -2.5], [1.95, -2.3], [-1.95, -2.3]];
const STAGE4: FeedSpec[] = [[1.35, -2.6, 0.45, false], [-1.35, -2.7, -0.45, false], [0.85, -2.9, 0, true], [-1.65, -2.4, 0.55, false], [1.75, -2.5, -0.55, false], [-0.65, -3.0, 0, true]];
const STAGE5: FeedSpec[] = [[1.65, -2.4, 0.5, false], [-1.85, -2.5, -0.5, false], [0.7, -3.3, 0, true], [-1.25, -2.3, 0.65, false], [1.95, -2.7, -0.65, false], [-1.65, -3.1, 0.4, true]];
const FINALE: FeedSpec[] = [[1.9, -2.4, 0.6, false], [-1.9, -2.4, -0.6, false], [0.85, -2.9, 0, true], [-2.0, -2.3, 0.7, false], [2.0, -2.5, -0.7, false]];

const TARGET_PATTERN = [-1.8, 1.8, -1.4, 1.4, 0] as const;

export function tableTennisFeed(stage: number, index: number, t: number, practice: boolean, hand: Handedness) {
  const s = Math.max(1, Math.min(5, Math.floor(stage)));
  const mirror = hand === 'left' ? -1 : 1;
  const finale = !practice && s === 5 && t >= 48;
  const pattern = practice
    ? [[0.95, -2.75], [1.2, -2.65]] as FeedSpec[]
    : finale
      ? FINALE
      : [STAGE1, STAGE2, STAGE3, STAGE4, STAGE5][s - 1];
  const [rawX, z, rawBend = 0, lob = false] = pattern[index % pattern.length];
  const x = rawX * mirror;
  const bend = rawBend * mirror;
  const targetZone = !practice && s >= 3 ? TARGET_PATTERN[index % TARGET_PATTERN.length] * mirror : null;
  const drill = practice ? 'Practice' : finale ? 'Final rally' : tableTennisStage(s).short;
  return { x, z, bend, lob, targetZone, finale, drill };
}
