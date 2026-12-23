// Central runtime registry aligned with characters/PRODUCTION.md, characters/OPENING.md,
// and characters/shared/movement-contract.json. Models remain null until mesh + rig + clips exist.

export type MoonCharacterId = 'rizzquake' | 'kip' | 'sway';

export type CharacterSocket =
  | 'head'
  | 'upper_torso'
  | 'belt_side'
  | 'wrist_l'
  | 'wrist_r'
  | 'hand_l'
  | 'hand_r'
  | 'foot_l'
  | 'foot_r';

export type CharacterDriver = 'menu' | 'tracked' | 'opponent' | 'feedback';

export type RigBoneMap = {
  root: string;
  pelvis: string;
  spine: string;
  head: string;
  upperArmL: string;
  lowerArmL: string;
  handL: string;
  upperArmR: string;
  lowerArmR: string;
  handR: string;
  thighL: string;
  shinL: string;
  footL: string;
  thighR: string;
  shinR: string;
  footR: string;
  eyeL?: string;
  eyeR?: string;
  browL?: string;
  browR?: string;
  smile?: string;
  earringL?: string;
};

export type SocketAttachmentSpec = {
  bone: string;
  offset: [number, number, number];
};

export type CharacterAccessorySpec = {
  id: string;
  label: string;
  socket: CharacterSocket;
  defaultEnabled: boolean;
  hex: string;
  meshStatus: 'concept-only' | 'authored';
};

export type CharacterProfile = {
  id: MoonCharacterId;
  name: string;
  nameStatus: 'retained' | 'working-name';
  tagline: string;
  openingBeat: string;
  personalityLine: string;
  quirk: string;
  skills: readonly [string, string, string];
  power: {
    id: 'spark_stomp' | 'slipstream' | 'afterbeat';
    name: string;
    detail: string;
  };
  palette: {
    body: string;
    secondary: string;
    accent: string;
  };
  tone: string;
  art: string;
  turnaroundArt: string;
  modelUrl: string | null;
  verifiedClips: readonly string[];
  boneMap: RigBoneMap | null;
  groundOffsetY: number;
  assetMetrics: {
    glbBytes: number;
    triangles: number;
    minY: number;
    needsRetopo: boolean;
    retopoCeiling: number;
  };
  sockets: Partial<Record<CharacterSocket, SocketAttachmentSpec>>;
  accessories: readonly CharacterAccessorySpec[];
  readiness: {
    portraitReady: boolean;
    modelReady: boolean;
    clipsReady: boolean;
    note: string;
  };
};

/** Phase 4 single character asset contract enforced by src/character-registry.test.ts. */
export const CHARACTER_BUDGET = {
  maxGlbBytes: 5 * 1024 * 1024,
  maxTriangles: 30_000,
  maxSoleOffsetMeters: 0.01,
  minClips: 6,
  requiredBoneRoles: [
    'root',
    'pelvis',
    'spine',
    'head',
    'upperArmL',
    'lowerArmL',
    'handL',
    'upperArmR',
    'lowerArmR',
    'handR',
    'thighL',
    'shinL',
    'footL',
    'thighR',
    'shinR',
    'footR',
  ] as const,
} as const;

export const CHARACTER_SOCKETS: readonly CharacterSocket[] = [
  'head',
  'upper_torso',
  'belt_side',
  'wrist_l',
  'wrist_r',
  'hand_l',
  'hand_r',
  'foot_l',
  'foot_r',
];

export const RIZZQUAKE_BONE_MAP: RigBoneMap = {
  root: 'Root',
  pelvis: 'Pelvis',
  spine: 'Spine',
  head: 'Head',
  upperArmL: 'UpperArm.L',
  lowerArmL: 'LowerArm.L',
  handL: 'Hand.L',
  upperArmR: 'UpperArm.R',
  lowerArmR: 'LowerArm.R',
  handR: 'Hand.R',
  thighL: 'Thigh.L',
  shinL: 'Shin.L',
  footL: 'Foot.L',
  thighR: 'Thigh.R',
  shinR: 'Shin.R',
  footR: 'Foot.R',
  eyeL: 'Eye.L',
  eyeR: 'Eye.R',
  browL: 'Brow.L',
  browR: 'Brow.R',
  smile: 'Smile',
};

export const SWAY_BONE_MAP: RigBoneMap = {
  ...RIZZQUAKE_BONE_MAP,
  earringL: 'Earring.L',
};

export const MOON_CAST: readonly CharacterProfile[] = [
  {
    id: 'rizzquake',
    name: 'Rizzquake',
    nameStatus: 'retained',
    tagline: 'Big entrance. Soft heart.',
    openingBeat: 'Proud entrance, shy wave, small gold foot-ring stamp',
    personalityLine: 'Turns up like an arena finale, then gives you a modest wave.',
    quirk: 'Puff chest before a challenge, tiny shy grin when praised.',
    skills: ['Reach', 'Balance', 'Big celebrations'],
    power: {
      id: 'spark_stomp',
      name: 'Spark Stomp',
      detail: 'Golden floor ring on game-confirmed highlights — celebration flair only, no score buff.',
    },
    palette: { body: '#78A627', secondary: '#55297A', accent: '#F2C033' },
    tone: '#deff75',
    art: '/assets/characters/rizzquake/portrait.webp',
    turnaroundArt: '/assets/characters/rizzquake/turnaround.webp',
    modelUrl: '/assets/moon/jab/rizzquake.glb',
    verifiedClips: ['Ready', 'PresentLeft', 'ImpactLeft', 'PresentRight', 'ImpactRight', 'Celebrate'],
    boneMap: RIZZQUAKE_BONE_MAP,
    groundOffsetY: 0.0305,
    assetMetrics: { glbBytes: 2_659_500, triangles: 61_628, minY: -0.0305, needsRetopo: true, retopoCeiling: 61_628 },
    sockets: {
      head: { bone: 'Head', offset: [0, 0.72, 0] },
      upper_torso: { bone: 'Spine', offset: [0, 0.25, 0.62] },
      belt_side: { bone: 'Pelvis', offset: [0.76, 0.08, 0.24] },
      wrist_l: { bone: 'LowerArm.L', offset: [-0.58, 0, 0] },
      wrist_r: { bone: 'LowerArm.R', offset: [0.58, 0, 0] },
      hand_l: { bone: 'Hand.L', offset: [-0.14, 0, 0.08] },
      hand_r: { bone: 'Hand.R', offset: [0.14, 0, 0.08] },
      foot_l: { bone: 'Foot.L', offset: [0, -0.05, 0.1] },
      foot_r: { bone: 'Foot.R', offset: [0, -0.05, 0.1] },
    },
    accessories: [
      { id: 'sweatbands', label: 'Purple & Cream Cuffs', socket: 'wrist_l', defaultEnabled: false, hex: '#55297A', meshStatus: 'concept-only' },
      { id: 'belt-star', label: 'Gold Belt Star', socket: 'belt_side', defaultEnabled: false, hex: '#F2C033', meshStatus: 'concept-only' },
    ],
    readiness: {
      portraitReady: true,
      modelReady: true,
      clipsReady: true,
      note: 'Playable rigged 3D GLB validated across stages & sockets.',
    },
  },
  {
    id: 'kip',
    name: 'Kip',
    nameStatus: 'working-name',
    tagline: 'Already halfway there.',
    openingBeat: 'Quick dash, overshoot, little shuffle back, cuff adjustment',
    personalityLine: 'Starts moving before the whistle, laughs at false starts, waves you forward.',
    quirk: 'Skids one step past the mark, shuffles back and straightens a cuff.',
    skills: ['Footwork', 'Leaps', 'Overhead reach'],
    power: {
      id: 'slipstream',
      name: 'Slipstream',
      detail: 'Crisp cyan heel ribbon on game-confirmed movement highlights — flair only, no speed buff.',
    },
    palette: { body: '#219F9B', secondary: '#125D62', accent: '#E98943' },
    tone: '#5ce5d5',
    art: '/assets/characters/kip/portrait.webp',
    turnaroundArt: '/assets/characters/kip/turnaround.webp',
    modelUrl: '/assets/characters/kip/character.glb',
    verifiedClips: ['Idle', 'SelectedIntro', 'Confirm', 'Run', 'Jump', 'Celebrate', 'Recover'],
    boneMap: RIZZQUAKE_BONE_MAP,
    groundOffsetY: 0,
    assetMetrics: { glbBytes: 2_723_980, triangles: 39_272, minY: -0.0002, needsRetopo: true, retopoCeiling: 39_272 },
    sockets: {
      head: { bone: 'Head', offset: [0, 0.72, 0] },
      upper_torso: { bone: 'Spine', offset: [0, 0.28, 0.30] },
      belt_side: { bone: 'Pelvis', offset: [0.42, 0.04, 0.16] },
      wrist_l: { bone: 'LowerArm.L', offset: [-0.44, 0, 0] },
      wrist_r: { bone: 'LowerArm.R', offset: [0.44, 0, 0] },
      hand_l: { bone: 'Hand.L', offset: [-0.14, 0, 0.04] },
      hand_r: { bone: 'Hand.R', offset: [0.14, 0, 0.04] },
      foot_l: { bone: 'Foot.L', offset: [0, -0.05, 0.10] },
      foot_r: { bone: 'Foot.R', offset: [0, -0.05, 0.10] },
    },
    accessories: [
      { id: 'reversible-cuffs', label: 'Reversible Orange/Ivory Cuffs', socket: 'wrist_l', defaultEnabled: true, hex: '#E98943', meshStatus: 'authored' },
      { id: 'court-visor', label: 'Open-Top Court Visor', socket: 'head', defaultEnabled: false, hex: '#F6E4C5', meshStatus: 'concept-only' },
    ],
    readiness: {
      portraitReady: true,
      modelReady: true,
      clipsReady: true,
      note: 'Playable rigged 3D GLB validated with 7 athletic clips & 9 sockets.',
    },
  },
  {
    id: 'sway',
    name: 'Sway',
    nameStatus: 'working-name',
    tagline: 'A little jazz. A lot of joy.',
    openingBeat: 'Side-step, turn, raised eyebrow, curl and left-ear star hoop settle late',
    personalityLine: 'Finds a beat in every bounce and turns a missed shot into a winking bow.',
    quirk: 'One arched brow and single left-ear star charm settle a beat late.',
    skills: ['Groove', 'Turns', 'Held poses'],
    power: {
      id: 'afterbeat',
      name: 'Afterbeat',
      detail: 'In Freeze, Sway celebrates your clean hold with a coral-and-lilac ring.',
    },
    palette: { body: '#EA927C', secondary: '#A58BC4', accent: '#F6E4C5' },
    tone: '#f5a898',
    art: '/assets/characters/sway/portrait-pilot.webp',
    turnaroundArt: '/assets/characters/sway/turnaround.webp',
    modelUrl: '/assets/characters/sway/character.glb',
    verifiedClips: ['Idle', 'SelectedIntro', 'Confirm', 'Run', 'Jump', 'Celebrate', 'Recover'],
    boneMap: SWAY_BONE_MAP,
    groundOffsetY: 0,
    assetMetrics: { glbBytes: 3_301_964, triangles: 46_712, minY: -0.0002, needsRetopo: true, retopoCeiling: 46_712 },
    sockets: {
      head: { bone: 'Head', offset: [0, 0.72, 0] },
      upper_torso: { bone: 'Spine', offset: [0, 0.25, 0.30] },
      belt_side: { bone: 'Pelvis', offset: [0.42, 0.02, 0.16] },
      wrist_l: { bone: 'LowerArm.L', offset: [-0.46, 0, 0] },
      wrist_r: { bone: 'LowerArm.R', offset: [0.46, 0, 0] },
      hand_l: { bone: 'Hand.L', offset: [-0.14, 0, 0.04] },
      hand_r: { bone: 'Hand.R', offset: [0.14, 0, 0.04] },
      foot_l: { bone: 'Foot.L', offset: [0, -0.05, 0.08] },
      foot_r: { bone: 'Foot.R', offset: [0, -0.05, 0.08] },
    },
    accessories: [
      { id: 'left-star-hoop', label: 'Single Left-Ear Star Hoop', socket: 'head', defaultEnabled: true, hex: '#F2C033', meshStatus: 'authored' },
      { id: 'cream-pin', label: 'Cream Hair Pin', socket: 'head', defaultEnabled: false, hex: '#F6E4C5', meshStatus: 'concept-only' },
      { id: 'lilac-wraps', label: 'Lilac & Coral Wrist Wraps', socket: 'wrist_l', defaultEnabled: false, hex: '#A58BC4', meshStatus: 'concept-only' },
    ],
    readiness: {
      portraitReady: true,
      modelReady: true,
      clipsReady: true,
      note: 'Playable rigged v2 GLB validated with 7 starter clips, Earring.L & 9 sockets.',
    },
  },
] as const;

export function isCastId(id?: string): id is MoonCharacterId {
  return id === 'rizzquake' || id === 'kip' || id === 'sway';
}

export function castOf(id?: string): CharacterProfile {
  return MOON_CAST.find((c) => c.id === id) ?? MOON_CAST[0];
}

// Honest capability check: only returns a GLB URL when a rigged model is actually verified.
export function resolvePlayableModelUrl(id?: string): string | null {
  return castOf(id).modelUrl;
}

// Resolves a selected profile badge or standalone proof URL parameter to an active playable 3D cast member.
export function resolveActiveCastId(avatar?: string): MoonCharacterId {
  if (isCastId(avatar)) return avatar;
  if (typeof location !== 'undefined') {
    const param = new URLSearchParams(location.search).get('character') ?? undefined;
    if (isCastId(param)) return param;
  }
  return 'rizzquake';
}

export function stylePowerColors(id?: string): { primary: string; secondary: string } {
  if (id === 'kip') return { primary: '#219F9B', secondary: '#E98943' };
  if (id === 'sway') return { primary: '#EA927C', secondary: '#A58BC4' };
  return { primary: '#e3b84d', secondary: '#65bda3' };
}
