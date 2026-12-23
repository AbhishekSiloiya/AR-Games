import { useState } from 'react';
import { playUiCue } from '../../audio.ts';
import { activePaddleSkin, PADDLE_SKINS, selectPaddleSkin, tableTennisProgress, tableTennisQuests, type PaddleSkinId } from './table-tennis-progression.ts';
import {
  saveTableTennisSettings,
  tableTennisSettings,
  type Handedness,
  type TableTennisMatchMode,
  type TableTennisPace,
  type TableTennisSettings,
} from './table-tennis-settings.ts';
import { tableTennisStage } from './table-tennis-stages.ts';
import './table-tennis-options.css';

export function TableTennisOptions({
  stage = 1,
  mode,
  onChange,
}: {
  stage?: number;
  mode?: string;
  onChange?: (mode: string) => void;
}) {
  const [settings, setSettings] = useState<TableTennisSettings>(() => ({
    ...tableTennisSettings(),
    matchMode: mode === 'arcade' ? 'arcade' : mode === 'set' ? 'set' : tableTennisSettings().matchMode,
  }));
  const [progress, setProgress] = useState(tableTennisProgress);
  const lesson = tableTennisStage(stage);
  const skin = activePaddleSkin(progress);

  const update = (patch: Partial<TableTennisSettings>) => {
    playUiCue('toggle');
    const next = saveTableTennisSettings(patch);
    setSettings(next);
    if (patch.matchMode !== undefined) {
      onChange?.(next.matchMode === 'arcade' ? 'arcade' : '');
    }
  };

  const equip = (id: PaddleSkinId) => {
    playUiCue('pick');
    setProgress(selectPaddleSkin(id));
  };

  return (
    <div className="tt-hub-options">
      <div className="tt-hub-lesson">
        <small>STAGE {stage} / 5 · VS {lesson.rivalName.toUpperCase()}</small>
        <h3>{lesson.title}</h3>
        <p>{lesson.instruction}</p>
      </div>

      <fieldset>
        <legend>Paddle hand</legend>
        <div className="seg">
          {(['left', 'right'] as Handedness[]).map((h) => (
            <button
              key={h}
              type="button"
              data-hand={h}
              aria-pressed={settings.hand === h}
              onClick={() => update({ hand: h })}
            >
              {h === 'left' ? 'Left-handed' : 'Right-handed'}
            </button>
          ))}
        </div>
        <p>{settings.hand ? `Mapped to your ${settings.hand} wrist; opposite hand tosses serves.` : 'Pick now or raise your hand during camera setup.'}</p>
      </fieldset>

      <fieldset>
        <legend>Ball speed</legend>
        <div className="seg">
          {(['chill', 'sport', 'pro'] as TableTennisPace[]).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={settings.pace === p}
              onClick={() => update({ pace: p })}
            >
              {p[0].toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Match format</legend>
        <div className="seg">
          {([
            ['set', 'First to 5'],
            ['arcade', '60s Rally'],
          ] as [TableTennisMatchMode, string][]).map(([m, label]) => (
            <button
              key={m}
              type="button"
              aria-pressed={settings.matchMode === m}
              onClick={() => update({ matchMode: m })}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Paddle locker · {skin.name}</legend>
        <div className="tt-hub-skins">
          {PADDLE_SKINS.map((s) => {
            const unlocked = progress.unlocked.includes(s.id);
            const equipped = progress.selectedSkin === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={equipped}
                disabled={!unlocked}
                title={unlocked ? `Equip ${s.name}` : `Locked: ${s.unlockHint}`}
                onClick={() => equip(s.id)}
              >
                <i style={{ background: s.frontHex, borderColor: s.edgeHex }} />
                <span>{s.name}</span>
              </button>
            );
          })}
        </div>
        <p>{tableTennisQuests(progress).filter((q) => !q.done)[0]?.label ?? 'All unlock quests complete!'}</p>
      </fieldset>

      <label>
        <input
          type="checkbox"
          checked={settings.circles}
          onChange={(e) => update({ circles: e.target.checked })}
        />
        Show target rings
      </label>

      <label>
        <input
          type="checkbox"
          checked={settings.practice}
          onChange={(e) => update({ practice: e.target.checked })}
        />
        Practice warm-up first <small>Up to 12 seconds · no score</small>
      </label>
    </div>
  );
}
