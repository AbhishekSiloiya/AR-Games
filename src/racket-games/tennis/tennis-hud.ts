import { toggleFullscreen } from '../../fullscreen.ts';
import { formatTennisGameCall, isBreakPoint, isSetOrMatchPoint, type TennisState } from './tennis-rules.ts';
import { TENNIS_SURFACES } from './tennis-surfaces.ts';
import './tennis-hud.css';

const put = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value;
};
const data = (el: HTMLElement, key: string, value: string) => {
  if (el.dataset[key] !== value) el.dataset[key] = value;
};

export function createTennisHud(
  stageHost: HTMLElement,
  heroName: string,
  rivalName: string,
  onPause?: () => void,
) {
  stageHost.classList.add('lt-stage');
  document.body.classList.add('lt-live');

  const root = document.createElement('div');
  root.className = 'lt-hud';
  root.innerHTML = `
    <div class="lt-board">
      <div class="lt-board-head">
        <span class="lt-venue">GRASS</span>
        <span class="lt-format">QUICK · CLUB</span>
      </div>
      <div class="lt-row lt-column-labels" aria-hidden="true"><b>PLAYER</b><span>S</span><span>G</span><span>PTS</span></div>
      <div class="lt-row lt-row-you">
        <b class="lt-name">${heroName}</b>
        <span class="lt-sets">0</span>
        <span class="lt-games">0</span>
        <span class="lt-pts">0</span>
      </div>
      <div class="lt-row lt-row-opp">
        <b class="lt-name">${rivalName}</b>
        <span class="lt-sets">0</span>
        <span class="lt-games">0</span>
        <span class="lt-pts">0</span>
      </div>
    </div>
    <div class="lt-cue">
      <small>SERVE</small>
      <strong>READY</strong>
      <span>Toss &amp; swing</span>
      <div class="lt-power"><i></i><i></i><i></i></div>
    </div>
    <div class="lt-warmup" hidden><b>WARM-UP</b><span>0 / 3 legal returns</span><button type="button">Skip warm-up</button></div>
    <div class="lt-tools">
      <span class="lt-call">LOVE ALL</span>
      <button type="button" class="lt-fs" aria-label="Toggle fullscreen">⛶</button>
      <button type="button" class="lt-pause" aria-label="Pause match">Ⅱ</button>
    </div>
    <div class="lt-recovery" role="status" aria-live="polite" hidden>
      <strong>Step into view</strong>
      <small>Rally paused · resumes automatically</small>
    </div>
    <div class="lt-badge" hidden>UPPER BODY ASSIST</div>
  `;

  const venueEl = root.querySelector('.lt-venue')!;
  const formatEl = root.querySelector('.lt-format')!;
  const pSets = root.querySelector('.lt-row-you .lt-sets')!;
  const pGames = root.querySelector('.lt-row-you .lt-games')!;
  const pPts = root.querySelector('.lt-row-you .lt-pts')!;
  const oSets = root.querySelector('.lt-row-opp .lt-sets')!;
  const oGames = root.querySelector('.lt-row-opp .lt-games')!;
  const oPts = root.querySelector('.lt-row-opp .lt-pts')!;
  const cueLabel = root.querySelector('.lt-cue small')!;
  const cueTitle = root.querySelector('.lt-cue strong')!;
  const cueHint = root.querySelector('.lt-cue > span')!;
  const callEl = root.querySelector('.lt-call')!;
  const pips = [...root.querySelectorAll<HTMLElement>('.lt-power i')];
  const recoveryEl = root.querySelector<HTMLElement>('.lt-recovery')!;
  const recoveryTitle = recoveryEl.querySelector('strong')!;
  const assistBadge = root.querySelector<HTMLElement>('.lt-badge')!;

  root.querySelector('.lt-fs')!.addEventListener('click', (e) => {
    e.stopPropagation();
    void toggleFullscreen();
  });
  root.querySelector('.lt-pause')!.addEventListener('click', (e) => {
    if (!onPause) return;
    e.stopPropagation();
    onPause();
  });

  stageHost.append(root);

  let toastTimer = 0;
  let toastTitle = '';
  let toastSub = '';
  let toastKind = 'idle';

  const ptText = (raw: number, opp: number, inTb: boolean) => {
    if (inTb) return String(raw);
    if (raw >= 3 && opp >= 3) {
      if (raw === opp) return '40';
      return raw > opp ? 'AD' : '40';
    }
    return ['0', '15', '30', '40'][Math.min(3, raw)];
  };

  return {
    root,
    setWarmupSkip(callback: () => void) { root.querySelector('.lt-warmup button')?.addEventListener('click',callback); },
    setWarmup(active: boolean, hits: number) {
      const el = root.querySelector<HTMLElement>('.lt-warmup')!;
      el.hidden = !active;
      put(el.querySelector('span')!, `${Math.min(3,hits)} / 3 legal returns`);
    },
    flash(title: string, sub: string, kind: 'hit' | 'power' | 'point' | 'fault' = 'hit', dur = 1.0) {
      toastTitle = title;
      toastSub = sub;
      toastKind = kind;
      toastTimer = dur;
    },
    update(
      s: TennisState,
      dt: number,
      opts: { paused: boolean; recovering: boolean; reason: string; upperBodyOnly: boolean },
    ) {
      toastTimer = Math.max(0, toastTimer - dt);
      const surface = TENNIS_SURFACES[s.surface];
      const m = s.match;
      data(root, 'surface', s.surface);
      data(root, 'phase', s.contactReady ? 'power' : (s.phase==='toStrike'||s.phase==='toBounce') ? 'idle' : toastTimer>0?toastKind:s.phase);
      data(root, 'power', String(s.powerReady));

      put(venueEl, surface.shortName.toUpperCase());
      const fmt = m.format === 'practice' ? 'PRACTICE' : m.format === 'rally' ? 'FIRST TO 7' : m.format === 'quick' ? '1 SET' : m.format === 'bo3' ? 'BEST OF 3' : 'BEST OF 5';
      put(formatEl, `${fmt} · ${s.pace.toUpperCase()}`);

      put(pSets, String(m.setsWon[0]));
      put(pGames, String(m.games[0]));
      put(pPts, m.format === 'practice' ? String(s.practiceHits) : ptText(m.points[0], m.points[1], m.inTiebreak || m.format === 'rally'));
      put(oSets, String(m.setsWon[1]));
      put(oGames, String(m.games[1]));
      put(oPts, m.format === 'practice' ? '—' : ptText(m.points[1], m.points[0], m.inTiebreak || m.format === 'rally'));

      const call = formatTennisGameCall(m);
      const bigPt = isSetOrMatchPoint(m);
      put(callEl, bigPt === 'match' ? 'MATCH POINT' : bigPt === 'set' ? 'SET POINT' : isBreakPoint(m) ? 'BREAK POINT' : call);

      recoveryEl.hidden = !opts.recovering || opts.paused;
      if (!recoveryEl.hidden) put(recoveryTitle, opts.reason || 'Step into view');
      assistBadge.hidden = !opts.upperBodyOnly || opts.paused || opts.recovering;

      if (opts.paused) {
        put(cueLabel, 'PAUSED');
        put(cueTitle, 'MATCH PAUSED');
        put(cueHint, 'Tap Resume to keep playing');
      } else if (opts.recovering) {
        put(cueLabel, 'TRACKING PAUSED');
        put(cueTitle, 'FINDING PLAYER');
        put(cueHint, opts.reason || 'Step back into view');
      } else if (s.phase === 'toStrike' || s.phase === 'toBounce') {
        const who =
          s.teamMode === 'coop-doubles'
            ? s.activeReceiverSlot === 0
              ? 'P1 (LEFT)'
              : 'P2 (RIGHT)'
            : s.teamMode === 'solo-doubles'
              ? s.activeReceiverSlot === 1
                ? 'PARTNER NET'
                : 'YOUR BALL'
              : s.receiveWing.toUpperCase();
        put(cueLabel, `RALLY ${s.rallyHits} · ${who}`);
        put(cueTitle, s.contactReady ? 'SWING NOW!' : s.contactSoon ? 'PREPARE SWING' : s.serveInFlight ? 'WATCH THE BOUNCE' : 'READ THE BALL');
        put(cueHint,s.contactReady?'Meet the ball with the racket':s.contactSoon?'Swing as the ring lights up':s.legalLanding?s.footwork==='body-led'?'Step or lean toward the strike ring':'Lean gently · follow the strike ring':'Lean gently · follow the landing ring');
      } else if (toastTimer > 0) {
        put(cueLabel, bigPt ? `${bigPt.toUpperCase()} POINT` : call);
        put(cueTitle, toastTitle);
        put(cueHint, toastSub);
      } else if (s.phase === 'serveHold') {
        const srv = m.server === 'player' && m.format !== 'practice';
        const pTag = s.teamMode === 'coop-doubles' ? `P${m.serverSlot + 1} ` : '';
        put(cueLabel, `${s.serveCourt.toUpperCase()} COURT`);
        put(cueTitle, srv ? `${pTag}TOSS TO SERVE!` : 'READY TO RETURN');
        put(cueHint, srv ? 'Lean/step to aim · swing or raise hand' : 'Watch the ball toss');
      } else if (s.phase === 'tossFlight') {
        put(cueLabel, s.serveQuality === 'perfect' ? 'GOLDEN PEAK' : 'BALL IN THE AIR');
        put(cueTitle, s.serveQuality === 'perfect' ? 'SWING NOW!' : 'GET READY…');
        put(cueHint, s.serveQuality === 'perfect' ? 'Swing smoothly at the peak' : 'Wait for the golden ring');
      } else if (s.phase === 'toOpponent') {
        put(cueLabel, `RALLY ${s.rallyHits} · ${s.lastShotDirLabel}`);
        put(cueTitle, s.lastOutcome || 'IN PLAY');
        put(cueHint, s.lastShotKmh ? `${s.lastShotDirLabel === 'CENTER' ? 'Down the middle' : `Aimed ${s.lastShotDirLabel.toLowerCase()}`}` : 'Reset to baseline');
      } else {
        put(cueLabel, `RALLY ${s.rallyHits}`);
        put(cueTitle, s.lastOutcome || 'IN PLAY');
        put(cueHint, s.teamMode === 'singles' ? 'Reset to baseline' : 'Hold your court lane');
      }

      const active = s.powerReady ? 3 : s.powerCharge;
      pips.forEach((dot, i) => data(dot, 'on', String(i < active)));
    },
    dispose() {
      root.remove();
      stageHost.classList.remove('lt-stage');
      document.body.classList.remove('lt-live');
    },
  };
}
