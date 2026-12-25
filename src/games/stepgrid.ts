// STEP GRID — Option A: Retro Synthwave 3x3 Air Floor (6 Lit Pads + Center HOME / JUMP)
// AudioContext-locked to src/song.ts so notes never drift from the beat.
import {
  JUDGEMENT_COLOR,
  JUDGEMENT_LABEL,
  STEP_PADS,
  buildStepGridChart,
  createFloorTracker,
  createRhythmSession,
  grooveLabel,
  padSpec,
  timingCue,
  type HitFeedback,
  type StepPadId,
} from '../rhythm-core.ts';
import { play as playSong } from '../song.ts';
import { audio, blip, inputLag, sfx, stopAllSfx, type Game, type PauseChange } from '../kit.ts';
import { players, poseSamples, sim } from '../pose.ts';
import '../step-grid.css';

const SHOE_SVG = (side: 'L' | 'R', fill = 'rgba(222,255,117,.22)', stroke = '#deff75', badge?: 'L' | 'R') =>
  `<svg viewBox="0 0 64 96">${
    side === 'R' ? '<g transform="translate(64,0) scale(-1,1)">' : '<g>'
  }<path d="M22 10c10-2 20 8 22 24 1 11-2 20-3 28-1 9 2 18-4 24-5 5-16 4-21-2-6-7-4-17-3-26 1-10-4-18-3-29 1-11 4-17 12-19Z" fill="${fill}" stroke="${stroke}" stroke-width="4.2" stroke-linejoin="round"/><path d="M18 28h18M17 40h20M19 52h18" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" opacity=".78"/></g>${
    badge
      ? `<circle cx="${side === 'L' ? 27 : 37}" cy="58" r="12" fill="#0b031d" stroke="#fff" stroke-width="2"/><text x="${side === 'L' ? 27 : 37}" y="62.5" text-anchor="middle" fill="#fff" font-size="13" font-weight="900" font-family="system-ui,sans-serif">${badge}</text>`
      : ''
  }</svg>`;

/** Clean magnetic visual centers (%) inside .sg-matrix so boots sit crisply inside pads (zero border-hover jitter!). */
const PAD_BOOT_CENTER: Record<StepPadId, [number, number]> = {
  fl: [25, 17],
  front: [50, 17],
  fr: [75, 17],
  left: [25, 50],
  right: [75, 50],
  back: [50, 83],
  jump: [50, 50],
};

/** Neutral resting boot coordinates flanking the "HOME" label so text stays 100% readable. */
const HOME_L_X = 40.5;
const HOME_R_X = 59.5;
const HOME_Y = 50;
/** Vertical target center (%) inside .sg-runway for each 3x3 matrix row (0=front, 1=mid, 2=back). */
const ROW_TARGET_PCT: Record<0 | 1 | 2, number> = {
  0: 51.8,
  1: 70.0,
  2: 88.2,
};

const KEY_TO_PAD: Record<string, StepPadId> = {
  q: 'fl',
  w: 'front',
  arrowup: 'front',
  e: 'fr',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  s: 'back',
  arrowdown: 'back',
  ' ': 'jump',
};

const padCellKey = (r: number, c: number) => `${r},${c}`;

export default function stepGrid({ stage, onEnd, scene, cleanup }: Game) {
  // Pure crisp DOM/SVG synthwave floor over cleared PlayCanvas viewport -> locked 60fps on tablet->TV.
  scene.postFx?.(false);
  scene.sky('#090219');

  const { spec, song, events, durationSec } = buildStepGridChart(stage);
  const session = createRhythmSession(events);
  const tracker = createFloorTracker();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const beatDur = 60 / song.bpm;

  const host = document.querySelector<HTMLElement>('.stage') ?? document.body;
  const root = document.createElement('div');
  root.className = 'sg-root';
  root.setAttribute('aria-label', 'Step Grid dance floor');

  const progressDots = [1, 2, 3, 4, 5]
    .map((s) => `<i class="${s < stage ? 'on' : s === stage ? 'now' : ''}"></i>`)
    .join('');

  // Build 3x3 matrix cells (Option A: 6 active pads + center HOME/JUMP + 2 dimmed bottom corners)
  const byCell = new Map<string, typeof STEP_PADS[number]>();
  for (const p of STEP_PADS) byCell.set(padCellKey(p.row, p.col), p);

  const matrixCells: string[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r === 1 && c === 1) {
        matrixCells.push(
          `<button type="button" class="sg-pad home" data-pad="jump" aria-label="Jump on HOME pad">
            <div class="sg-feet-pair">${SHOE_SVG('L')}${SHOE_SVG('R')}</div>
            <small>HOME</small>
          </button>`,
        );
        continue;
      }
      const p = byCell.get(padCellKey(r, c));
      if (!p) {
        matrixCells.push(`<div class="sg-pad off" aria-hidden="true"></div>`);
        continue;
      }
      const activeInStage = spec.padCount === 6 || ['left', 'front', 'right'].includes(p.id);
      matrixCells.push(
        `<button type="button" class="sg-pad${activeInStage ? '' : ' dim'}" data-pad="${p.id}" style="--c:${p.color}" aria-label="${p.label} pad">
          <b>${p.arrow}</b>
          <small>${p.label}</small>
        </button>`,
      );
    }
  }

  root.innerHTML = `
    <div class="sg-stars" aria-hidden="true"></div>
    <div class="sg-pulse-rings" aria-hidden="true"><i></i><i></i></div>
    <div class="sg-sun" aria-hidden="true"></div>
    <svg class="sg-mountains" viewBox="0 0 1440 112" preserveAspectRatio="none" aria-hidden="true">
      <polygon points="0,112 90,62 195,90 290,36 420,96 510,58 610,112 830,112 930,44 1060,92 1180,28 1310,80 1440,52 1440,112" fill="#120526" stroke="#ff4d8d" stroke-width="2" opacity=".92"/>
      <polygon points="0,112 160,82 340,104 490,74 640,112 800,112 970,68 1120,102 1280,62 1440,86 1440,112" fill="#0a0318" stroke="#2ef2c2" stroke-width="1.2" opacity=".7"/>
    </svg>
    <div class="sg-horizon" aria-hidden="true"></div>
    <div class="sg-grid-bg" aria-hidden="true"><div class="sg-grid-plane"></div></div>

    <div class="sg-hud">
      <div class="sg-card sg-left">
        <div>
          <span class="sg-eyebrow">STEP GRID</span>
          <div class="sg-score">000,000</div>
        </div>
        <span class="sg-mult">×1</span>
      </div>

      <div class="sg-card sg-center">
        <div class="sg-meta">
          <div class="sg-dots">${progressDots}</div>
          <span class="sg-bpm">${song.bpm} BPM</span>
        </div>
        <div class="sg-cue">${spec.cue}</div>
        <div class="sg-sub">${spec.subCue}</div>
      </div>

      <div class="sg-card sg-right">
        <div class="sg-groove-head">
          <span class="sg-eyebrow">GROOVE</span>
          <span class="sg-groove-label">WARMING UP</span>
        </div>
        <div class="sg-groove-track"><div class="sg-groove-fill"></div></div>
        <div class="sg-status-row">
          <div class="sg-floor-badge" data-ok="true"><i aria-hidden="true"></i><span>FLOOR READY</span><button type="button" class="sg-recenter" aria-label="Re-center home stance">Re-center</button></div>
          <span class="sg-time">0:00</span>
        </div>
      </div>
    </div>

    <div class="sg-runway-wrap">
      <div class="sg-runway">
        <div class="sg-lanes" aria-hidden="true"><div></div><div></div><div></div></div>
        <div class="sg-notes-layer" aria-hidden="true"></div>
        <div class="sg-matrix" role="group" aria-label="3x3 floor dance mat">
          ${matrixCells.join('')}
          <div class="sg-boot left" aria-hidden="true">${SHOE_SVG('L', 'rgba(255,77,141,.90)', '#fff', 'L')}</div>
          <div class="sg-boot right" aria-hidden="true">${SHOE_SVG('R', 'rgba(46,242,194,.90)', '#fff', 'R')}</div>
        </div>
      </div>
    </div>

    <div class="sg-pop" aria-live="polite"><span class="sg-pop-main"></span><small class="sg-pop-sub"></small></div>
    <div class="sg-countdown" aria-live="assertive"></div>
    <div class="sg-calibrate" ${sim ? 'hidden' : ''} role="status" aria-live="polite">
      <div class="sg-cal-cam-wrap">
        <canvas class="sg-cal-cam" width="960" height="540"></canvas>
        <div class="sg-cal-badges">
          <span class="sg-foot-pill left" data-state="wait"><i aria-hidden="true"></i><b>L FOOT · STEP IN</b></span>
          <span class="sg-lock-banner" hidden>LOCKED &amp; LOADED · 3</span>
          <span class="sg-foot-pill right" data-state="wait"><i aria-hidden="true"></i><b>R FOOT · STEP IN</b></span>
        </div>
      </div>
      <div class="sg-cal-bar">
        <div class="sg-cal-head">
          <div class="sg-cal-ring">
            <svg viewBox="0 0 72 72">
              <circle class="track" cx="36" cy="36" r="30" />
              <circle class="fill" cx="36" cy="36" r="30" pathLength="100" />
            </svg>
            <span aria-hidden="true">👟</span>
          </div>
          <div class="sg-cal-copy">
            <h2>WALK INTO THE BOX &amp; LOCK</h2>
            <p class="sg-cal-cue">Stand so both feet sit inside the glowing box</p>
            <small class="sg-cal-sub">Hold steady for 1.8s to lock your HOME stance — then start countdown</small>
          </div>
        </div>
        <div class="sg-cal-actions">
          <div class="sg-timer-pick" role="group" aria-label="Start countdown timer">
            <span class="sg-timer-label">Timer</span>
            <button type="button" class="sg-timer-opt" data-sec="3" aria-pressed="true">3s</button>
            <button type="button" class="sg-timer-opt" data-sec="5" aria-pressed="false">5s</button>
            <button type="button" class="sg-timer-opt" data-sec="7" aria-pressed="false">7s</button>
          </div>
          <button type="button" class="sg-cal-go" disabled>Let's Dance ↗</button>
          <button type="button" class="sg-cal-skip">Keys / tap only</button>
        </div>
      </div>
    </div>
    <div class="sg-tip">${sim ? 'Keys: Q W E · A S D · Space jump (or click pads)' : 'Step L/R onto lit pads · Lift foot for FRONT · R to re-center'}</div>
  `;

  host.appendChild(root);

  const scoreEl = root.querySelector<HTMLElement>('.sg-score')!;
  const multEl = root.querySelector<HTMLElement>('.sg-mult')!;
  const grooveLabelEl = root.querySelector<HTMLElement>('.sg-groove-label')!;
  const grooveFillEl = root.querySelector<HTMLElement>('.sg-groove-fill')!;
  const timeEl = root.querySelector<HTMLElement>('.sg-time')!;
  const notesLayer = root.querySelector<HTMLElement>('.sg-notes-layer')!;
  const popEl = root.querySelector<HTMLElement>('.sg-pop')!;
  const popMainEl = root.querySelector<HTMLElement>('.sg-pop-main')!;
  const popSubEl = root.querySelector<HTMLElement>('.sg-pop-sub')!;
  const cdEl = root.querySelector<HTMLElement>('.sg-countdown')!;
  const floorBadge = root.querySelector<HTMLElement>('.sg-floor-badge')!;
  const floorBadgeText = floorBadge.querySelector('span')!;
  const recenterBtn = root.querySelector<HTMLButtonElement>('.sg-recenter')!;
  const matrixWrapEl = root.querySelector<HTMLElement>('.sg-matrix')!;
  const calBox = root.querySelector<HTMLElement>('.sg-calibrate')!;
  const calCanvas = root.querySelector<HTMLCanvasElement>('.sg-cal-cam')!;
  const calCtx = calCanvas.getContext('2d')!;
  const calTitleEl = root.querySelector<HTMLElement>('.sg-calibrate h2')!;
  const calCueEl = root.querySelector<HTMLElement>('.sg-cal-cue')!;
  const calSubEl = root.querySelector<HTMLElement>('.sg-cal-sub')!;
  const calRingFill = root.querySelector<SVGCircleElement>('.sg-cal-ring circle.fill')!;
  const calGoBtn = root.querySelector<HTMLButtonElement>('.sg-cal-go')!;
  const calSkipBtn = root.querySelector<HTMLButtonElement>('.sg-cal-skip')!;
  const leftPill = root.querySelector<HTMLElement>('.sg-foot-pill.left')!;
  const leftPillText = leftPill.querySelector('b')!;
  const rightPill = root.querySelector<HTMLElement>('.sg-foot-pill.right')!;
  const rightPillText = rightPill.querySelector('b')!;
  const lockBanner = root.querySelector<HTMLElement>('.sg-lock-banner')!;
  const timerBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('.sg-timer-opt'));
  const bootL = root.querySelector<HTMLElement>('.sg-boot.left')!;
  const bootR = root.querySelector<HTMLElement>('.sg-boot.right')!;
  const padEls = new Map<StepPadId, HTMLButtonElement>();
  root.querySelectorAll<HTMLButtonElement>('.sg-pad[data-pad]').forEach((el) => {
    padEls.set(el.dataset.pad as StepPadId, el);
  });

  // Pre-create DOM nodes only for visible notes (pooled cleanly).
  const noteNodes = new Map<string, HTMLElement>();
  const padFlashUntil: Partial<Record<StepPadId, number>> = {};
  const padMissUntil: Partial<Record<StepPadId, number>> = {};

  const showDebug = location.search.includes('debug=1');
  const debugEl = document.createElement('div');
  debugEl.style.cssText = 'position:absolute;left:32px;top:140px;z-index:25;padding:4px 10px;border-radius:8px;background:rgba(0,0,0,.86);border:1px solid rgba(46,242,194,.45);font:700 11px/1.3 ui-monospace,monospace;color:#2ef2c2;display:' + (showDebug ? 'block' : 'none');
  root.appendChild(debugEl);

  const readSavedStartSec = (): 3 | 5 | 7 => {
    try {
      const v = Number(localStorage.getItem('moon.stepgrid.startSec'));
      return v === 5 || v === 7 ? v : 3;
    } catch {
      return 3;
    }
  };
  let startSec: 3 | 5 | 7 = readSavedStartSec();
  const syncTimerBtns = () => {
    timerBtns.forEach((b) => {
      const active = Number(b.dataset.sec) === startSec;
      b.setAttribute('aria-pressed', String(active));
      b.classList.toggle('active', active);
    });
  };
  syncTimerBtns();

  // Cache container pixel dimensions via ResizeObserver so notes & boots animate purely via GPU translate3d()!
  let notesLayerH = notesLayer.offsetHeight || 520;
  let matrixW = matrixWrapEl.offsetWidth || 750;
  let matrixH = matrixWrapEl.offsetHeight || 300;
  const measureLayout = () => {
    notesLayerH = notesLayer.offsetHeight || notesLayerH;
    matrixW = matrixWrapEl.offsetWidth || matrixW;
    matrixH = matrixWrapEl.offsetHeight || matrixH;
  };
  const ro = new ResizeObserver(measureLayout);
  ro.observe(notesLayer);
  ro.observe(matrixWrapEl);
  const placeBoot = (el: HTMLElement, xPct: number, yPct: number, lift = 0, burst = false) => {
    const px = (xPct / 100) * matrixW;
    const py = (yPct / 100) * matrixH;
    const sc = 1 + lift * 0.24 + (burst ? 0.1 : 0);
    el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
    el.classList.toggle('burst', burst);
  };

  let musicCtrl: ReturnType<typeof playSong> | null = null;
  let lastFloor: ReturnType<typeof tracker.update> | null = null;
  let lastPoseSeq = -1;
  let lastPoseAt = 0;
  let poseHz = 0;
  let lastFrameAgeMs = 0;
  let bootLX = HOME_L_X, bootLY = HOME_Y, bootRX = HOME_R_X, bootRY = HOME_Y;
  let onboarding = !sim;
  let feetLocked = false;
  let lockedHoldSec = 0;
  let calTime = 0;
  let elapsed = -2.4; // crisp 3-2-1-GO lead-in
  let ended = false;
  let paused = false;
  let popHideAt = 0;
  let manualOffsetSec = 0;

  const setFootPill = (
    el: HTMLElement,
    labelEl: HTMLElement,
    side: 'L' | 'R',
    locked: boolean,
    ready: boolean,
  ) => {
    const state = locked ? 'locked' : ready ? 'ready' : 'wait';
    el.dataset.state = state;
    labelEl.textContent = locked ? `${side} FOOT · LOCKED` : ready ? `${side} FOOT · IN BOX` : `${side} FOOT · STEP IN`;
  };

  // Draws the live mirrored camera feed + glowing sweet-spot floor box + bright L/R ankle dots inside onboarding.
  const drawCalCam = (body: number[][], inSpot: boolean, locked: boolean, leftReady: boolean, rightReady: boolean) => {
    const w = calCanvas.width;
    const h = calCanvas.height;
    calCtx.clearRect(0, 0, w, h);
    const video = document.querySelector('video');
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      const k = Math.max(w / video.videoWidth, h / video.videoHeight);
      const dw = video.videoWidth * k;
      const dh = video.videoHeight * k;
      calCtx.save();
      calCtx.translate(w, 0);
      calCtx.scale(-1, 1);
      calCtx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
      calCtx.restore();
    } else {
      calCtx.fillStyle = '#120b24';
      calCtx.fillRect(0, 0, w, h);
    }
    // Subtle dark vignette for neon legibility
    calCtx.fillStyle = 'rgba(9, 4, 22, 0.24)';
    calCtx.fillRect(0, 0, w, h);

    // Glowing floor target box showing EXACTLY where to stand
    const boxColor = locked ? '#deff75' : inSpot ? '#2ef2c2' : '#fbbf24';
    const bx = w * 0.24;
    const bw = w * 0.52;
    const by = h * 0.12;
    const bh = h * 0.82;
    calCtx.strokeStyle = boxColor;
    calCtx.lineWidth = locked ? 5 : 4;
    calCtx.setLineDash(locked ? [] : [14, 10]);
    calCtx.strokeRect(bx, by, bw, bh);
    calCtx.setLineDash([]);

    // Separate L & R footprint ovals inside bottom target zone
    calCtx.fillStyle = leftReady || locked ? 'rgba(255, 77, 141, 0.34)' : 'rgba(251, 191, 36, 0.14)';
    calCtx.strokeStyle = leftReady || locked ? '#ff4d8d' : '#fbbf24';
    calCtx.lineWidth = leftReady || locked ? 4 : 3;
    calCtx.setLineDash(leftReady || locked ? [] : [6, 5]);
    calCtx.beginPath();
    calCtx.ellipse(w * 0.44, h * 0.84, 34, 18, 0, 0, Math.PI * 2);
    calCtx.fill();
    calCtx.stroke();

    calCtx.fillStyle = rightReady || locked ? 'rgba(46, 242, 194, 0.34)' : 'rgba(251, 191, 36, 0.14)';
    calCtx.strokeStyle = rightReady || locked ? '#2ef2c2' : '#fbbf24';
    calCtx.lineWidth = rightReady || locked ? 4 : 3;
    calCtx.setLineDash(rightReady || locked ? [] : [6, 5]);
    calCtx.beginPath();
    calCtx.ellipse(w * 0.56, h * 0.84, 34, 18, 0, 0, Math.PI * 2);
    calCtx.fill();
    calCtx.stroke();
    calCtx.setLineDash([]);

    // Draw tracked body & bold L/R ankle markers
    const segs = [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
    calCtx.strokeStyle = 'rgba(46, 242, 194, 0.90)';
    calCtx.lineWidth = 6;
    calCtx.lineCap = 'round';
    for (const [a, b] of segs) {
      const qa = body[a];
      const qb = body[b];
      if (!qa || !qb || qa[2] < 0.2 || qb[2] < 0.2) continue;
      calCtx.beginPath();
      calCtx.moveTo(qa[0] * w, qa[1] * h);
      calCtx.lineTo(qb[0] * w, qb[1] * h);
      calCtx.stroke();
    }
    for (const [idx, color, label] of [[27, '#ff4d8d', 'L'], [28, '#2ef2c2', 'R']] as const) {
      const q = body[idx];
      if (!q || q[2] < 0.2) continue;
      calCtx.fillStyle = color;
      calCtx.strokeStyle = '#fff';
      calCtx.lineWidth = 4;
      calCtx.beginPath();
      calCtx.arc(q[0] * w, q[1] * h, 18, 0, Math.PI * 2);
      calCtx.fill();
      calCtx.stroke();
      calCtx.fillStyle = '#0b031d';
      calCtx.font = '900 18px system-ui, sans-serif';
      calCtx.textAlign = 'center';
      calCtx.textBaseline = 'middle';
      calCtx.fillText(label, q[0] * w, q[1] * h + 1);
    }
  };

  // Multi-sensory feedback: expanding neon ripple + radial sparks + micro screen shake + distinct SFX/buzzer!
  const kickShake = () => {
    if (reduced) return;
    root.classList.remove('shake');
    void root.offsetWidth;
    root.classList.add('shake');
  };
  const spawnPadJuice = (padId: StepPadId, color: string, sparkCount: number) => {
    const padEl = padEls.get(padId);
    if (!padEl) return;
    const ripple = document.createElement('div');
    ripple.className = 'sg-ripple';
    ripple.style.setProperty('--rc', color);
    padEl.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 420);
    if (!reduced) {
      for (let i = 0; i < sparkCount; i++) {
        const angle = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const dist = 46 + Math.random() * 44;
        const sp = document.createElement('i');
        sp.className = 'sg-spark';
        sp.style.setProperty('--rc', color);
        sp.style.setProperty('--sx', `${Math.round(Math.cos(angle) * dist)}px`);
        sp.style.setProperty('--sy', `${Math.round(Math.sin(angle) * dist)}px`);
        padEl.appendChild(sp);
        window.setTimeout(() => sp.remove(), 460);
      }
    }
  };
  const playMissBuzzer = () => {
    try {
      const ctx = audio();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(76, now + 0.16);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {
      blip(150, 0.12);
    }
  };
  const playLockChime = () => {
    try {
      const ctx = audio();
      const t = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((f, i) => blip(f, 0.12, 'triangle', t + i * 0.06, 0.14));
    } catch {
      // Ignore audio errors on locked headless tabs.
    }
  };

  const currentSongSec = () => {
    if (elapsed < 0) return elapsed;
    if (musicCtrl && !paused && !sim) {
      try {
        const ctx = audio();
        if (ctx.state === 'running') {
          const audioSec = musicCtrl.beats() * beatDur + manualOffsetSec;
          // Guard against suspended/desynced AudioContext clocks freezing or rewinding notes!
          if (Number.isFinite(audioSec) && Math.abs(audioSec - elapsed) < 0.45) {
            return audioSec;
          }
        }
      } catch {
        // Fall through to elapsed clock.
      }
    }
    return elapsed + manualOffsetSec;
  };

  const showPop = (text: string, color: string, sub = '') => {
    popMainEl.textContent = text;
    popSubEl.textContent = sub;
    popSubEl.hidden = !sub;
    popEl.style.setProperty('--pc', color);
    popEl.classList.add('show');
    popHideAt = elapsed + 0.52;
  };

  const handleFeedback = (fb: HitFeedback) => {
    const color = JUDGEMENT_COLOR[fb.judgement];
    const pts = fb.points > 0 ? ` +${fb.points}` : '';
    const cue = fb.judgement === 'great' || fb.judgement === 'good' ? timingCue(fb.deltaSec) : 'spot';
    const sub = cue === 'early' ? 'EARLY' : cue === 'late' ? 'LATE' : '';
    showPop(`${JUDGEMENT_LABEL[fb.judgement]}${pts}`, color, sub);
    if (fb.judgement === 'miss') {
      padMissUntil[fb.pad] = elapsed + 0.24;
      kickShake();
      playMissBuzzer();
    } else {
      padFlashUntil[fb.pad] = elapsed + 0.22;
      spawnPadJuice(fb.pad, color, fb.judgement === 'perfect' ? 12 : fb.judgement === 'great' ? 8 : 5);
      if (fb.judgement === 'perfect') {
        kickShake();
        try {
          const t = audio().currentTime;
          blip(784, 0.08, 'triangle', t, 0.14);
          blip(1046.5, 0.11, 'sine', t + 0.025, 0.11);
        } catch {
          sfx('hit', { priority: 'normal', vol: 0.55 });
        }
      } else {
        blip(fb.judgement === 'great' ? 659.25 : 523.25, 0.07, 'triangle', undefined, 0.12);
      }
    }
    syncHud();
  };

  const triggerPad = (pad: StepPadId, nowSec = currentSongSec() - inputLag()) => {
    if (ended || paused || onboarding) return null;
    padFlashUntil[pad] = elapsed + 0.14;
    if (elapsed < 0) {
      blip(260, 0.035, 'triangle', undefined, 0.08);
      return null;
    }
    const fb = session.hit(pad, nowSec);
    if (fb) handleFeedback(fb);
    else {
      // Tactile floor tap feedback even between notes so the floor always feels alive!
      spawnPadJuice(pad, padSpec(pad).color, 3);
      blip(240, 0.035, 'triangle', undefined, 0.07);
    }
    return fb;
  };

  const syncHud = () => {
    const s = session.stats;
    scoreEl.textContent = String(s.score).padStart(6, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    multEl.textContent = `×${s.multiplier}`;
    multEl.style.background = s.multiplier >= 6 ? '#fbbf24' : '#deff75';
    const g = grooveLabel(s.groove);
    grooveLabelEl.textContent = g.label;
    grooveLabelEl.style.color = g.color;
    grooveFillEl.style.width = `${Math.round(s.groove)}%`;
    const left = Math.max(0, Math.ceil(durationSec - Math.max(0, currentSongSec())));
    timeEl.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };

  const startMusic = (offsetSec = Math.max(0, elapsed)) => {
    if (musicCtrl || ended) return;
    try {
      const ctx = audio();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      // Crucial: subtract offsetSec so resuming after a pause stays locked to the exact note timestamp!
      musicCtrl = playSong(song, ctx.currentTime + 0.04 - offsetSec);
    } catch {
      // Fallback gracefully when headless audio context isn't unlocked.
      musicCtrl = null;
    }
  };

  const finishRound = () => {
    if (ended) return;
    ended = true;
    musicCtrl?.stop();
    musicCtrl = null;
    stopAllSfx();
    const s = session.stats;
    onEnd([s.score], [
      [
        `Song: ${song.name} (${song.bpm} BPM)`,
        `Accuracy: ${s.accuracy}% · Max combo: ${s.maxCombo}`,
        `Perfect: ${s.perfect} · Great: ${s.great} · Miss: ${s.miss}`,
      ],
    ]);
  };

  // Pointer & keyboard support (great for laptop/tablet testing and accessibility)
  const onPadClick = (e: Event) => {
    const btn = (e.currentTarget as HTMLElement);
    const id = btn.dataset.pad as StepPadId | undefined;
    if (id) triggerPad(id, currentSongSec());
  };
  padEls.forEach((el) => el.addEventListener('pointerdown', onPadClick));

  const finishOnboarding = () => {
    onboarding = false;
    feetLocked = false;
    lockedHoldSec = 0;
    lockBanner.hidden = true;
    calBox.hidden = true;
    playLockChime();
    spawnPadJuice('jump', '#deff75', 10);
    if (elapsed >= 0) {
      startMusic(elapsed);
      showPop('RESUMING!', '#2ef2c2');
    } else {
      // Locked & Loaded countdown already ran inside onboarding -> drop right into crisp GO!
      elapsed = -0.35;
      showPop('GO!', '#deff75');
    }
  };
  const onRecenter = () => {
    tracker.recenter();
    onboarding = !sim;
    feetLocked = false;
    lockedHoldSec = 0;
    lockBanner.hidden = true;
    calGoBtn.disabled = true;
    calBox.hidden = !onboarding;
    calTitleEl.textContent = 'WALK INTO THE BOX & LOCK';
    setFootPill(leftPill, leftPillText, 'L', false, false);
    setFootPill(rightPill, rightPillText, 'R', false, false);
    if (onboarding) {
      musicCtrl?.stop();
      musicCtrl = null;
      cdEl.textContent = '';
      calRingFill.style.strokeDashoffset = '100';
      calCueEl.textContent = 'Stand so both feet sit inside the glowing box';
      calSubEl.textContent = 'Hold steady for 1.8s to lock your HOME stance — then start countdown';
    } else {
      showPop('RE-CENTERED!', '#2ef2c2');
    }
  };
  const onSkipOnboarding = () => {
    onboarding = false;
    feetLocked = false;
    lockedHoldSec = 0;
    lockBanner.hidden = true;
    calBox.hidden = true;
    if (elapsed >= 0) startMusic(elapsed);
    showPop('TAP / KEYS READY!', '#2ef2c2');
  };
  const onTimerPick = (e: Event) => {
    const val = Number((e.currentTarget as HTMLButtonElement).dataset.sec);
    if (val !== 3 && val !== 5 && val !== 7) return;
    startSec = val;
    try {
      localStorage.setItem('moon.stepgrid.startSec', String(val));
    } catch {
      // Ignore storage failures.
    }
    syncTimerBtns();
    if (feetLocked) {
      // Give the player the newly selected full countdown cleanly.
      lockedHoldSec = 0;
    }
  };
  // Crucial: stop click bubbling to .stage's global pause-on-click handler!
  const stopBubble = (e: Event) => e.stopPropagation();
  calBox.addEventListener('click', stopBubble);
  calBox.addEventListener('pointerdown', stopBubble);
  const onRecenterClick = (e: Event) => {
    e.stopPropagation();
    onRecenter();
  };
  recenterBtn.addEventListener('click', onRecenterClick);
  recenterBtn.addEventListener('pointerdown', stopBubble);
  const matrixEl = root.querySelector<HTMLElement>('.sg-matrix')!;
  matrixEl.addEventListener('click', stopBubble);
  matrixEl.addEventListener('pointerdown', stopBubble);
  timerBtns.forEach((b) => b.addEventListener('click', onTimerPick));
  calGoBtn.addEventListener('click', finishOnboarding);
  calSkipBtn.addEventListener('click', onSkipOnboarding);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      onRecenter();
      return;
    }
    const id = KEY_TO_PAD[e.key.toLowerCase()];
    if (id) {
      e.preventDefault();
      triggerPad(id, currentSongSec());
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const renderNotes = (nowSec: number) => {
    const activeIds = new Set<string>();
    const padApproach: Partial<Record<StepPadId, number>> = {};
    let jumpSoon = false;

    for (const ev of events) {
      if (session.resolved.has(ev.id)) continue;
      const timeUntil = ev.timeSec - nowSec;
      if (timeUntil > spec.leadSec || timeUntil < -0.35) continue;

      activeIds.add(ev.id);
      if (ev.pad === 'jump' && timeUntil < 0.85) jumpSoon = true;

      // Track closest approaching note per pad for the crisp landing halo.
      const appr = Math.max(0, Math.min(1, 1 - timeUntil / 0.85));
      if (appr > (padApproach[ev.pad] ?? 0)) padApproach[ev.pad] = appr;

      let el = noteNodes.get(ev.id);
      if (!el) {
        el = document.createElement('div');
        const info = padSpec(ev.pad);
        el.className = ev.pad === 'jump' ? 'sg-note jump' : `sg-note lane-${info.lane}`;
        el.style.setProperty('--c', info.color);
        el.textContent = info.shortLabel;
        notesLayer.appendChild(el);
        noteNodes.set(ev.id, el);
      }
      const targetPct = ROW_TARGET_PCT[padSpec(ev.pad).row];
      const progress = Math.max(0, Math.min(1.06, 1 - timeUntil / spec.leadSec));
      const yPx = (progress * targetPct / 100) * notesLayerH;
      el.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0) translateY(-50%)`;
    }

    for (const [id, el] of noteNodes) {
      if (!activeIds.has(id)) {
        el.remove();
        noteNodes.delete(id);
      }
    }

    padEls.forEach((el, id) => {
      el.style.setProperty('--approach', (padApproach[id] ?? 0).toFixed(3));
    });
    const homePad = padEls.get('jump');
    homePad?.classList.toggle('jump-cue', jumpSoon);
  };

  const step = (dt: number) => {
    if (ended || paused) return;
    const safeDt = Math.max(0, Math.min(0.05, dt));

    // Track player feet ONLY on fresh camera frames (eliminates 3-4x stale-frame re-filtering lag!).
    const pl = players[0];
    const body = pl.body.map((pt) => [pt[0], pt[1], pt[2] ?? 1]);
    calTime += safeDt;
    const sample = poseSamples[0];
    const hasRealPose = sample.sequence > 0;
    const isFresh = !hasRealPose || sample.sequence !== lastPoseSeq || !lastFloor;
    let floor = lastFloor;
    if (isFresh) {
      if (hasRealPose) {
        const tNow = performance.now();
        if (lastPoseAt > 0) {
          const instHz = 1000 / Math.max(8, tNow - lastPoseAt);
          poseHz = poseHz ? poseHz * 0.8 + instHz * 0.2 : instHz;
        }
        lastPoseAt = tNow;
        lastPoseSeq = sample.sequence;
        lastFrameAgeMs = Math.max(0, Math.min(220, sample.receivedAt - sample.capturedAt));
      }
      const trackerSec = hasRealPose && sample.capturedAt > 0 ? sample.capturedAt / 1000 : (onboarding ? calTime : elapsed);
      floor = tracker.update(body, pl.present, trackerSec, spec.padCount, spec.allowJump);
      lastFloor = floor;
    }
    floor = floor!;
    const freshTriggers = isFresh ? floor.triggered : [];

    if (showDebug) {
      debugEl.textContent = `${Math.round(poseHz || 0)}Hz age:${Math.round(lastFrameAgeMs)}ms cal:${floor.calibrated ? 'Y' : 'N'} L:${floor.left.dx.toFixed(2)}/${floor.left.lift.toFixed(2)}(v${floor.left.vx.toFixed(1)}) R:${floor.right.dx.toFixed(2)}/${floor.right.lift.toFixed(2)}(v${floor.right.vx.toFixed(1)}) int:${floor.left.intentPad ?? '-'}/${floor.right.intentPad ?? '-'} pad:${floor.activePads.join(',') || 'HOME'}`;
    }

    // Physical live-camera onboarding: Frame -> Lock L/R independently -> Locked & Loaded countdown (3/5/7s)
    if (onboarding) {
      calBox.hidden = false;
      drawCalCam(body, floor.inSweetSpot, floor.calibrated, floor.leftInSpot, floor.rightInSpot);
      setFootPill(leftPill, leftPillText, 'L', floor.calibrated, floor.leftInSpot);
      setFootPill(rightPill, rightPillText, 'R', floor.calibrated, floor.rightInSpot);
      calRingFill.style.strokeDashoffset = String(100 * (1 - floor.calibrationProgress));
      cdEl.textContent = '';

      if (floor.calibrated) {
        if (!feetLocked) {
          feetLocked = true;
          lockedHoldSec = 0;
          calGoBtn.disabled = false;
          playLockChime();
          spawnPadJuice('jump', '#deff75', 8);
        }
        lockedHoldSec += safeDt;
        const remain = Math.max(0, startSec - lockedHoldSec);
        const remainCeil = Math.max(1, Math.ceil(remain));
        lockBanner.hidden = false;
        lockBanner.textContent = `LOCKED & LOADED · ${remainCeil}`;
        calTitleEl.textContent = 'LOCKED & LOADED!';
        calCueEl.textContent = `Starting in ${remain.toFixed(1)}s — or tap Let’s Dance to jump right in!`;
        calSubEl.textContent = 'Both feet locked · Change timer (3s / 5s / 7s) anytime before starting';
        floorBadge.dataset.ok = 'true';
        floorBadgeText.textContent = 'LOCKED';
        // Let boots reflect live test steps right on the floor mat while locked!
        const lx = floor.left.pad && floor.left.pad !== 'jump' ? PAD_BOOT_CENTER[floor.left.pad][0] : HOME_L_X;
        const ly = floor.left.pad && floor.left.pad !== 'jump' ? PAD_BOOT_CENTER[floor.left.pad][1] : HOME_Y;
        const rx = floor.right.pad && floor.right.pad !== 'jump' ? PAD_BOOT_CENTER[floor.right.pad][0] : HOME_R_X;
        const ry = floor.right.pad && floor.right.pad !== 'jump' ? PAD_BOOT_CENTER[floor.right.pad][1] : HOME_Y;
        const s = reduced ? 1 : 1 - Math.exp(-safeDt * 34);
        bootLX += (lx - bootLX) * s; bootLY += (ly - bootLY) * s;
        bootRX += (rx - bootRX) * s; bootRY += (ry - bootRY) * s;
        bootL.style.opacity = floor.feetVisible ? '1' : '0';
        bootR.style.opacity = floor.feetVisible ? '1' : '0';
        placeBoot(bootL, bootLX, bootLY, floor.left.lift, false);
        placeBoot(bootR, bootRX, bootRY, floor.right.lift, false);
        if (remain <= 0) {
          finishOnboarding();
        }
      } else {
        calGoBtn.disabled = true;
        lockBanner.hidden = true;
        calTitleEl.textContent = 'WALK INTO THE BOX & LOCK';
        calCueEl.textContent = floor.calibrationCue;
        calSubEl.textContent = 'Hold steady for 1.8s to lock your HOME stance — then start countdown';
        floorBadge.dataset.ok = String(floor.inSweetSpot);
        floorBadgeText.textContent = floor.inSweetSpot ? `${Math.round(floor.calibrationProgress * 100)}% LOCK` : 'SHOW FEET';
        bootL.style.opacity = floor.feetVisible ? '0.92' : '0';
        bootR.style.opacity = floor.feetVisible ? '0.92' : '0';
        placeBoot(bootL, HOME_L_X, HOME_Y, 0, false);
        placeBoot(bootR, HOME_R_X, HOME_Y, 0, false);
      }
      return;
    }

    const prevElapsed = elapsed;
    elapsed += safeDt;

    if (prevElapsed < 0 && elapsed >= 0) {
      startMusic(0);
      cdEl.textContent = 'GO!';
    } else if (elapsed < 0) {
      cdEl.textContent = String(Math.max(1, Math.ceil(-elapsed / 0.8)));
    } else if (elapsed < 0.55) {
      cdEl.textContent = 'GO!';
    } else {
      cdEl.textContent = '';
    }

    const nowSec = currentSongSec();

    // Update pulsing sunset & grid scroll (zero motion when prefers-reduced-motion is on)
    if (!reduced) {
      const beatFrac = ((Math.max(0, nowSec) / beatDur) % 1 + 1) % 1;
      const pulse = Math.pow(1 - beatFrac, 3);
      root.style.setProperty('--beat', pulse.toFixed(3));
      root.style.setProperty('--scroll-px', `${Math.round(Math.max(0, nowSec) * song.bpm * 1.4) % 96}px`);
    }

    if (sim) {
      floorBadge.dataset.ok = 'true';
      floorBadgeText.textContent = 'SIM MODE';
      bootL.style.opacity = '0';
      bootR.style.opacity = '0';
    } else if (!floor.feetVisible) {
      floorBadge.dataset.ok = 'false';
      floorBadgeText.textContent = 'SHOW FEET';
      bootL.style.opacity = '0';
      bootR.style.opacity = '0';
      bootLX = HOME_L_X; bootLY = HOME_Y; bootRX = HOME_R_X; bootRY = HOME_Y;
    } else if (!floor.calibrated) {
      floorBadge.dataset.ok = 'true';
      floorBadgeText.textContent = 'CALIBRATING…';
      bootL.style.opacity = '0.88';
      bootR.style.opacity = '0.88';
      bootLX = HOME_L_X; bootLY = HOME_Y; bootRX = HOME_R_X; bootRY = HOME_Y;
      placeBoot(bootL, bootLX, bootLY, 0, false);
      placeBoot(bootR, bootRX, bootRY, 0, false);
    } else {
      floorBadge.dataset.ok = 'true';
      floorBadgeText.textContent = 'FLOOR OK';
      bootL.style.opacity = '1';
      bootR.style.opacity = '1';
      // Magnetic pad snapping + resting dead-zone flanking HOME label cleanly!
      const rawTarget = (foot: typeof floor.left, homeX: number): [number, number] => {
        if (elapsed < 0) return [homeX, HOME_Y]; // Stay rock-solid still during 3-2-1 countdown!
        if (foot.pad && foot.pad !== 'jump') {
          const [cx, cy] = PAD_BOOT_CENTER[foot.pad];
          if (foot.pad === 'front' || foot.pad === 'back') return [cx + (homeX < 50 ? -5.0 : 5.0), cy];
          return [cx, cy];
        }
        if (foot.pad === 'jump') return [homeX, 43];
        // Clean dead-zone: boots sit flanking HOME until an intentional step starts.
        if (Math.abs(foot.dx) < 0.16 && foot.lift < 0.14) return [homeX, HOME_Y];
        return [homeX + Math.max(-4.5, Math.min(4.5, foot.dx * 12)), HOME_Y - Math.max(-4, Math.min(5, foot.lift * 12))];
      };
      const [tlx, tly] = rawTarget(floor.left, HOME_L_X);
      const [trx, try_] = rawTarget(floor.right, HOME_R_X);
      // Snappy arcade damping (~29ms): hugs fast footwork tightly with zero jitter!
      const smooth = reduced ? 1 : 1 - Math.exp(-safeDt * 34);
      bootLX += (tlx - bootLX) * smooth;
      bootLY += (tly - bootLY) * smooth;
      bootRX += (trx - bootRX) * smooth;
      bootRY += (try_ - bootRY) * smooth;
      const lBurst = Math.abs(floor.left.vx) > 0.85 || floor.left.vlift > 0.95;
      const rBurst = Math.abs(floor.right.vx) > 0.85 || floor.right.vlift > 0.95;
      placeBoot(bootL, bootLX, bootLY, floor.left.lift, lBurst);
      placeBoot(bootR, bootRX, bootRY, floor.right.lift, rBurst);
    }

    // Real measured camera-frame age compensation so beats stepped on time physically score PERFECT!
    const lagComp = Math.min(0.18, Math.max(inputLag(), lastFrameAgeMs / 1000));
    for (const padId of freshTriggers) {
      triggerPad(padId, nowSec - lagComp);
    }

    // Forgiving held-foot grace: if a player stepped onto the right pad just ahead of the beat, score it cleanly!
    if (elapsed >= 0 && floor.activePads.length) {
      const lagSec = nowSec - lagComp;
      for (const ev of events) {
        if (session.resolved.has(ev.id)) continue;
        const delta = lagSec - ev.timeSec;
        if (delta >= -0.09 && delta <= 0.08 && floor.activePads.includes(ev.pad)) {
          const fb = session.hit(ev.pad, lagSec);
          if (fb) handleFeedback(fb);
        }
      }
    }

    // Highlight ALL pads currently touched + live directional INTENT glow as feet launch!
    const padIntent: Partial<Record<StepPadId, number>> = {};
    for (const f of [floor.left, floor.right]) {
      if (f.intentPad && f.intentStrength > (padIntent[f.intentPad] ?? 0)) {
        padIntent[f.intentPad] = f.intentStrength;
      }
    }
    padEls.forEach((el, id) => {
      const flash = (padFlashUntil[id] ?? -1) > elapsed;
      const missFlash = (padMissUntil[id] ?? -1) > elapsed;
      el.classList.toggle('active', floor.activePads.includes(id));
      el.classList.toggle('hit-flash', flash);
      el.classList.toggle('miss-flash', missFlash);
      el.style.setProperty('--intent', (padIntent[id] ?? 0).toFixed(2));
    });

    if (elapsed >= 0) {
      const misses = session.sweepMisses(nowSec);
      if (misses.length) handleFeedback(misses[misses.length - 1]);
      renderNotes(nowSec);
      if (nowSec >= durationSec) finishRound();
    }

    if (elapsed > popHideAt) popEl.classList.remove('show');
    syncHud();
  };

  // Expose deterministic E2E test hook
  const api = {
    snapshot: () => ({
      stage,
      song: song.name,
      bpm: song.bpm,
      elapsed,
      nowSec: currentSongSec(),
      padCount: spec.padCount,
      onboarding,
      feetLocked,
      startSec,
      poseHz: Math.round(poseHz),
      frameAgeMs: Math.round(lastFrameAgeMs),
      lockCountdown: feetLocked ? Math.max(0, startSec - lockedHoldSec) : startSec,
      floor: lastFloor,
      upcoming: events.filter((e) => !session.resolved.has(e.id)).slice(0, 5),
      stats: { ...session.stats },
    }),
    stepPad: (pad: StepPadId) => triggerPad(pad, currentSongSec()),
    advance: (ms: number) => {
      const steps = Math.max(1, Math.ceil(ms / 16));
      const dt = ms / 1000 / steps;
      for (let i = 0; i < steps; i++) step(dt);
    },
  };
  (window as Window & { __stepgrid?: typeof api }).__stepgrid = api;

  const loop = Object.assign((dt: number) => step(dt), {
    onPauseChange: ({ paused: p, reason }: PauseChange) => {
      paused = p;
      if (p) {
        musicCtrl?.stop();
        musicCtrl = null;
        stopAllSfx();
      } else {
        if (reason === 'tracking') {
          onRecenter();
        } else if (elapsed >= 0 && !ended && !onboarding) {
          startMusic(elapsed);
        }
      }
    },
  });

  cleanup(() => {
    ended = true;
    musicCtrl?.stop();
    musicCtrl = null;
    stopAllSfx();
    ro.disconnect();
    window.removeEventListener('keydown', onKeyDown);
    timerBtns.forEach((b) => b.removeEventListener('click', onTimerPick));
    calBox.removeEventListener('click', stopBubble);
    calBox.removeEventListener('pointerdown', stopBubble);
    recenterBtn.removeEventListener('click', onRecenterClick);
    recenterBtn.removeEventListener('pointerdown', stopBubble);
    matrixEl.removeEventListener('click', stopBubble);
    matrixEl.removeEventListener('pointerdown', stopBubble);
    calGoBtn.removeEventListener('click', finishOnboarding);
    calSkipBtn.removeEventListener('click', onSkipOnboarding);
    padEls.forEach((el) => el.removeEventListener('pointerdown', onPadClick));
    noteNodes.forEach((el) => el.remove());
    noteNodes.clear();
    root.remove();
    delete (window as Window & { __stepgrid?: typeof api }).__stepgrid;
  });

  syncHud();
  return loop;
}
