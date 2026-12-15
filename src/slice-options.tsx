import { useState } from 'react';
import {
  SLICE_TUNING,
  saveSliceSettings,
  sliceSettings,
  sliceStageNote,
  type SliceDifficulty,
  type SliceSettings,
} from './slice-settings.ts';
import './slice-options.css';

const DIFFICULTIES: SliceDifficulty[] = ['chill', 'sport', 'pro'];

export function SliceOptions({ stage }: { stage: number }) {
  const [settings, setSettings] = useState<SliceSettings>(sliceSettings);

  const commit = (next: SliceSettings) => {
    saveSliceSettings(next);
    setSettings(next);
  };

  const tune = SLICE_TUNING[settings.difficulty];

  return (
    <div className="slice-options">
      <div className="slice-options-stage">
        <small>STAGE {stage} / 5 · ORCHARD PACE</small>
        <strong>{sliceStageNote(stage)}</strong>
      </div>
      <fieldset>
        <legend>Blade Difficulty</legend>
        <div className="seg">
          {DIFFICULTIES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={settings.difficulty === id}
              onClick={() => commit({ ...settings, difficulty: id })}
            >
              {SLICE_TUNING[id].label}
            </button>
          ))}
        </div>
        <p className="slice-options-note">{tune.note}</p>
      </fieldset>
      <label className="slice-blitz-choice">
        <input
          type="checkbox"
          checked={settings.blitzBounty}
          onChange={(e) => commit({ ...settings, blitzBounty: e.target.checked })}
        />
        <span>
          2-Player Speed Blitz
          <small>Stars, 5× streaks & 3+ slashes steal +10 Blitz bonus in Versus</small>
        </span>
      </label>
    </div>
  );
}
