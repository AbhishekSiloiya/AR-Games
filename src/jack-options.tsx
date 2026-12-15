import { useState } from 'react';
import {
  JACK_TUNING,
  jackSettings,
  jackStageNote,
  saveJackSettings,
  type JackDifficulty,
  type JackSettings,
} from './jack-settings.ts';
import './jack-options.css';

const DIFFICULTIES: JackDifficulty[] = ['chill', 'sport', 'pro'];

export function JackOptions({ stage }: { stage: number }) {
  const [settings, setSettings] = useState<JackSettings>(jackSettings);

  const commit = (next: JackSettings) => {
    saveJackSettings(next);
    setSettings(next);
  };

  const tune = JACK_TUNING[settings.difficulty];

  return (
    <div className="jack-options">
      <div className="jack-options-stage">
        <small>SECTOR {stage} / 5 · ARCADE BRIEFING</small>
        <strong>{jackStageNote(stage)}</strong>
      </div>
      <fieldset>
        <legend>Arcade Difficulty</legend>
        <div className="seg">
          {DIFFICULTIES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={settings.difficulty === id}
              onClick={() => commit({ ...settings, difficulty: id })}
            >
              {JACK_TUNING[id].label}
            </button>
          ))}
        </div>
        <p className="jack-options-note">{tune.note}</p>
      </fieldset>
      <label className="jack-bounty-choice">
        <input
          type="checkbox"
          checked={settings.bountyDuel}
          onChange={(e) => commit({ ...settings, bountyDuel: e.target.checked })}
        />
        <span>
          2-Player Sector Bounty
          <small>First player to clear a Wave or destroy a Commander steals +15 pts</small>
        </span>
      </label>
    </div>
  );
}
