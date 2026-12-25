// STEP GRID V2 — Option 2: Air Hands + Center Clap + Floor L/R Feet + Full-Width Jump Wave
// AudioContext-locked to src/song.ts, GPU translate3d() motion, crisp neon SVGs & 3-tap reach calibration.
import {
  JUDGEMENT_COLOR,
  JUDGEMENT_LABEL,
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
import { audio, blip, inputLag, stopAllSfx, type Game, type PauseChange } from '../kit.ts';
import { players, poseSamples, sim } from '../pose.ts';
import '../step-grid.css';

const SHOE_SVG = (side: 'L' | 'R', fill: string, stroke: string, badge: 'L' | 'R') =>
  `<svg viewBox="0 0 64 96">${
    side === 'R' ? '<g transform="translate(64,0) scale(-1,1)">' : '<g>'
  }<path d="M22 10c10-2 20 8 22 24 1 11-2 20-3 28-1 9 2 18-4 24-5 5-16 4-21-2-6-7-4-17-3-26 1-10-4-18-3-29 1-11 4-17 12-19Z" fill="${fill}" stroke="${stroke}" stroke-width="4.2" stroke-linejoin="round"/><path d="M18 28h18M17 40h20M19 52h18" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" opacity=".82"/></g><circle cx="${side === 'L' ? 27 : 37}" cy="58" r="12" fill="#0b031d" stroke="#fff" stroke-width="2"/><text x="${side === 'L' ? 27 : 37}" y="62.5" text-anchor="middle" fill="#fff" font-size="13" font-weight="900" font-family="system-ui,sans-serif">${badge}</text></svg>`;

const HAND_SVG = (side: 'L' | 'R', color: string) =>
  `<svg viewBox="0 0 64 64">${
    side === 'R' ? '<g transform="translate(64,0) scale(-1,1)">' : '<g>'
  }<path d="M18 33V19a4 4 0 0 1 8 0v10M26 29V12a4 4 0 0 1 8 0v17M34 29V15a4 4 0 0 1 8 0v16M42 31V22a3.8 3.8 0 0 1 7.6 0v15c0 11-7 19-18 19-8.5 0-14-4.5-18.4-12.6L9.4 36a3.8 3.8 0 0 1 6.7-3.6L18 35" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;

const STICK_ICON_SVG = (side: 'L' | 'R', color: string) =>
  `<svg viewBox="0 0 64 64">${
    side === 'R' ? '<g transform="translate(64,0) scale(-1,1)">' : '<g>'
  }<ellipse cx="32" cy="36" rx="22" ry="13" fill="rgba(255,255,255,0.06)" stroke="${color}" stroke-width="3.6"/><ellipse cx="32" cy="36" rx="11" ry="6.2" fill="none" stroke="#fff" stroke-width="2" opacity=".72"/><line x1="16" y1="14" x2="31" y2="33" stroke="${color}" stroke-width="4.2" stroke-linecap="round"/><circle cx="32" cy="34" r="4.5" fill="#fff"/></g></svg>`;

const STICK_BIG_SVG = (side: 'L' | 'R', color: string) => {
  const gradId = `sg-wood-${side}`;
  return `<svg viewBox="0 0 180 220" aria-hidden="true">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#f6d8a8"/>
        <stop offset="48%" stop-color="#dfa864"/>
        <stop offset="100%" stop-color="#9e642b"/>
      </linearGradient>
    </defs>
    <!-- Tapered 3D drumstick pointing cleanly UP into the lane (Metronomegirl arcade style!) -->
    <polygon points="82,208 98,208 94,30 86,30" fill="url(#${gradId})" stroke="${color}" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="90" cy="24" rx="9" ry="12" fill="#fff7e6" stroke="${color}" stroke-width="3"/>
    <rect x="81" y="138" width="18" height="22" rx="4" fill="#0b031d" stroke="${color}" stroke-width="2.4"/>
    <text x="90" y="153.5" text-anchor="middle" fill="#fff" font-size="13" font-weight="900" font-family="system-ui,sans-serif">${side}</text>
  </svg>`;
};

const CLAP_SVG = (color: string) =>
  `<svg viewBox="0 0 72 72"><g fill="none" stroke="${color}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"><path d="M36 9v7M22 14l4 5M50 14l-4 5"/><path d="M26 56l-9-16a3.5 3.5 0 0 1 6-3.6l4 6M22 39l-3-10a3.4 3.4 0 0 1 6.4-2.2l4.6 13M29 33l-1-9a3.3 3.3 0 0 1 6.5-.8l1.5 14"/><path d="M46 56l9-16a3.5 3.5 0 0 0-6-3.6l-4 6M50 39l3-10a3.4 3.4 0 0 0-6.4-2.2L42 39.8"/><path d="M26 56c3 4 6.5 6 10 6s7-2 10-6"/></g></svg>`;

const HOME_L_X = 41.5;
const HOME_R_X = 58.5;
const FLOOR_HOME_Y = 76;

const KEY_TO_PAD: Record<string, StepPadId> = {
  q: 'lhand',
  w: 'clap',
  arrowup: 'clap',
  e: 'rhand',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  ' ': 'jump',
};

export default function stepGrid({ stage, onEnd, scene, cleanup }: Game) {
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
  root.setAttribute('aria-label', 'Step Grid V2 dance floor');

  const progressDots = [1, 2, 3, 4, 5]
    .map((s) => `<i class="${s < stage ? 'on' : s === stage ? 'now' : ''}"></i>`)
    .join('');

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
          <div class="sg-floor-badge" data-ok="true"><i aria-hidden="true"></i><span>FLOOR READY</span><button type="button" class="sg-recenter" aria-label="Re-center stance">Re-center</button></div>
          <span class="sg-time">0:00</span>
        </div>
      </div>
    </div>

    <!-- AIR ZONE: L DRUM / HAND · CLAP · R DRUM / HAND -->
    <div class="sg-air-zone" role="group" aria-label="Air drumstick, hand and clap targets">
      <div class="sg-air-lanes" aria-hidden="true">
        <div style="--lc:#ff4d8d"></div>
        <div class="${spec.allowClap ? '' : 'off'}" style="--lc:#fbbf24"></div>
        <div style="--lc:#2ef2c2"></div>
      </div>
      <div class="sg-air-notes" aria-hidden="true"></div>
      <div class="sg-air-targets">
        <button type="button" class="sg-air-pad" data-pad="lhand" style="--c:#ff4d8d" aria-label="Left air target">
          ${STICK_ICON_SVG('L', '#ff4d8d')}
          <small>L DRUM</small>
        </button>
        <button type="button" class="sg-air-pad clap${spec.allowClap ? '' : ' dim'}" data-pad="clap" style="--c:#fbbf24" aria-label="Overhead clap target">
          ${CLAP_SVG('#ffe57f')}
          <small>${spec.allowClap ? 'CLAP' : 'CLAP · STG 3'}</small>
        </button>
        <button type="button" class="sg-air-pad" data-pad="rhand" style="--c:#2ef2c2" aria-label="Right air target">
          ${STICK_ICON_SVG('R', '#2ef2c2')}
          <small>R DRUM</small>
        </button>
      </div>
    </div>

    <div class="sg-edge-flash" aria-hidden="true"></div>
    <div class="sg-eq left" aria-hidden="true">
      <i style="--k:.45"></i><i style="--k:.85"></i><i style="--k:.65"></i><i style="--k:1"></i><i style="--k:.52"></i>
    </div>
    <div class="sg-eq right" aria-hidden="true">
      <i style="--k:.52"></i><i style="--k:1"></i><i style="--k:.65"></i><i style="--k:.85"></i><i style="--k:.45"></i>
    </div>

    <!-- Free-flowing full-screen Drumsticks & Cursor Hands (follow your real wrists 1:1!) -->
    <div class="sg-stick left" aria-hidden="true">${STICK_BIG_SVG('L', '#ff4d8d')}<i class="sg-stick-flash"></i></div>
    <div class="sg-stick right" aria-hidden="true">${STICK_BIG_SVG('R', '#2ef2c2')}<i class="sg-stick-flash"></i></div>
    <div class="sg-cursor-hand left" aria-hidden="true">${HAND_SVG('L', '#ff4d8d')}</div>
    <div class="sg-cursor-hand right" aria-hidden="true">${HAND_SVG('R', '#2ef2c2')}</div>

    <div class="sg-jump-banner" hidden aria-live="polite">
      <span class="sg-jb-arrows">▲ ▲ ▲</span>
      <strong>⤒ JUMP! · BOTH FEET UP</strong>
      <span class="sg-jb-arrows">▲ ▲ ▲</span>
    </div>

    <div class="sg-pop" aria-live="polite"><span class="sg-pop-main"></span><small class="sg-pop-sub"></small></div>

    <!-- FLOOR ZONE: Clean L FOOT · HOME · R FOOT + Full-width gold JUMP laser bar -->
    <div class="sg-runway-wrap">
      <div class="sg-runway">
        <div class="sg-lanes" aria-hidden="true"><div></div><div></div><div></div></div>
        <div class="sg-notes-layer" aria-hidden="true"></div>
        <div class="sg-floor-row" role="group" aria-label="Floor dance mat">
          <button type="button" class="sg-pad" data-pad="left" style="--c:#ff4d8d" aria-label="Left foot pad">
            <b>←</b>
            <small>L FOOT</small>
          </button>
          <button type="button" class="sg-pad home" data-pad="jump" aria-label="HOME and jump pad">
            <span class="sg-jump-chevrons" aria-hidden="true">▲ ▲ ▲</span>
            <small>HOME</small>
            ${spec.allowJump ? '' : '<span class="sg-home-sub">JUMP · STG 4</span>'}
            <span class="sg-jump-meter" aria-hidden="true"><i class="sg-jump-meter-fill"></i><em class="sg-jump-meter-line"></em></span>
          </button>
          <button type="button" class="sg-pad" data-pad="right" style="--c:#2ef2c2" aria-label="Right foot pad">
            <b>→</b>
            <small>R FOOT</small>
          </button>
        </div>
        <div class="sg-boot left" aria-hidden="true">${SHOE_SVG('L', 'rgba(255,77,141,.92)', '#fff', 'L')}</div>
        <div class="sg-boot right" aria-hidden="true">${SHOE_SVG('R', 'rgba(46,242,194,.92)', '#fff', 'R')}</div>
      </div>
    </div>

    <div class="sg-countdown" aria-live="assertive"></div>
    <div class="sg-tip">
      <button type="button" class="sg-style-toggle" aria-label="Toggle between neon drumsticks and hands">Drums ⇄ Hands</button>
      <span class="sg-tip-text"></span>
    </div>

    <div class="sg-calibrate" ${sim ? 'hidden' : ''} role="status" aria-live="polite">
      <div class="sg-cal-cam-wrap">
        <canvas class="sg-cal-cam" width="960" height="540"></canvas>
        <div class="sg-big-step" hidden><small></small><strong></strong></div>
        <div class="sg-cal-badges">
          <span class="sg-foot-pill left" data-state="wait"><i aria-hidden="true"></i><b>L FOOT · STEP IN</b></span>
          <div class="sg-step-chips">
            <span class="sg-schip" data-step="tapLeft">1. Tap LEFT</span>
            <span class="sg-schip" data-step="tapRight">2. Tap RIGHT</span>
            <span class="sg-schip" data-step="clap">3. Clap!</span>
          </div>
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
            <small class="sg-cal-sub">Quick 3-tap check tailors pads to your reach — or click Let's Dance anytime after locking</small>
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
  `;

  host.appendChild(root);

  const scoreEl = root.querySelector<HTMLElement>('.sg-score')!;
  const multEl = root.querySelector<HTMLElement>('.sg-mult')!;
  const grooveLabelEl = root.querySelector<HTMLElement>('.sg-groove-label')!;
  const grooveFillEl = root.querySelector<HTMLElement>('.sg-groove-fill')!;
  const timeEl = root.querySelector<HTMLElement>('.sg-time')!;
  const airZoneEl = root.querySelector<HTMLElement>('.sg-air-zone')!;
  const airNotesLayer = root.querySelector<HTMLElement>('.sg-air-notes')!;
  const stickL = root.querySelector<HTMLElement>('.sg-stick.left')!;
  const stickR = root.querySelector<HTMLElement>('.sg-stick.right')!;
  const stickFlashL = stickL.querySelector<HTMLElement>('.sg-stick-flash')!;
  const stickFlashR = stickR.querySelector<HTMLElement>('.sg-stick-flash')!;
  const handCurL = root.querySelector<HTMLElement>('.sg-cursor-hand.left')!;
  const handCurR = root.querySelector<HTMLElement>('.sg-cursor-hand.right')!;
  const edgeFlashEl = root.querySelector<HTMLElement>('.sg-edge-flash')!;
  const jumpBannerEl = root.querySelector<HTMLElement>('.sg-jump-banner')!;
  const jumpMeterFill = root.querySelector<HTMLElement>('.sg-jump-meter-fill')!;
  const tipEl = root.querySelector<HTMLElement>('.sg-tip')!;
  const tipTextEl = root.querySelector<HTMLElement>('.sg-tip-text')!;
  const styleToggleBtn = root.querySelector<HTMLButtonElement>('.sg-style-toggle')!;
  const floorRowEl = root.querySelector<HTMLElement>('.sg-floor-row')!;
  const runwayEl = root.querySelector<HTMLElement>('.sg-runway')!;
  const notesLayer = root.querySelector<HTMLElement>('.sg-notes-layer')!;
  const popEl = root.querySelector<HTMLElement>('.sg-pop')!;
  const popMainEl = root.querySelector<HTMLElement>('.sg-pop-main')!;
  const popSubEl = root.querySelector<HTMLElement>('.sg-pop-sub')!;
  const cdEl = root.querySelector<HTMLElement>('.sg-countdown')!;
  const floorBadge = root.querySelector<HTMLElement>('.sg-floor-badge')!;
  const floorBadgeText = floorBadge.querySelector('span')!;
  const recenterBtn = root.querySelector<HTMLButtonElement>('.sg-recenter')!;
  const calBox = root.querySelector<HTMLElement>('.sg-calibrate')!;
  const calCanvas = root.querySelector<HTMLCanvasElement>('.sg-cal-cam')!;
  const calCtx = calCanvas.getContext('2d')!;
  const bigStepEl = root.querySelector<HTMLElement>('.sg-big-step')!;
  const bigStepSmallEl = bigStepEl.querySelector('small')!;
  const bigStepStrongEl = bigStepEl.querySelector('strong')!;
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
  const stepChipsWrap = root.querySelector<HTMLElement>('.sg-step-chips')!;
  const chipLeft = root.querySelector<HTMLElement>('.sg-schip[data-step="tapLeft"]')!;
  const chipRight = root.querySelector<HTMLElement>('.sg-schip[data-step="tapRight"]')!;
  const chipClap = root.querySelector<HTMLElement>('.sg-schip[data-step="clap"]')!;
  const lockBanner = root.querySelector<HTMLElement>('.sg-lock-banner')!;
  const timerBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('.sg-timer-opt'));
  const bootL = root.querySelector<HTMLElement>('.sg-boot.left')!;
  const bootR = root.querySelector<HTMLElement>('.sg-boot.right')!;

  const padEls = new Map<StepPadId, HTMLButtonElement>();
  root.querySelectorAll<HTMLButtonElement>('[data-pad]').forEach((el) => {
    padEls.set(el.dataset.pad as StepPadId, el);
  });

  // Cache layout geometry via ResizeObserver for zero-reflow GPU translate3d() animations.
  let runwayW = runwayEl.offsetWidth || 820;
  let runwayH = runwayEl.offsetHeight || 460;
  let airW = airZoneEl.offsetWidth || 820;
  let airH = airZoneEl.offsetHeight || 300;
  let airPadH = 112;
  let airRect = { left: 290, right: 1150, top: 66, bottom: 464, width: 860, height: 398 };
  let airColX: Record<'lhand' | 'clap' | 'rhand', number> = {
    lhand: airW / 6,
    clap: airW / 2,
    rhand: (airW * 5) / 6,
  };
  const measure = () => {
    runwayW = runwayEl.offsetWidth || runwayW;
    runwayH = runwayEl.offsetHeight || runwayH;
    airW = airZoneEl.offsetWidth || airW;
    airH = airZoneEl.offsetHeight || airH;
    const br = airZoneEl.getBoundingClientRect();
    if (br.width > 0 && br.height > 0) airRect = { left: br.left, right: br.right, top: br.top, bottom: br.bottom, width: br.width, height: br.height };
    const lPad = padEls.get('lhand');
    const cPad = padEls.get('clap');
    const rPad = padEls.get('rhand');
    const gap = airW < 520 ? 8 : 18;
    const colW = (airW - gap * 2) / 3;
    airPadH = lPad?.offsetHeight || (airW < 520 ? 74 : 112);
    airColX = {
      lhand: lPad && lPad.offsetWidth > 0 ? lPad.offsetLeft + lPad.offsetWidth * 0.5 : colW * 0.5,
      clap: cPad && cPad.offsetWidth > 0 ? cPad.offsetLeft + cPad.offsetWidth * 0.5 : airW * 0.5,
      rhand: rPad && rPad.offsetWidth > 0 ? rPad.offsetLeft + rPad.offsetWidth * 0.5 : airW - colW * 0.5,
    };
  };
  const ro = new ResizeObserver(measure);
  ro.observe(runwayEl);
  ro.observe(airZoneEl);
  measure();

  const placeBoot = (el: HTMLElement, xPct: number, yPct: number, lift = 0, burst = false, gold = false) => {
    const px = (xPct / 100) * runwayW;
    const py = (yPct / 100) * runwayH;
    const sc = 1 + lift * 0.22 + (gold ? 0.16 : burst ? 0.08 : 0);
    el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
    el.classList.toggle('burst', burst);
    el.classList.toggle('jump', gold);
  };

  const readSavedAirStyle = (): 'drums' | 'hands' => {
    try {
      return localStorage.getItem('moon.stepgrid.airStyle') === 'hands' ? 'hands' : 'drums';
    } catch {
      return 'drums';
    }
  };
  let airStyle: 'drums' | 'hands' = readSavedAirStyle();
  const airNotes = new Map<string, HTMLElement[]>();
  const syncAirStyle = () => {
    root.dataset.airStyle = airStyle;
    const isDrums = airStyle === 'drums';
    const lPad = padEls.get('lhand');
    const rPad = padEls.get('rhand');
    if (lPad) {
      lPad.innerHTML = `${isDrums ? STICK_ICON_SVG('L', '#ff4d8d') : HAND_SVG('L', '#ff4d8d')}<small>${isDrums ? 'L DRUM' : 'L HAND'}</small>`;
    }
    if (rPad) {
      rPad.innerHTML = `${isDrums ? STICK_ICON_SVG('R', '#2ef2c2') : HAND_SVG('R', '#2ef2c2')}<small>${isDrums ? 'R DRUM' : 'R HAND'}</small>`;
    }
    styleToggleBtn.textContent = isDrums ? 'Drums ⇄ Hands' : 'Hands ⇄ Drums';
    styleToggleBtn.setAttribute('aria-pressed', String(isDrums));
    tipTextEl.textContent = sim
      ? `Q/E ${isDrums ? 'drums' : 'hands'} · W clap · A/D feet · Space jump`
      : 'R to re-center';
    for (const [id, els] of airNotes) {
      const ev = events.find((e) => e.id === id);
      if (!ev || ev.pad === 'clap') continue;
      els[0].textContent = ev.pad === 'lhand' ? (isDrums ? 'L DRUM' : 'L HAND') : (isDrums ? 'R DRUM' : 'R HAND');
    }
  };
  syncAirStyle();

  const floorNotes = new Map<string, HTMLElement>();
  const padFlashUntil: Partial<Record<StepPadId, number>> = {};
  const padMissUntil: Partial<Record<StepPadId, number>> = {};

  const showDebug = location.search.includes('debug=1');
  const debugEl = document.createElement('div');
  debugEl.style.cssText = 'position:absolute;left:30px;top:140px;z-index:28;padding:4px 10px;border-radius:8px;background:rgba(0,0,0,.86);border:1px solid rgba(46,242,194,.45);font:700 11px/1.3 ui-monospace,monospace;color:#2ef2c2;display:' + (showDebug ? 'block' : 'none');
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

  let musicCtrl: ReturnType<typeof playSong> | null = null;
  let lastFloor: ReturnType<typeof tracker.update> | null = null;
  let lastPoseSeq = -1;
  let lastPoseAt = 0;
  let poseHz = 0;
  let lastFrameAgeMs = 0;
  let bootLX = HOME_L_X, bootLY = FLOOR_HOME_Y, bootRX = HOME_R_X, bootRY = FLOOR_HOME_Y;
  let onboarding = !sim;
  let calDoneReady = false;
  let lockedHoldSec = 0;
  let calTime = 0;
  let elapsed = -2.2;
  let ended = false;
  let paused = false;
  let popHideAt = 0;
  let lastCombo = 0;
  let lastMult = 1;
  let stickVisLX = window.innerWidth * 0.28;
  let stickVisLY = window.innerHeight * 0.48;
  let stickVisRX = window.innerWidth * 0.72;
  let stickVisRY = window.innerHeight * 0.48;
  let stickAngleL = 12;
  let stickAngleR = -12;
  let simPointerL: [number, number] | null = null;
  let simPointerR: [number, number] | null = null;
  let manualOffsetSec = 0;

  const setFootPill = (el: HTMLElement, textEl: HTMLElement, side: 'L' | 'R', locked: boolean, ready: boolean) => {
    el.dataset.state = locked ? 'locked' : ready ? 'ready' : 'wait';
    textEl.textContent = locked ? `${side} FOOT · LOCKED` : ready ? `${side} FOOT · IN BOX` : `${side} FOOT · STEP IN`;
  };

  const drawCalCam = (body: number[][], state: ReturnType<typeof tracker.update>) => {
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
    calCtx.fillStyle = 'rgba(9, 4, 22, 0.24)';
    calCtx.fillRect(0, 0, w, h);

    // Outer framing guide box
    const boxColor = state.calibrated ? '#deff75' : state.inSweetSpot ? '#2ef2c2' : '#fbbf24';
    calCtx.strokeStyle = boxColor;
    calCtx.lineWidth = state.calibrated ? 5 : 4;
    calCtx.setLineDash(state.calibrated ? [] : [14, 10]);
    calCtx.strokeRect(w * 0.22, h * 0.10, w * 0.56, h * 0.84);
    calCtx.setLineDash([]);

    // Air drum/hand & Clap guide rings inside onboarding camera (dimmed during foot steps so eyes lock onto floor!)
    const airActive = state.calStage === 'clap' || state.calibrated;
    const dimForFoot = state.calStage === 'tapLeft' || state.calStage === 'tapRight';
    const isDrums = airStyle === 'drums';
    const drawAirRing = (cx: number, cy: number, r: number, color: string, label: string, hot: boolean, dim: boolean) => {
      calCtx.save();
      calCtx.globalAlpha = dim && !hot ? 0.28 : 1;
      calCtx.fillStyle = hot ? color.replace(')', ', 0.34)').replace('rgb', 'rgba') : 'rgba(12, 9, 24, 0.40)';
      calCtx.strokeStyle = color;
      calCtx.lineWidth = hot ? 5 : airActive ? 3.5 : 2.5;
      calCtx.beginPath();
      calCtx.arc(cx, cy, r, 0, Math.PI * 2);
      calCtx.fill();
      calCtx.stroke();
      calCtx.fillStyle = '#fff';
      calCtx.font = '900 14px system-ui, sans-serif';
      calCtx.textAlign = 'center';
      calCtx.textBaseline = 'middle';
      calCtx.fillText(label, cx, cy);
      calCtx.restore();
    };
    drawAirRing(w * 0.30, h * 0.30, 44, state.lhand.active ? 'rgb(255,77,141)' : '#ff4d8d', isDrums ? 'L DRUM' : 'L HAND', state.lhand.active, dimForFoot);
    drawAirRing(w * 0.70, h * 0.30, 44, state.rhand.active ? 'rgb(46,242,194)' : '#2ef2c2', isDrums ? 'R DRUM' : 'R HAND', state.rhand.active, dimForFoot);
    drawAirRing(w * 0.50, h * 0.21, 52, state.clap || state.calStage === 'clap' ? '#fbbf24' : 'rgba(251,191,36,0.55)', 'CLAP', state.clap, dimForFoot);

    // Dynamic footprint ovals hugging the player's actual foot height!
    const [lxN, lyN] = state.footAnchorL;
    const [rxN, ryN] = state.footAnchorR;
    const drawFootOval = (cx: number, cy: number, color: string, fill: string, solid: boolean, label?: string) => {
      calCtx.fillStyle = fill;
      calCtx.strokeStyle = color;
      calCtx.lineWidth = solid ? 4 : 3;
      calCtx.setLineDash(solid ? [] : [6, 5]);
      calCtx.beginPath();
      calCtx.ellipse(cx, cy, 34, 16, 0, 0, Math.PI * 2);
      calCtx.fill();
      calCtx.stroke();
      calCtx.setLineDash([]);
      if (label) {
        calCtx.fillStyle = '#fff';
        calCtx.font = '900 12px system-ui, sans-serif';
        calCtx.textAlign = 'center';
        calCtx.textBaseline = 'middle';
        calCtx.fillText(label, cx, cy);
      }
    };
    drawFootOval(lxN * w, lyN * h, state.leftInSpot ? '#ff4d8d' : '#fbbf24', 'rgba(255,77,141,0.22)', state.homeLocked || state.leftInSpot);
    drawFootOval(rxN * w, ryN * h, state.rightInSpot ? '#2ef2c2' : '#fbbf24', 'rgba(46,242,194,0.22)', state.homeLocked || state.rightInSpot);

    // Show personalized left/right reach target markers once HOME is locked!
    if (state.homeLocked) {
      const aspect = players[0].frame?.aspect > 0.4 ? players[0].frame.aspect : 16 / 9;
      const lrPx = (state.leftReach / aspect) * w;
      const rrPx = (state.rightReach / aspect) * w;
      drawFootOval(Math.max(46, lxN * w - lrPx), lyN * h, '#ff4d8d', state.calStage === 'tapLeft' ? 'rgba(255,77,141,0.38)' : 'rgba(255,77,141,0.16)', state.calStage !== 'tapLeft', state.calStage === 'tapLeft' ? 'TAP L' : 'L OK');
      drawFootOval(Math.min(w - 46, rxN * w + rrPx), ryN * h, '#2ef2c2', state.calStage === 'tapRight' ? 'rgba(46,242,194,0.38)' : 'rgba(46,242,194,0.16)', state.calStage === 'clap' || state.calibrated, state.calStage === 'tapRight' ? 'TAP R' : state.calStage === 'tapLeft' ? 'NEXT' : 'R OK');
    }

    // Tracked skeleton + bold wrist & ankle dots
    const segs = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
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
    for (const [idx, color, label] of [[15, '#ff4d8d', 'L'], [16, '#2ef2c2', 'R'], [27, '#ff4d8d', 'L'], [28, '#2ef2c2', 'R']] as const) {
      const q = body[idx];
      if (!q || q[2] < 0.2) continue;
      calCtx.fillStyle = color;
      calCtx.strokeStyle = '#fff';
      calCtx.lineWidth = 3.5;
      calCtx.beginPath();
      calCtx.arc(q[0] * w, q[1] * h, idx < 20 ? 14 : 16, 0, Math.PI * 2);
      calCtx.fill();
      calCtx.stroke();
      calCtx.fillStyle = '#0b031d';
      calCtx.font = '900 15px system-ui, sans-serif';
      calCtx.textAlign = 'center';
      calCtx.textBaseline = 'middle';
      calCtx.fillText(label, q[0] * w, q[1] * h + 1);
    }
  };

  // Multi-sensory feedback: punchy, jazzed-up arcade juice for EVERY hit & miss!
  const kickShake = (hard = false) => {
    if (reduced) return;
    const cls = hard ? 'shake-hard' : 'shake';
    root.classList.remove('shake', 'shake-hard');
    void root.offsetWidth;
    root.classList.add(cls);
  };

  const flashEdge = (color: string) => {
    if (reduced) return;
    edgeFlashEl.style.setProperty('--ec', color);
    edgeFlashEl.classList.remove('fire');
    void edgeFlashEl.offsetWidth;
    edgeFlashEl.classList.add('fire');
  };

  const popStickTip = (side: 'L' | 'R') => {
    const el = side === 'L' ? stickFlashL : stickFlashR;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  };

  const bounceEl = (el: HTMLElement) => {
    if (reduced) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  };

  const spawnJuice = (padId: StepPadId, color: string, sparkCount: number, doubleRing = false) => {
    const padEl = padEls.get(padId);
    if (!padEl) return;
    const ripple = document.createElement('div');
    ripple.className = 'sg-ripple';
    ripple.style.setProperty('--rc', color);
    padEl.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 420);
    if (doubleRing) {
      window.setTimeout(() => {
        const r2 = document.createElement('div');
        r2.className = 'sg-ripple';
        r2.style.setProperty('--rc', '#fff');
        padEl.appendChild(r2);
        window.setTimeout(() => r2.remove(), 420);
      }, 65);
    }
    if (!reduced) {
      for (let i = 0; i < sparkCount; i++) {
        const angle = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = 56 + Math.random() * 76;
        const sp = document.createElement('i');
        sp.className = 'sg-spark';
        sp.style.setProperty('--rc', i % 3 === 0 ? '#fff' : color);
        sp.style.setProperty('--sx', `${Math.round(Math.cos(angle) * dist)}px`);
        sp.style.setProperty('--sy', `${Math.round(Math.sin(angle) * dist)}px`);
        padEl.appendChild(sp);
        window.setTimeout(() => sp.remove(), 460);
      }
    }
  };

  const playDrumSfx = (side: 'lhand' | 'rhand') => {
    try {
      const ctx = audio();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const base = side === 'lhand' ? 235 : 310;
      osc.frequency.setValueAtTime(base * 1.55, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.11);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      blip(side === 'lhand' ? 880 : 1046.5, 0.06, 'sine', now, 0.11);
    } catch {
      blip(side === 'lhand' ? 720 : 880, 0.07);
    }
  };

  const playFootSfx = (side: 'left' | 'right') => {
    try {
      const ctx = audio();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(side === 'left' ? 140 : 165, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
      g.gain.setValueAtTime(0.30, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
      blip(side === 'left' ? 523.25 : 659.25, 0.06, 'triangle', now + 0.01, 0.11);
    } catch {
      blip(440, 0.06);
    }
  };

  const playComboTierSfx = () => {
    try {
      const ctx = audio();
      const t = ctx.currentTime;
      [659.25, 783.99, 1046.5].forEach((f, i) => blip(f, 0.08, 'triangle', t + i * 0.045, 0.11));
    } catch {}
  };

  const playClapSfx = () => {
    try {
      const ctx = audio();
      const now = ctx.currentTime;
      const bufLen = Math.floor(ctx.sampleRate * 0.11);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.9);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.setValueAtTime(1.0, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.34, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      blip(1174.7, 0.09, 'sine', now + 0.015, 0.12);
    } catch {
      blip(920, 0.06);
    }
  };

  const playJumpSfx = () => {
    try {
      const ctx = audio();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.24);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(f, 0.1, 'triangle', now + i * 0.03, 0.13));
    } catch {
      blip(520, 0.08);
    }
  };

  const playMissBuzzer = () => {
    try {
      const ctx = audio();
      const now = ctx.currentTime;
      [0, 0.09].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(i === 0 ? 155 : 112, now + offset);
        osc.frequency.exponentialRampToValueAtTime(68, now + offset + 0.11);
        g.gain.setValueAtTime(0.20, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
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
      // Ignore locked audio tab.
    }
  };

  const currentSongSec = () => {
    if (elapsed < 0) return elapsed;
    if (musicCtrl && !paused && !sim) {
      try {
        const ctx = audio();
        if (ctx.state === 'running') {
          const audioSec = musicCtrl.beats() * beatDur + manualOffsetSec;
          if (Number.isFinite(audioSec) && Math.abs(audioSec - elapsed) < 0.45) return audioSec;
        }
      } catch {
        // Fallback to elapsed clock.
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
    popHideAt = elapsed + 0.68;
  };

  const handleFeedback = (fb: HitFeedback) => {
    const color = JUDGEMENT_COLOR[fb.judgement];
    const s = session.stats;
    const pts = fb.points > 0 ? ` +${fb.points}` : '';
    const cue = fb.judgement === 'great' || fb.judgement === 'good' ? timingCue(fb.deltaSec) : 'spot';
    let sub = cue === 'early' ? 'EARLY' : cue === 'late' ? 'LATE' : '';
    const prefix = fb.pad === 'jump' && fb.judgement !== 'miss' ? '⤒ AIR TIME! ' : fb.pad === 'clap' && fb.judgement !== 'miss' ? 'CLAP BOOM! ' : '';
    if (fb.judgement === 'miss') {
      sub = lastCombo >= 3 ? `COMBO BROKEN (${lastCombo})` : 'KEEP THE BEAT!';
      showPop(`${JUDGEMENT_LABEL[fb.judgement]}`, '#ff4d6d', sub);
      padMissUntil[fb.pad] = elapsed + 0.28;
      flashEdge('#ff3b63');
      kickShake(true);
      playMissBuzzer();
    } else {
      if (s.combo >= 16) sub = `⚡ OVERDRIVE ×${s.multiplier}!`;
      else if (s.combo >= 10) sub = `🔥 ${s.combo} STREAK!`;
      else if (s.combo >= 6) sub = `ON FIRE · ${s.combo}!`;
      else if (s.combo === 3) sub = 'NICE ×3!';
      const hitColor = fb.pad === 'jump' ? '#fbbf24' : fb.pad === 'clap' ? '#fde047' : color;
      showPop(`${prefix}${JUDGEMENT_LABEL[fb.judgement]}${pts}`, hitColor, sub);
      padFlashUntil[fb.pad] = elapsed + 0.26;
      const isPerf = fb.judgement === 'perfect';
      spawnJuice(fb.pad, hitColor, isPerf ? 18 : fb.judgement === 'great' ? 11 : 6, isPerf);
      flashEdge(hitColor);
      bounceEl(scoreEl);
      if (s.multiplier > lastMult) {
        bounceEl(multEl);
        playComboTierSfx();
      }
      if (fb.pad === 'lhand') popStickTip('L');
      if (fb.pad === 'rhand') popStickTip('R');
      if (fb.pad === 'clap') { popStickTip('L'); popStickTip('R'); playClapSfx(); kickShake(false); }
      else if (fb.pad === 'jump') { playJumpSfx(); kickShake(true); }
      else if (fb.pad === 'lhand' || fb.pad === 'rhand') { playDrumSfx(fb.pad); if (isPerf) kickShake(false); }
      else { playFootSfx(fb.pad === 'left' ? 'left' : 'right'); if (isPerf) kickShake(false); }
    }
    lastCombo = s.combo;
    lastMult = s.multiplier;
    syncHud();
  };

  const triggerPad = (pad: StepPadId, nowSec = currentSongSec() - inputLag()) => {
    if (ended || paused || onboarding) return null;
    padFlashUntil[pad] = elapsed + 0.18;
    if (pad === 'lhand') popStickTip('L');
    if (pad === 'rhand') popStickTip('R');
    if (elapsed < 0) {
      blip(280, 0.035, 'triangle', undefined, 0.08);
      return null;
    }
    const fb = session.hit(pad, nowSec);
    if (fb) handleFeedback(fb);
    else {
      spawnJuice(pad, padSpec(pad).color, 5);
      if (pad === 'clap') playClapSfx();
      else if (pad === 'jump') playJumpSfx();
      else if (pad === 'lhand' || pad === 'rhand') playDrumSfx(pad);
      else playFootSfx(pad === 'left' ? 'left' : 'right');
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
    root.classList.toggle('overdrive', s.groove >= 80 || s.multiplier >= 6);
    root.style.setProperty('--energy', (0.42 + (s.groove / 100) * 0.58).toFixed(2));
    const left = Math.max(0, Math.ceil(durationSec - Math.max(0, currentSongSec())));
    timeEl.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };

  const startMusic = (offsetSec = Math.max(0, elapsed)) => {
    if (musicCtrl || ended) return;
    try {
      const ctx = audio();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      musicCtrl = playSong(song, ctx.currentTime + 0.04 - offsetSec);
    } catch {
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

  const finishOnboarding = () => {
    if (!lastFloor?.calibrated && lastFloor?.homeLocked) tracker.lockWithDefaults();
    onboarding = false;
    calDoneReady = false;
    lockedHoldSec = 0;
    lockBanner.hidden = true;
    calBox.hidden = true;
    playLockChime();
    spawnJuice('clap', '#deff75', 10);
    if (elapsed >= 0) {
      startMusic(elapsed);
      showPop('RESUMING!', '#2ef2c2');
    } else {
      elapsed = -0.35;
      popEl.classList.remove('show');
    }
  };

  const onRecenter = () => {
    tracker.recenter();
    onboarding = !sim;
    calDoneReady = false;
    lockedHoldSec = 0;
    lockBanner.hidden = true;
    stepChipsWrap.hidden = false;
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
      calSubEl.textContent = 'Quick 3-tap check tailors pads to your reach — or click Let’s Dance anytime after locking';
    } else {
      showPop('RE-CENTERED!', '#2ef2c2');
    }
  };

  const onSkipOnboarding = () => {
    onboarding = false;
    calDoneReady = false;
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
    try { localStorage.setItem('moon.stepgrid.startSec', String(val)); } catch {}
    syncTimerBtns();
    if (calDoneReady) lockedHoldSec = 0;
  };

  const stopBubble = (e: Event) => e.stopPropagation();
  const onStyleToggle = (e: Event) => {
    e.stopPropagation();
    airStyle = airStyle === 'drums' ? 'hands' : 'drums';
    try { localStorage.setItem('moon.stepgrid.airStyle', airStyle); } catch {}
    syncAirStyle();
  };
  const onPadClick = (e: Event) => {
    const id = (e.currentTarget as HTMLElement).dataset.pad as StepPadId | undefined;
    if (id) triggerPad(id, currentSongSec());
  };
  const onRecenterClick = (e: Event) => { e.stopPropagation(); onRecenter(); };

  padEls.forEach((el) => el.addEventListener('pointerdown', onPadClick));
  calBox.addEventListener('click', stopBubble);
  calBox.addEventListener('pointerdown', stopBubble);
  airZoneEl.addEventListener('click', stopBubble);
  airZoneEl.addEventListener('pointerdown', stopBubble);
  floorRowEl.addEventListener('click', stopBubble);
  floorRowEl.addEventListener('pointerdown', stopBubble);
  tipEl.addEventListener('click', stopBubble);
  tipEl.addEventListener('pointerdown', stopBubble);
  styleToggleBtn.addEventListener('click', onStyleToggle);
  styleToggleBtn.addEventListener('pointerdown', stopBubble);
  recenterBtn.addEventListener('click', onRecenterClick);
  recenterBtn.addEventListener('pointerdown', stopBubble);
  timerBtns.forEach((b) => b.addEventListener('click', onTimerPick));
  calGoBtn.addEventListener('click', finishOnboarding);
  calSkipBtn.addEventListener('click', onSkipOnboarding);

  const onPointerMove = (e: PointerEvent) => {
    if (!sim) return;
    if (e.clientX < window.innerWidth * 0.5) simPointerL = [e.clientX, e.clientY];
    else simPointerR = [e.clientX, e.clientY];
  };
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
      if (sim && (id === 'lhand' || id === 'rhand')) {
        const padRect = padEls.get(id)?.getBoundingClientRect();
        if (padRect) {
          if (id === 'lhand') simPointerL = [padRect.left + padRect.width * 0.5, padRect.top + padRect.height * 0.5];
          else simPointerR = [padRect.left + padRect.width * 0.5, padRect.top + padRect.height * 0.5];
        }
      }
      triggerPad(id, currentSongSec());
    }
  };
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);

  const renderNotes = (nowSec: number) => {
    const activeFloor = new Set<string>();
    const activeAir = new Set<string>();
    const padApproach: Partial<Record<StepPadId, number>> = {};
    let jumpSoon = false;
    const hitYFloor = runwayH * 0.77;
    const airStartY = 26;
    const airTargetY = Math.max(airStartY + 60, airH - airPadH * 0.5);
    const isDrums = airStyle === 'drums';

    for (const ev of events) {
      if (session.resolved.has(ev.id)) continue;
      const timeUntil = ev.timeSec - nowSec;
      if (timeUntil > spec.leadSec || timeUntil < -0.35) continue;

      const appr = Math.max(0, Math.min(1, 1 - timeUntil / 0.85));
      if (appr > (padApproach[ev.pad] ?? 0)) padApproach[ev.pad] = appr;
      const progress = Math.max(0, Math.min(1.06, 1 - timeUntil / spec.leadSec));

      if (ev.zone === 'air') {
        activeAir.add(ev.id);
        let els = airNotes.get(ev.id);
        if (!els) {
          const d = document.createElement('div');
          if (ev.pad === 'clap') {
            d.className = 'sg-orb clap-bar';
            d.style.setProperty('--c', '#fbbf24');
            d.textContent = 'CLAP!';
          } else {
            const info = padSpec(ev.pad);
            d.className = 'sg-orb';
            d.style.setProperty('--c', info.color);
            d.textContent = ev.pad === 'lhand' ? (isDrums ? 'L DRUM' : 'L HAND') : (isDrums ? 'R DRUM' : 'R HAND');
          }
          airNotesLayer.appendChild(d);
          els = [d];
          airNotes.set(ev.id, els);
        }
        const baseX = airColX[ev.pad === 'clap' ? 'clap' : ev.pad === 'lhand' ? 'lhand' : 'rhand'];
        // Converge X subtly toward center at the top so notes track cleanly INSIDE the 3D-tilted highway walls!
        const easedP = Math.pow(Math.max(0, progress), 1.18);
        const x = airW * 0.5 + (baseX - airW * 0.5) * (0.78 + Math.min(1, easedP) * 0.22);
        const y = airStartY + easedP * (airTargetY - airStartY);
        const sc = 0.68 + Math.min(1, easedP) * 0.36;
        els[0].style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
      } else {
        activeFloor.add(ev.id);
        if (ev.pad === 'jump' && timeUntil < 1.25) jumpSoon = true;
        let el = floorNotes.get(ev.id);
        if (!el) {
          el = document.createElement('div');
          const info = padSpec(ev.pad);
          el.className = ev.pad === 'jump' ? 'sg-note jump' : `sg-note lane-${ev.pad === 'left' ? 0 : 2}`;
          el.style.setProperty('--c', info.color);
          el.textContent = info.shortLabel;
          notesLayer.appendChild(el);
          floorNotes.set(ev.id, el);
        }
        const yPx = progress * hitYFloor;
        const sc = 0.76 + Math.min(1, progress) * 0.28;
        el.style.transform = `translate3d(0, ${yPx.toFixed(1)}px, 0) translateY(-50%) scale(${sc.toFixed(3)})`;
      }
    }

    for (const [id, el] of floorNotes) {
      if (!activeFloor.has(id)) { el.remove(); floorNotes.delete(id); }
    }
    for (const [id, els] of airNotes) {
      if (!activeAir.has(id)) { els.forEach((e) => e.remove()); airNotes.delete(id); }
    }

    padEls.forEach((el, id) => el.style.setProperty('--approach', (padApproach[id] ?? 0).toFixed(3)));
    padEls.get('jump')?.classList.toggle('jump-cue', jumpSoon);
    jumpBannerEl.hidden = !jumpSoon;
    root.classList.toggle('jump-live', jumpSoon);
  };

  const step = (dt: number) => {
    if (ended || paused) return;
    const safeDt = Math.max(0, Math.min(0.05, dt));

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
      const trackerSec = hasRealPose ? performance.now() / 1000 : (onboarding ? calTime : elapsed);
      const aspect = pl.frame?.aspect > 0.4 ? pl.frame.aspect : 16 / 9;
      floor = tracker.update(body, pl.present, trackerSec, spec.allowClap, spec.allowJump, aspect);
      lastFloor = floor;
    }
    floor = floor!;
    const freshTriggers = isFresh ? floor.triggered : [];

    if (showDebug) {
      debugEl.textContent = `${Math.round(poseHz || 0)}Hz age:${Math.round(lastFrameAgeMs)}ms st:${floor.calStage} L:${floor.left.dx.toFixed(2)} R:${floor.right.dx.toFixed(2)} H:${floor.lhand.raise.toFixed(2)}/${floor.rhand.raise.toFixed(2)} C:${floor.clap ? 1 : 0} J:${floor.jumping ? 1 : 0} pad:${floor.activePads.join(',') || 'HOME'}`;
    }

    // ---- ONBOARDING: HOME lock -> 3-tap personal reach -> LOCKED & LOADED countdown ----
    root.classList.toggle('calibrating', onboarding);
    if (onboarding) {
      calBox.hidden = false;
      drawCalCam(body, floor);
      setFootPill(leftPill, leftPillText, 'L', floor.homeLocked, floor.leftInSpot);
      setFootPill(rightPill, rightPillText, 'R', floor.homeLocked, floor.rightInSpot);
      calRingFill.style.strokeDashoffset = String(100 * (1 - floor.calibrationProgress));
      cdEl.textContent = '';
      bootL.style.opacity = '0';
      bootR.style.opacity = '0';
      stickL.classList.remove('strike');
      stickR.classList.remove('strike');
      padEls.forEach((el) => {
        el.classList.remove('active', 'hit-flash', 'miss-flash');
        el.style.setProperty('--intent', '0');
      });

      const bigStepMap: Record<string, [string, string, string]> = {
        home: ['HOLD STILL', 'STAND IN THE BOX', '#2ef2c2'],
        tapLeft: ['STEP 1 OF 3', '← TAP LEFT FOOT', '#ff4d8d'],
        tapRight: ['STEP 2 OF 3', 'TAP RIGHT FOOT →', '#2ef2c2'],
        clap: ['STEP 3 OF 3', 'GIVE A HIGH CLAP!', '#fbbf24'],
      };
      const stepBanner = !floor.calibrated ? bigStepMap[floor.calStage] : undefined;
      if (stepBanner) {
        bigStepEl.hidden = false;
        bigStepSmallEl.textContent = stepBanner[0];
        bigStepStrongEl.textContent = stepBanner[1];
        bigStepEl.style.setProperty('--sc', stepBanner[2]);
      } else {
        bigStepEl.hidden = true;
      }

      const stageIdx = floor.calStage === 'tapLeft' ? 1 : floor.calStage === 'tapRight' ? 2 : floor.calStage === 'clap' ? 3 : floor.calibrated ? 4 : 0;
      chipLeft.className = `sg-schip${stageIdx > 1 ? ' done' : stageIdx === 1 ? ' now' : ''}`;
      chipLeft.textContent = stageIdx > 1 ? '✓ 1. LEFT' : '1. Tap LEFT';
      chipRight.className = `sg-schip${stageIdx > 2 ? ' done' : stageIdx === 2 ? ' now' : ''}`;
      chipRight.textContent = stageIdx > 2 ? '✓ 2. RIGHT' : '2. Tap RIGHT';
      chipClap.className = `sg-schip${stageIdx > 3 ? ' done' : stageIdx === 3 ? ' now' : ''}`;
      chipClap.textContent = stageIdx > 3 ? '✓ 3. CLAP' : '3. Clap!';

      calGoBtn.disabled = !floor.homeLocked;

      if (floor.calibrated) {
        if (!calDoneReady) {
          calDoneReady = true;
          lockedHoldSec = 0;
          playLockChime();
          spawnJuice('clap', '#deff75', 8);
        }
        lockedHoldSec += safeDt;
        const remain = Math.max(0, startSec - lockedHoldSec);
        stepChipsWrap.hidden = true;
        lockBanner.hidden = false;
        lockBanner.textContent = `LOCKED & LOADED · ${Math.max(1, Math.ceil(remain))}`;
        calTitleEl.textContent = 'LOCKED & LOADED!';
        calCueEl.textContent = `Starting in ${remain.toFixed(1)}s — or tap Let’s Dance right now!`;
        calSubEl.textContent = 'Personalized reach locked · Hands, Clap, Feet & Jump ready!';
        floorBadge.dataset.ok = 'true';
        floorBadgeText.textContent = 'LOCKED';
        if (remain <= 0) finishOnboarding();
      } else {
        stepChipsWrap.hidden = false;
        lockBanner.hidden = true;
        calTitleEl.textContent = floor.homeLocked ? 'MAP YOUR PERSONAL REACH' : 'WALK INTO THE BOX & LOCK';
        calCueEl.textContent = floor.calibrationCue;
        calSubEl.textContent = floor.homeLocked
          ? 'Do these 3 quick taps so every pad matches your space — or tap Let’s Dance to skip'
          : 'Hold steady for 1.4s to lock your HOME stance';
        floorBadge.dataset.ok = String(floor.inSweetSpot);
        floorBadgeText.textContent = floor.homeLocked ? '3-TAP CHECK' : floor.inSweetSpot ? `${Math.round(floor.calibrationProgress * 100)}% LOCK` : 'SHOW FEET';
      }
      return;
    }

    const prevElapsed = elapsed;
    elapsed += safeDt;
    if (prevElapsed < 0 && elapsed >= 0) { startMusic(0); cdEl.textContent = 'GO!'; }
    else if (elapsed < 0) cdEl.textContent = String(Math.max(1, Math.ceil(-elapsed / 0.75)));
    else if (elapsed < 0.5) cdEl.textContent = 'GO!';
    else cdEl.textContent = '';

    const nowSec = currentSongSec();
    if (!reduced) {
      const beatFrac = ((Math.max(0, nowSec) / beatDur) % 1 + 1) % 1;
      root.style.setProperty('--beat', Math.pow(1 - beatFrac, 3).toFixed(3));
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
      bootLX = HOME_L_X; bootLY = FLOOR_HOME_Y; bootRX = HOME_R_X; bootRY = FLOOR_HOME_Y;
    } else {
      floorBadge.dataset.ok = 'true';
      floorBadgeText.textContent = 'FLOOR OK';
      bootL.style.opacity = '1';
      bootR.style.opacity = '1';
      // Continuous 1:1 floor motion left/right + crisp jump lift! (keep L boot strictly left of R at HOME)
      let lxTarget = floor.jumping ? HOME_L_X : floor.left.pad === 'left' ? 11.5 : HOME_L_X + (Math.abs(floor.left.dx) < 0.10 ? 0 : floor.left.dx * 24);
      let rxTarget = floor.jumping ? HOME_R_X : floor.right.pad === 'right' ? 88.5 : HOME_R_X + (Math.abs(floor.right.dx) < 0.10 ? 0 : floor.right.dx * 24);
      if (lxTarget > rxTarget - 8) {
        const mid = (lxTarget + rxTarget) * 0.5;
        lxTarget = mid - 4;
        rxTarget = mid + 4;
      }
      const yTarget = floor.jumping ? FLOOR_HOME_Y - 24 : FLOOR_HOME_Y;
      const smooth = reduced ? 1 : 1 - Math.exp(-safeDt * 36);
      bootLX += (lxTarget - bootLX) * smooth;
      bootRX += (rxTarget - bootRX) * smooth;
      bootLY += (yTarget - bootLY) * smooth;
      bootRY += (yTarget - bootRY) * smooth;
      placeBoot(bootL, bootLX, bootLY, floor.left.lift, Math.abs(floor.left.vx) > 1.2, floor.jumping);
      placeBoot(bootR, bootRX, bootRY, floor.right.lift, Math.abs(floor.right.vx) > 1.2, floor.jumping);
    }

    const lagComp = Math.min(0.18, Math.max(inputLag(), lastFrameAgeMs / 1000));
    for (const padId of freshTriggers) triggerPad(padId, nowSec - lagComp);

    // Forgiving held-pad grace window for rhythmic steps & hands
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

    padEls.forEach((el, id) => {
      const flash = (padFlashUntil[id] ?? -1) > elapsed;
      const missFlash = (padMissUntil[id] ?? -1) > elapsed;
      // Don't leave L/R DRUM pads stuck solid-lit just because arms are held up — flash crisply on strikes!
      const isHeldPad = id === 'lhand' || id === 'rhand' ? false : floor.activePads.includes(id);
      el.classList.toggle('active', isHeldPad);
      el.classList.toggle('hit-flash', flash);
      el.classList.toggle('miss-flash', missFlash);
      const intent =
        id === 'lhand' ? floor.lhand.raise * 0.55 :
        id === 'rhand' ? floor.rhand.raise * 0.55 :
        id === 'left' ? Math.max(0, -floor.left.dx) :
        id === 'right' ? Math.max(0, floor.right.dx) : 0;
      el.style.setProperty('--intent', intent.toFixed(2));
    });
    const lStrike = (padFlashUntil.lhand ?? -1) > elapsed;
    const rStrike = (padFlashUntil.rhand ?? -1) > elapsed;
    stickL.classList.toggle('strike', lStrike);
    stickR.classList.toggle('strike', rStrike);
    handCurL.classList.toggle('strike', lStrike);
    handCurR.classList.toggle('strike', rStrike);

    // Update live Jump lift meter inside HOME pad
    jumpMeterFill.style.setProperty('--jh', Math.max(0, Math.min(1, (floor.jumpHeight ?? 0) * 0.66)).toFixed(3));

    // Map free-flowing Drumsticks / Cursor Hands directly onto the Air Drum Zone (shoulder-relative, never hits top HUD!)
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const zoneCx = airRect.left + airRect.width * 0.5;
    const zoneW = airRect.width > 0 ? airRect.width : Math.min(860, vw * 0.88);
    const padCenterY = airRect.height > 0 ? airRect.bottom - airPadH * 0.5 : vh * 0.45;
    const minStickY = Math.max(airRect.top + 42, 118);
    const maxStickY = Math.min(vh - 70, padCenterY + 135);
    const minStickX = Math.max(54, airRect.left - 80);
    const maxStickX = Math.min(vw - 54, airRect.right + 80);

    const lsPt = body[11];
    const rsPt = body[12];
    const hasSh = lsPt && rsPt && lsPt[2] >= 0.25 && rsPt[2] >= 0.25;
    const shCx = hasSh ? (lsPt[0] + rsPt[0]) * 0.5 : 0.5;
    const shY = hasSh ? (lsPt[1] + rsPt[1]) * 0.5 : 0.30;
    const shSpan = hasSh ? Math.max(0.11, Math.abs(rsPt[0] - lsPt[0])) : 0.16;

    const mapHandX = (nx: number) => Math.max(minStickX, Math.min(maxStickX, zoneCx + ((nx - shCx) / (shSpan * 1.15)) * (zoneW * 0.38)));
    const mapHandY = (ny: number) => Math.max(minStickY, Math.min(maxStickY, padCenterY + ((ny - shY) / (shSpan * 1.05)) * 125));

    const lTargetX = sim && simPointerL ? simPointerL[0] : mapHandX(floor.lhand.x);
    const lTargetY = sim && simPointerL ? simPointerL[1] : mapHandY(floor.lhand.y);
    const rTargetX = sim && simPointerR ? simPointerR[0] : mapHandX(floor.rhand.x);
    const rTargetY = sim && simPointerR ? simPointerR[1] : mapHandY(floor.rhand.y);
    const follow = reduced ? 1 : 1 - Math.exp(-safeDt * 28);
    stickVisLX += (lTargetX - stickVisLX) * follow;
    stickVisLY += (lTargetY - stickVisLY) * follow;
    stickVisRX += (rTargetX - stickVisRX) * follow;
    stickVisRY += (rTargetY - stickVisRY) * follow;

    // Tilt sticks naturally from forearm vector (elbow -> wrist) blended with brisk hit kick!
    const lElb = body[13];
    const rElb = body[14];
    const lwPt = body[15];
    const rwPt = body[16];
    const lRawAngle = lElb && lwPt && lElb[2] >= 0.25 && lwPt[2] >= 0.25
      ? Math.max(-32, Math.min(34, (Math.atan2(lwPt[0] - lElb[0], -(lwPt[1] - lElb[1])) * 180) / Math.PI))
      : 14 + floor.lhand.vx * 10;
    const rRawAngle = rElb && rwPt && rElb[2] >= 0.25 && rwPt[2] >= 0.25
      ? Math.max(-34, Math.min(32, (Math.atan2(rwPt[0] - rElb[0], -(rwPt[1] - rElb[1])) * 180) / Math.PI))
      : -14 + floor.rhand.vx * 10;
    const lHitKick = lStrike ? 18 : 0;
    const rHitKick = rStrike ? -18 : 0;
    stickAngleL += (lRawAngle + lHitKick - stickAngleL) * follow;
    stickAngleR += (rRawAngle + rHitKick - stickAngleR) * follow;

    const showSticks = !onboarding && (sim || floor.handsReady || floor.feetVisible);
    stickL.classList.toggle('live', showSticks);
    stickR.classList.toggle('live', showSticks);
    handCurL.classList.toggle('live', showSticks);
    handCurR.classList.toggle('live', showSticks);

    stickL.style.transform = `translate3d(${stickVisLX.toFixed(1)}px, ${stickVisLY.toFixed(1)}px, 0) rotate(${stickAngleL.toFixed(1)}deg)`;
    stickR.style.transform = `translate3d(${stickVisRX.toFixed(1)}px, ${stickVisRY.toFixed(1)}px, 0) rotate(${stickAngleR.toFixed(1)}deg)`;
    handCurL.style.transform = `translate3d(${stickVisLX.toFixed(1)}px, ${stickVisLY.toFixed(1)}px, 0)`;
    handCurR.style.transform = `translate3d(${stickVisRX.toFixed(1)}px, ${stickVisRY.toFixed(1)}px, 0)`;

    if (elapsed >= 0) {
      const misses = session.sweepMisses(nowSec);
      if (misses.length) handleFeedback(misses[misses.length - 1]);
      renderNotes(nowSec);
      if (nowSec >= durationSec) finishRound();
    }

    if (elapsed > popHideAt) popEl.classList.remove('show');
    syncHud();
  };

  const api = {
    snapshot: () => ({
      stage,
      song: song.name,
      bpm: song.bpm,
      elapsed,
      nowSec: currentSongSec(),
      onboarding,
      calDoneReady,
      startSec,
      airStyle,
      poseHz: Math.round(poseHz),
      frameAgeMs: Math.round(lastFrameAgeMs),
      lockCountdown: calDoneReady ? Math.max(0, startSec - lockedHoldSec) : startSec,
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
      if (p) { musicCtrl?.stop(); musicCtrl = null; stopAllSfx(); }
      else if (reason === 'tracking') onRecenter();
      else if (elapsed >= 0 && !ended && !onboarding) startMusic(elapsed);
    },
  });

  cleanup(() => {
    ended = true;
    ro.disconnect();
    musicCtrl?.stop();
    musicCtrl = null;
    stopAllSfx();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('keydown', onKeyDown);
    calBox.removeEventListener('click', stopBubble);
    calBox.removeEventListener('pointerdown', stopBubble);
    airZoneEl.removeEventListener('click', stopBubble);
    airZoneEl.removeEventListener('pointerdown', stopBubble);
    floorRowEl.removeEventListener('click', stopBubble);
    floorRowEl.removeEventListener('pointerdown', stopBubble);
    tipEl.removeEventListener('click', stopBubble);
    tipEl.removeEventListener('pointerdown', stopBubble);
    styleToggleBtn.removeEventListener('click', onStyleToggle);
    styleToggleBtn.removeEventListener('pointerdown', stopBubble);
    recenterBtn.removeEventListener('click', onRecenterClick);
    recenterBtn.removeEventListener('pointerdown', stopBubble);
    timerBtns.forEach((b) => b.removeEventListener('click', onTimerPick));
    calGoBtn.removeEventListener('click', finishOnboarding);
    calSkipBtn.removeEventListener('click', onSkipOnboarding);
    padEls.forEach((el) => el.removeEventListener('pointerdown', onPadClick));
    floorNotes.forEach((el) => el.remove());
    floorNotes.clear();
    airNotes.forEach((els) => els.forEach((e) => e.remove()));
    airNotes.clear();
    root.remove();
    delete (window as Window & { __stepgrid?: typeof api }).__stepgrid;
  });

  syncHud();
  return loop;
}
