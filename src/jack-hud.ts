import './jack-hud.css';
import type { JackRapid } from './jack-rapid.ts';
import type { JackPower } from './jack-power.ts';
import { JACK_STAGE_TITLES } from './jack-combat.ts';
import { JACK_TUNING, type JackDifficulty } from './jack-settings.ts';

const text = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value;
};

const padScore = (n: number) => String(Math.max(0, Math.floor(n))).padStart(5, '0');

export type GunKind = 'pulse' | 'spread' | 'laser';

const GUN_META: Record<GunKind, { short: string; toast: string }> = {
  pulse: { short: 'PULSE', toast: 'PULSE' },
  spread: { short: 'SPREAD', toast: '3-WAY SPREAD' },
  laser: { short: 'RAIL LASER', toast: 'RAIL LASER' },
};

const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';

export function jackHud(
  n: number,
  team: boolean,
  stage: number,
  difficulty: JackDifficulty = 'sport',
  bountyDuel = true,
) {
  const host = document.querySelector('.stage') ?? document.body;
  const root = document.createElement('section');
  root.className = 'jack-hud';
  root.dataset.players = String(n);
  root.dataset.diff = difficulty;
  root.setAttribute('aria-label', 'Jack Attack round');

  const stageTitle = JACK_STAGE_TITLES[Math.max(0, Math.min(JACK_STAGE_TITLES.length - 1, stage - 1))];
  const diffTag =
    difficulty === 'sport' ? '' : `<em class="jack-diff-pill">${JACK_TUNING[difficulty].label.toUpperCase()}</em>`;

  const heartsHtml = (seatIdx: number) =>
    `<b class="jack-shields" data-lives-seat="${seatIdx}" aria-label="${n > 1 ? `Player ${seatIdx + 1} lives` : 'Lives'}">` +
    `${`<i class="jack-heart" data-on="true">${HEART_SVG}</i>`.repeat(5)}` +
    `</b>`;

  root.innerHTML =
    `<div class="jack-crt" aria-hidden="true"></div>` +
    `<div class="jack-hit-vignette" aria-hidden="true"></div>` +
    `<header>` +
    `<div class="jack-top-left">` +
    `<div class="jack-identity"><strong>JACK ATTACK</strong><b class="jack-score"><span class="jack-score-value">00000</span> <small>SCORE</small></b></div>` +
    (n === 1
      ? `<div class="jack-lives-bar" data-seat="0"><span class="jack-lives-label">LIVES</span>${heartsHtml(0)}<strong class="jack-hit" data-hit-seat="0" role="status" hidden></strong></div>`
      : '') +
    `</div>` +
    `<div class="jack-status">` +
    `<span>${stageTitle} ${diffTag}</span>` +
    `<strong class="jack-wave">WAVE 01</strong>` +
    `<div class="jack-status-meta"><b class="jack-time"><span class="jack-time-value">70</span><small>s</small></b>` +
    `<div class="jack-attack-clock" role="timer" aria-live="off" aria-label="Fleet attack countdown"></div></div>` +
    `</div>` +
    `</header>` +
    `<div class="jack-toast-stack">` +
    `<div class="jack-cue" role="status" hidden><b></b><span></span></div>` +
    `<div class="jack-duel-bar" hidden></div>` +
    `</div>` +
    `<footer>${Array.from(
      { length: n },
      (_, p) =>
        `<div class="jack-seat" data-seat="${p}">` +
        (n > 1
          ? `<div class="jack-seat-head"><span class="jack-seat-tag">${p + 1}UP${team ? ' ♥' : ''}</span>${heartsHtml(p)}<em class="jack-streak" hidden></em><strong class="jack-hit" data-hit-seat="${p}" role="status" hidden></strong></div>`
          : `<em class="jack-streak jack-streak-solo" hidden></em>`) +
        `<strong class="jack-hands" hidden></strong>` +
        `<div class="jack-seat-boss" hidden><span>MOTHERSHIP</span><progress max="8" value="8" aria-label="Commander health"></progress></div>` +
        `<div class="jack-energy" data-state="high"><span>POWER <b class="jack-energy-pct">100%</b></span><progress max="100" value="100" aria-label="Reactor power"></progress></div>` +
        `<div class="jack-loadout">` +
        `<div class="jack-rapid"><b>PULSE</b><span></span></div>` +
        `<div class="jack-power"><span>OVERDRIVE <b class="jack-charge">0/8</b></span><progress max="8" value="0" aria-label="Starfall charge"></progress><small class="jack-power-action" hidden></small></div>` +
        `</div>` +
        `</div>`,
    ).join('')}</footer>`;

  host.append(root);
  host.classList.add('jack-active');

  const wave = root.querySelector('.jack-wave')!;
  const cue = root.querySelector<HTMLElement>('.jack-cue')!;
  const cueTitle = cue.querySelector('b')!;
  const cueSub = cue.querySelector('span')!;
  const duelBar = root.querySelector<HTMLElement>('.jack-duel-bar')!;
  const hitVignette = root.querySelector<HTMLElement>('.jack-hit-vignette')!;
  const livesBar = root.querySelector<HTMLElement>('.jack-lives-bar');
  const attack = root.querySelector<HTMLElement>('.jack-attack-clock')!;

  let until = 0;
  let message = '';
  let bountyUntil = 0;
  let lastBounty = '';
  const hits = Array.from({ length: n }, () => ({ until: -Infinity, shields: 5 }));

  return {
    hit(p: number, t: number, shields: number) {
      hits[p] = { until: t + 1.5, shields };
    },
    cue(label: string, t: number, seconds = 1.5) {
      message = label;
      until = t + seconds;
    },
    update(
      t: number,
      crews: {
        wave: number;
        shields: number;
        rest: number;
        bossHp: number;
        score: number;
        invulnerable?: number;
        attackIn: number | null;
      }[],
      fresh: boolean[],
      raised: boolean[][],
      active: number,
      powers: JackPower[],
      rapid: JackRapid[],
      streaks: number[] = [],
      bountyBanner = '',
      guns: { kind: GunKind; remaining: number }[] = [],
      energies: { pct: number; refill: boolean }[] = [],
    ) {
      text(root.querySelector('.jack-time-value')!, String(Math.max(0, Math.ceil(70 - Math.max(0, t)))));
      text(
        root.querySelector('.jack-score-value')!,
        crews.map((c, i) => `${n > 1 && !team ? `P${i + 1} ` : ''}${padScore(c.score)}`).join(' · '),
      );
      text(wave, `STAGE ${stage} · WAVE ${String(Math.max(...crews.map((c) => c.wave)) + 1).padStart(2, '0')}`);

      // Floating top-center event toast ONLY when something actionable happens (no permanent box clutter!)
      const activePower = powers.some((p) => p.active > 0);
      const anyLost = !fresh.some(Boolean);
      let toastTitle = '';
      let toastSub = '';
      let toastTone = '';

      if (t < 0) {
        toastTitle = `${stageTitle} · READY`;
        toastSub = 'Lean to dodge · Raise hand to fire';
        toastTone = 'ready';
      } else if (anyLost) {
        toastTitle = 'STEP INTO VIEW';
        toastSub = 'Shoulders + hand needed';
        toastTone = 'warn';
      } else if (activePower) {
        toastTitle = 'HYPER OVERDRIVE';
        toastTone = 'gold';
      } else if (t < until && message) {
        toastTitle = message;
        toastTone = 'event';
      } else if (!active) {
        toastTitle = 'NEXT WAVE';
        toastTone = 'ready';
      }

      cue.hidden = !toastTitle;
      if (toastTitle) {
        cue.dataset.tone = toastTone;
        text(cueTitle, toastTitle);
        text(cueSub, toastSub);
        cueSub.hidden = !toastSub;
      }

      // Subtle compact attack timer chip inside top-right status (never duplicated in center!)
      const diveActive = crews.some((c) => c.shields > 0 && c.attackIn !== null && c.attackIn <= 0);
      attack.dataset.hot = String(diveActive);
      text(
        attack,
        t < 0
          ? 'WARP IN'
          : crews
              .map(
                (c, i) =>
                  `${crews.length > 1 ? 'P' + (i + 1) + ' ' : ''}${
                    c.shields <= 0
                      ? `REBOOT ${Math.max(0, c.rest).toFixed(0)}s`
                      : c.attackIn === null
                        ? 'NEXT'
                        : c.attackIn <= 0
                          ? 'INCOMING'
                          : `${c.attackIn.toFixed(0)}s`
                  }`,
              )
              .join(' · '),
      );

      if (bountyBanner && bountyBanner !== lastBounty) {
        lastBounty = bountyBanner;
        bountyUntil = t + 2.2;
      }

      const maxStreak = Math.max(0, ...streaks.slice(0, n));
      const versusDuel = n === 2 && !team && bountyDuel && t >= 0;
      const showHotSolo = !versusDuel && t >= 0 && maxStreak >= 3 && !toastTitle;
      duelBar.hidden = !(versusDuel || showHotSolo);
      if (versusDuel) {
        const s0 = crews[0]?.score ?? 0;
        const s1 = crews[1]?.score ?? 0;
        const diff = Math.abs(s0 - s1);
        const banner =
          t < bountyUntil && bountyBanner
            ? bountyBanner
            : s0 === s1
              ? '⚔️ NECK & NECK'
              : s0 > s1
                ? `1UP +${diff}`
                : `2UP +${diff}`;
        duelBar.dataset.hot = t < bountyUntil && bountyBanner ? 'true' : 'false';
        text(duelBar, banner);
      } else if (showHotSolo) {
        duelBar.dataset.hot = maxStreak >= 8 ? 'true' : 'false';
        text(duelBar, maxStreak >= 15 ? `🤩 ${maxStreak}×` : maxStreak >= 8 ? `🔥 ${maxStreak}×` : `😎 ${maxStreak}×`);
      }

      // Dedicated Solo 1P Lives bar (top-left, big hearts)
      if (livesBar) {
        const c0 = crews[0];
        const hit0 = hits[0];
        const isHit0 = t < hit0.until;
        const clamped0 = Math.max(0, Math.min(5, c0.shields));
        livesBar.dataset.hit = String(isHit0);
        livesBar.dataset.lowHp = String(c0.shields > 0 && c0.shields <= 2);
        livesBar.dataset.guard = String((c0.invulnerable ?? 0) > 0);
        livesBar.querySelectorAll<HTMLElement>('.jack-heart').forEach((heartEl, idx) => {
          heartEl.dataset.on = String(idx < clamped0);
        });
        const hitEl0 = livesBar.querySelector<HTMLElement>('.jack-hit')!;
        hitEl0.hidden = !isHit0;
        if (isHit0) text(hitEl0, hit0.shields ? '-1 ♥' : 'DOWN!');
      }

      root.querySelectorAll('.jack-seat').forEach((seat, p) => {
        const c = crews[team ? 0 : p];
        const hit = hits[p];
        const isHit = t < hit.until;

        // 2P heart strip lives inside each seat header
        if (n > 1) {
          const clamped = Math.max(0, Math.min(5, c.shields));
          seat.querySelectorAll<HTMLElement>('.jack-heart').forEach((heartEl, idx) => {
            heartEl.dataset.on = String(idx < clamped);
          });
          const hitEl = seat.querySelector<HTMLElement>('.jack-hit')!;
          hitEl.hidden = !isHit;
          if (isHit) text(hitEl, hit.shields ? '-1 ♥' : 'DOWN!');
        }

        seat.setAttribute('data-hit', String(isHit));
        seat.setAttribute('data-guard', String((c.invulnerable ?? 0) > 0));
        seat.setAttribute('data-low-hp', String(c.shields > 0 && c.shields <= 2));

        const boost = rapid[p];
        const gun = guns[p] ?? { kind: 'pulse' as GunKind, remaining: 0 };
        const activeGunKind: GunKind = gun.remaining > 0 ? gun.kind : 'pulse';
        const activeRemaining = Math.max(boost.remaining, gun.remaining);
        const rapidEl = seat.querySelector('.jack-rapid') as HTMLElement;
        rapidEl.dataset.active = String(activeRemaining > 0);
        text(
          rapidEl.querySelector('b')!,
          boost.remaining > 0 && gun.remaining <= 0 ? '⚡ NOVA RAPID' : GUN_META[activeGunKind].short,
        );
        const rapidSub = rapidEl.querySelector('span')!;
        const timerTxt =
          boost.remaining > 0
            ? `${boost.remaining.toFixed(1)}s`
            : gun.remaining > 0
              ? `${gun.remaining.toFixed(1)}s`
              : '';
        rapidSub.hidden = !timerTxt;
        if (timerTxt) text(rapidSub, timerTxt);

        const power = powers[p];
        const powerEl = seat.querySelector('.jack-power') as HTMLElement;
        const isReady = power.charge === 8 && power.active <= 0;
        powerEl.dataset.ready = String(isReady);
        powerEl.dataset.active = String(power.active > 0);
        (powerEl.querySelector('progress') as HTMLProgressElement).value = power.charge;
        text(
          powerEl.querySelector('.jack-charge')!,
          power.active > 0 ? 'LIVE' : isReady ? 'READY!' : `${power.charge}/8`,
        );
        const powerAction = powerEl.querySelector<HTMLElement>('.jack-power-action')!;
        const actionTxt =
          power.active > 0
            ? ''
            : isReady
              ? !power.armed
                ? 'Drop hands'
                : power.hold > 0
                  ? `Hold ${Math.ceil((0.8 - power.hold) * 10) / 10}s`
                  : 'HANDS HIGH!'
              : '';
        powerAction.hidden = !actionTxt;
        if (actionTxt) text(powerAction, actionTxt);

        const en = energies[p] ?? { pct: 100, refill: false };
        const enPct = Math.max(0, Math.min(100, Math.round(en.pct)));
        const energyEl = seat.querySelector<HTMLElement>('.jack-energy')!;
        energyEl.dataset.state = enPct < 22 ? 'low' : enPct < 45 ? 'mid' : 'high';
        energyEl.dataset.refill = String(en.refill);
        (energyEl.querySelector('progress') as HTMLProgressElement).value = enPct;
        text(energyEl.querySelector('.jack-energy-pct')!, enPct < 15 ? `${enPct}% LOW` : `${enPct}%`);

        const isLeading = versusDuel && crews[p].score > crews[1 - p].score;
        seat.setAttribute('data-leading', String(isLeading));

        const streakEl = seat.querySelector<HTMLElement>('.jack-streak')!;
        const st = streaks[p] ?? 0;
        streakEl.hidden = st < 3 || n === 1;
        if (!streakEl.hidden) text(streakEl, st >= 8 ? `🔥 ${st}×` : `${st}×`);

        const bar = seat.querySelector('.jack-seat-boss') as HTMLElement;
        bar.hidden = c.bossHp <= 0;
        (bar.querySelector('progress') as HTMLProgressElement).value = c.bossHp;

        // Only surface guidance chip when genuinely helpful (paused tracking / low power / pre-round)
        const handsEl = seat.querySelector<HTMLElement>('.jack-hands')!;
        const handsMsg = !fresh[p]
          ? 'Step into frame'
          : enPct < 10
            ? '⚡ CATCH CORES TO REFILL'
            : raised[p].some(Boolean) && t < 0
              ? 'Hold ready!'
              : '';
        handsEl.hidden = !handsMsg;
        if (handsMsg) text(handsEl, handsMsg);
      });
      hitVignette.dataset.active = String(hits.some((h) => t < h.until));
    },
    dispose() {
      root.remove();
      host.classList.remove('jack-active');
    },
  };
}
