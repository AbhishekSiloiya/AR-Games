import { toggleFullscreen } from '../../fullscreen.ts';
import type { TableTennisState, Wing } from './table-tennis-rules.ts';
import { tableTennisStage } from './table-tennis-stages.ts';
import type { Handedness } from './table-tennis-settings.ts';
import './table-tennis-hud.css';

const put = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value;
};
const data = (el: HTMLElement, key: string, value: string) => {
  if (el.dataset[key] !== value) el.dataset[key] = value;
};

export function tableTennisHud(stageHost: HTMLElement, stageNumber: number, hand: Handedness, onPause?: () => void, physicalRacket = false) {
  const lesson = tableTennisStage(stageNumber);
  stageHost.classList.add('tt-stage');
  document.body.classList.add('tt-live');

  const root = document.createElement('div');
  root.className = 'tt-hud';
  root.dataset.hand = hand;
  root.innerHTML = `
    <div class="tt-brand">
      <small>STAGE ${stageNumber} / 5 · VS ${lesson.rivalName.toUpperCase()}</small>
      <b>TABLE TENNIS</b>
      <span>${lesson.rivalTag} · ${hand === 'left' ? 'LEFT' : 'RIGHT'}</span>
    </div>
    <div class="tt-score">
      <small>${hand === 'left' ? 'LEFT HAND · SCORE' : 'RIGHT HAND · SCORE'}</small>
      <b>0</b>
      <span class="tt-rally">RALLY 0 · BEST 0</span>
    </div>
    <div class="tt-cue">
      <small>${lesson.world.toUpperCase()}</small>
      <strong>READY</strong>
      <span>${lesson.instruction}</span>
      <div class="tt-streak"><i></i><i></i><i></i></div>
    </div>
    <div class="tt-tools">
      <span class="tt-clock">FIRST TO 5</span>
      <button type="button" class="tt-fs" aria-label="Toggle fullscreen">⛶</button>
      <button type="button" class="tt-pause" aria-label="Pause game">Ⅱ</button>
    </div>
    <div class="tt-recovery" role="status" aria-live="polite" hidden>
      <strong>Step into view</strong>
      <small>Rally paused · returns automatically</small>
    </div>
    <button type="button" class="tt-skip" hidden>Skip practice</button>
  `;

  const scoreHead = root.querySelector('.tt-score small')!;
  const scoreEl = root.querySelector('.tt-score b')!;
  const rallyEl = root.querySelector('.tt-rally')!;
  const cueLabel = root.querySelector('.tt-cue small')!;
  const cueTitle = root.querySelector('.tt-cue strong')!;
  const cueHint = root.querySelector('.tt-cue > span')!;
  const clockEl = root.querySelector('.tt-clock')!;
  const dots = [...root.querySelectorAll<HTMLElement>('.tt-streak i')];
  const recoveryEl = root.querySelector<HTMLElement>('.tt-recovery')!;
  const recoveryTitle = recoveryEl.querySelector('strong')!;
  const skipBtn = root.querySelector<HTMLButtonElement>('.tt-skip')!;

  let onSkip = () => {};
  skipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onSkip();
  });
  root.querySelector('.tt-fs')!.addEventListener('click', (e) => {
    e.stopPropagation();
    void toggleFullscreen();
  });
  root.querySelector('.tt-pause')!.addEventListener('click', (e) => {
    if (!onPause) return;
    e.stopPropagation();
    onPause();
  });

  stageHost.append(root);

  let feedbackTimer = 0;
  let feedbackText = '';
  let feedbackSub = '';
  let feedbackKind = 'idle';

  return {
    root,
    onSkip(fn: () => void) {
      onSkip = fn;
    },
    flashCallout(title: string, sub: string, kind: 'hit' | 'smash' | 'ace' | 'miss' | 'early', duration = 0.85) {
      feedbackText = title;
      feedbackSub = sub;
      feedbackKind = kind;
      feedbackTimer = duration;
    },
    update(
      s: TableTennisState,
      dt: number,
      t: number,
      opts: { paused: boolean; recovering: boolean; recoveryReason: string; practiceLeft: number | null },
    ) {
      feedbackTimer = Math.max(0, feedbackTimer - dt);
      data(root, 'practice', String(opts.practiceLeft !== null));
      data(root, 'paused', String(opts.paused || opts.recovering));
      data(root, 'phase', feedbackTimer > 0 ? feedbackKind : s.phase);
      data(root, 'power', String(!s.practice && s.powerReady));

      if (s.practice) {
        put(scoreHead, 'WARM-UP HITS');
        put(scoreEl, `${s.practiceHits}/3`);
        put(rallyEl, 'PRACTICE · NO SCORE');
      } else if (s.matchMode === 'set') {
        put(scoreHead, `YOU VS ${lesson.rivalName.toUpperCase()}`);
        put(scoreEl, `${s.playerPoints} : ${s.opponentPoints}`);
        put(rallyEl, s.powerReady ? '⚡ GOLDEN POWER READY!' : `PTS ${s.score} · STREAK ${s.streak}`);
      } else {
        put(scoreHead, `${hand === 'left' ? 'LEFT' : 'RIGHT'} HAND · SCORE`);
        put(scoreEl, String(s.score));
        put(rallyEl, s.powerReady ? '⚡ GOLDEN POWER READY!' : `RALLY ${s.streak} · BEST ${s.bestStreak}`);
      }
      put(
        clockEl,
        opts.practiceLeft !== null
          ? `${Math.ceil(opts.practiceLeft)}s`
          : s.matchMode === 'set'
            ? `SET TO ${s.targetPoints}`
            : `${Math.max(0, Math.ceil(60 - Math.max(0, t)))}s`,
      );
      skipBtn.hidden = opts.practiceLeft === null;

      recoveryEl.hidden = !opts.recovering || opts.paused;
      if (!recoveryEl.hidden) put(recoveryTitle, opts.recoveryReason || 'Step into view');

      const wingLabel = (w: Wing | '') => (w ? w.toUpperCase() : '');
      if (opts.paused) {
        put(cueLabel, 'PAUSED');
        put(cueTitle, 'GAME PAUSED');
        put(cueHint, 'Tap Keep playing to resume your rally');
      } else if (opts.recovering) {
        put(cueLabel, 'TRACKING PAUSED');
        put(cueTitle, physicalRacket ? 'FINDING YOUR RACKET' : 'FINDING YOUR HAND');
        put(cueHint, opts.recoveryReason || 'Keep torso and paddle hand in view');
      } else if (t < 0 && opts.practiceLeft === null) {
        const left = Math.max(1, Math.ceil(-t));
        put(cueLabel, `STAGE ${s.stage} / 5 · ${lesson.world.toUpperCase()}`);
        put(cueTitle, String(left));
        put(cueHint, lesson.instruction);
      } else if (feedbackTimer > 0) {
        put(cueLabel, opts.practiceLeft !== null ? 'PRACTICE' : s.drill.toUpperCase());
        put(cueTitle, feedbackText);
        put(cueHint, feedbackSub);
      } else if (s.phase === 'tossHold') {
        const tossSide = s.hand === 'right' ? 'LEFT' : 'RIGHT';
        put(cueLabel, 'YOUR SERVE · BALL IN HAND');
        put(cueTitle, 'TOSS TO SERVE!');
        put(cueHint, `Lift your ${tossSide} hand to toss—or swing paddle`);
      } else if (s.phase === 'tossFlight') {
        put(cueLabel, 'BALL IN THE AIR');
        put(cueTitle, 'SWING TO SERVE!');
        put(cueHint, 'Strike the ball cleanly across the table');
      } else if (s.phase === 'toStrike') {
        const wing: Wing = (s.bounceX * (s.hand === 'left' ? -1 : 1) >= -0.15) ? 'forehand' : 'backhand';
        put(cueLabel, s.lob ? 'HIGH LOOP · SMASH CHANCE' : 'BALL BOUNCED');
        put(cueTitle, `SWING ${wingLabel(wing)}`);
        put(cueHint, s.lob ? 'Strike cleanly at the peak!' : 'Swing through the ball');
      } else if (s.phase === 'toBounce') {
        put(cueLabel, opts.practiceLeft !== null ? `PRACTICE · ${Math.ceil(opts.practiceLeft)}s` : s.drill.toUpperCase());
        put(cueTitle, 'WATCH THE BOUNCE');
        put(cueHint, 'Wait for the bounce before swinging');
      } else if (s.phase === 'toOpponent') {
        put(cueLabel, s.lastWing ? `${wingLabel(s.lastWing)} RETURN` : 'IN PLAY');
        put(cueTitle, 'NICE RETURN!');
        put(cueHint, 'Reset toward center ready stance');
      } else {
        put(cueLabel, opts.practiceLeft !== null ? 'PRACTICE · NO SCORE' : lesson.world.toUpperCase());
        put(cueTitle, 'PADDLE UP');
        put(cueHint, lesson.instruction);
      }

      const pips = s.powerReady ? 3 : s.powerCharge;
      dots.forEach((dot, i) => data(dot, 'on', String(!s.practice && i < pips)));
    },
    dispose() {
      root.remove();
      stageHost.classList.remove('tt-stage');
      document.body.classList.remove('tt-live');
    },
  };
}
