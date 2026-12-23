import type { Scene } from '../../engine.ts';
import { createTableTennisTool } from './table-tennis-tool.ts';
import { PADDLE_SKINS, type PaddleSkin } from './table-tennis-progression.ts';
import type { Handedness } from './table-tennis-settings.ts';

/** Table Tennis paddle wrapper backed by the shared quaternion-slerped PlayCanvas sport tool rig. */
export function tableTennisPaddle(scene: Scene, hand: Handedness, skin: PaddleSkin = PADDLE_SKINS[0]) {
  return createTableTennisTool(scene, hand, skin, 'paddle');
}
