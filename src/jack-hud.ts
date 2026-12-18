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

const GUN_META: Record<GunKind, { title: string; hint: string }> = {
  pulse: { title: '⚡ WEAPON: PULSE', hint: 'Catch drops or hit UFO to upgrade' },
  spread: { title: '🔱 3-WAY SPREAD', hint: 'Wide 3-beam fan per shot!' },
  laser: { title: '💠 RAIL LASER', hint: 'Pierces straight through 2 rows!' },
};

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

  root.innerHTML =
    `<div class="jack-crt" aria-hidden="true"></div>` +
    `<div class="jack-hit-vignette" aria-hidden="true"></div>` +
    `<header>` +
    `<div class="jack-identity"><span>${n > 1 ? '1UP / 2UP ARCADE' : '1UP · GALAXIA MODE'}</span><strong>JACK ATTACK</strong><b class="jack-score"><span class="jack-score-value">00000</span> <small>SCORE</small></b></div>` +
    `<div class="jack-status"><span>${stageTitle} ${diffTag}</span><strong class="jack-wave">WAVE 01</strong><b class="jack-time"><span class="jack-time-value">70</span><small> SEC</small></b></div>` +
    `</header>` +
    `<div class="jack-cue" role="status"><b>LAUNCHING MECH...</b><span>Lean to strafe · raise/sweep hand to fire · duck = barrel-roll.</span></div>` +
    `<div class="jack-attack-clock" role="timer" aria-live="off" aria-label="Fleet attack countdown"></div>` +
    `<div class="jack-duel-bar" hidden></div>` +
    `<footer>${Array.from(
      { length: n },
      (_, p) =>
        `<div class="jack-seat" data-seat="${p}">` +
        `<div class="jack-seat-head"><span>${n > 1 ? `${p + 1}UP · ` : ''}${team ? 'CO-OP ♥' : 'LIVES'} <b class="jack-shields">${'<i class="jack-heart" data-on="true">♥</i>'.repeat(5)}</b></span><em class="jack-streak" hidden></em></div>` +
        `<strong class="jack-hit" role="status" hidden></strong>` +
        `<strong class="jack-hands">↑ Raise or sweep hand to blast</strong>` +
        `<div class="jack-energy" data-state="high"><span>POWER <b class="jack-energy-pct">100%</b></span><progress max="100" value="100" aria-label="Reactor power"></progress></div>` +
        `<div class="jack-rapid"><b>⚡ WEAPON: PULSE</b><span>Catch drops or hit UFO to upgrade</span></div>` +
        `<div class="jack-power"><span>OVERDRIVE <b class="jack-charge">0 / 8</b></span><progress max="8" value="0" aria-label="Starfall charge"></progress><small class="jack-power-action">Blast aliens to charge</small></div>` +
        `<div class="jack-seat-boss" hidden><span>MOTHERSHIP</span><progress max="8" value="8" aria-label="Commander health"></progress></div>` +
        `</div>`,
    ).join('')}</footer>`;

  host.append(root);
  host.classList.add('jack-active');

  const wave = root.querySelector('.jack-wave')!;
  const cue = root.querySelector('.jack-cue')!;
  const duelBar = root.querySelector<HTMLElement>('.jack-duel-bar')!;
  const hitVignette = root.querySelector<HTMLElement>('.jack-hit-vignette')!;

  let until = 0;
  let message = '';
  let bountyUntil = 0;
  let lastBounty = '';
  const hits = Array.from({ length: n }, () => ({ until: -Infinity, shields: 5 }));

  return {
    hit(p: number, t: number, shields: number) {
      hits[p] = { until: t + 1.5, shields };
    },
    cue(label: string, t: number, seconds = 1.7) {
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

      const anyGun = guns.find((g) => g.remaining > 0 && g.kind !== 'pulse');
      const messageText = powers.some((p) => p.active > 0)
        ? '⚡ HYPER-JET TRANSFORM! ⚡'
        : rapid.some((p) => p.remaining > 0) || anyGun
          ? GUN_META[anyGun?.kind ?? 'spread'].title
          : t < 0
            ? `${stageTitle} · MECH READY`
            : !fresh.some(Boolean)
              ? 'STEP BACK INTO VIEW'
              : t < until
                ? message
                : !active
                  ? 'WARP TO NEXT WAVE'
                  : 'STRAFE. SWEEP. DODGE.';

      text(cue.querySelector('b')!, messageText);
      text(
        cue.querySelector('span')!,
        powers.some((p) => p.active > 0)
          ? 'Wings locked back! Auto-homing beams active!'
          : rapid.some((p) => p.remaining > 0) || anyGun
            ? GUN_META[anyGun?.kind ?? 'spread'].hint
            : t < 0
              ? 'Lean to glide left/right · sweep hand to fire · duck = barrel-roll!'
              : !fresh.some(Boolean)
                ? 'Tracking paused · shoulders + 1 hand needed'
                : !active
                  ? 'Next alien squadron warping in...'
                  : 'Glide into falling capsules for Spread or Rail Laser!',
      );

      const attack = root.querySelector('.jack-attack-clock')!;
      text(
        attack,
        t < 0
          ? 'ENGAGING WARP DRIVE...'
          : crews
              .map(
                (c, i) =>
                  `${crews.length > 1 ? 'P' + (i + 1) + ' · ' : ''}${
                    c.shields <= 0
                      ? 'REBOOTING'
                      : c.attackIn === null
                        ? 'NEXT WAVE'
                        : c.attackIn <= 0
                          ? '⚠️ DIVE!'
                          : 'DIVE IN'
                  }${
                    c.shields <= 0 || c.attackIn === null
                      ? ' ' + Math.max(0, c.rest).toFixed(1) + 's'
                      : c.attackIn > 0
                        ? ' ' + c.attackIn.toFixed(1) + 's'
                        : ''
                  }`,
              )
              .join('  /  '),
      );

      if (bountyBanner && bountyBanner !== lastBounty) {
        lastBounty = bountyBanner;
        bountyUntil = t + 2.2;
      }

      const maxStreak = Math.max(0, ...streaks.slice(0, n));
      const versusDuel = n === 2 && !team && bountyDuel && t >= 0;
      const showHotSolo = !versusDuel && t >= 0 && maxStreak >= 3;
      duelBar.hidden = !(versusDuel || showHotSolo);
      if (versusDuel) {
        const s0 = crews[0]?.score ?? 0;
        const s1 = crews[1]?.score ?? 0;
        const diff = Math.abs(s0 - s1);
        const banner =
          t < bountyUntil && bountyBanner
            ? bountyBanner
            : s0 === s1
              ? '⚔️ NECK & NECK · +15 BOSS / WAVE BOUNTY'
              : s0 > s1
                ? `👑 1UP LEADS +${diff}`
                : `👑 2UP LEADS +${diff}`;
        duelBar.dataset.hot = t < bountyUntil && bountyBanner ? 'true' : 'false';
        text(duelBar, banner);
      } else if (showHotSolo) {
        duelBar.dataset.hot = maxStreak >= 8 ? 'true' : 'false';
        text(
          duelBar,
          maxStreak >= 15
            ? `🤩 ${maxStreak}× GODLIKE!`
            : maxStreak >= 8
              ? `🔥 ${maxStreak}× OVERDRIVE!`
              : `😎 ${maxStreak}× LOCKED IN`,
        );
      }

      root.querySelectorAll('.jack-seat').forEach((seat, p) => {
        const boost = rapid[p];
        const gun = guns[p] ?? { kind: 'pulse' as GunKind, remaining: 0 };
        const activeGunKind: GunKind = gun.remaining > 0 ? gun.kind : 'pulse';
        const activeRemaining = Math.max(boost.remaining, gun.remaining);
        const rapidEl = seat.querySelector('.jack-rapid') as HTMLElement;
        rapidEl.dataset.active = String(activeRemaining > 0);
        text(
          rapidEl.querySelector('b')!,
          boost.remaining > 0 && gun.remaining <= 0 ? '⚡ NOVA RAPID' : GUN_META[activeGunKind].title,
        );
        text(
          rapidEl.querySelector('span')!,
          boost.remaining > 0
            ? `${boost.remaining.toFixed(1)}s · rapid fire`
            : gun.remaining > 0
              ? `${gun.remaining.toFixed(1)}s · equipped`
              : GUN_META.pulse.hint,
        );

        const power = powers[p];
        const powerEl = seat.querySelector('.jack-power') as HTMLElement;
        powerEl.dataset.ready = String(power.charge === 8);
        powerEl.dataset.active = String(power.active > 0);
        (powerEl.querySelector('progress') as HTMLProgressElement).value = power.charge;
        text(
          powerEl.querySelector('.jack-charge')!,
          power.active > 0 ? 'HYPER!' : power.charge === 8 ? 'READY!' : `${power.charge} / 8`,
        );
        text(
          powerEl.querySelector('.jack-power-action')!,
          power.active > 0
            ? 'Homing hyper lasers active!'
            : power.charge < 8
              ? `${8 - power.charge} hits to Overdrive`
              : !power.armed
                ? 'Lower hands briefly to arm'
                : power.hold > 0
                  ? `Hold high · ${Math.ceil((0.8 - power.hold) * 10) / 10}s`
                  : 'JUMP or BOTH HANDS HIGH!',
        );

        const c = crews[team ? 0 : p];
        const hit = hits[p];
        const hitEl = seat.querySelector<HTMLElement>('.jack-hit')!;
        const isHit = t < hit.until;
        hitEl.hidden = !isHit;
        seat.setAttribute('data-hit', String(isHit));
        text(hitEl, hit.shields ? `💔 -1 LIFE · ${hit.shields} ♥ LEFT` : '💥 SHIELDS DOWN!');
        seat.setAttribute('data-guard', String((c.invulnerable ?? 0) > 0));
        seat.setAttribute('data-low-hp', String(c.shields > 0 && c.shields <= 2));

        const en = energies[p] ?? { pct: 100, refill: false };
        const enPct = Math.max(0, Math.min(100, Math.round(en.pct)));
        const energyEl = seat.querySelector<HTMLElement>('.jack-energy')!;
        energyEl.dataset.state = enPct < 22 ? 'low' : enPct < 45 ? 'mid' : 'high';
        energyEl.dataset.refill = String(en.refill);
        (energyEl.querySelector('progress') as HTMLProgressElement).value = enPct;
        text(energyEl.querySelector('.jack-energy-pct')!, enPct < 15 ? `${enPct}% RECHARGING!` : `${enPct}%`);

        const isLeading = versusDuel && crews[p].score > crews[1 - p].score;
        seat.setAttribute('data-leading', String(isLeading));

        const streakEl = seat.querySelector<HTMLElement>('.jack-streak')!;
        const st = streaks[p] ?? 0;
        streakEl.hidden = st < 3;
        if (st >= 3) text(streakEl, st >= 8 ? `🤩 ${st}×` : `😎 ${st}×`);

        const bar = seat.querySelector('.jack-seat-boss') as HTMLElement;
        bar.hidden = c.bossHp <= 0;
        (bar.querySelector('progress') as HTMLProgressElement).value = c.bossHp;

        const maxLives = 5;
        const clamped = Math.max(0, Math.min(maxLives, c.shields));
        seat.querySelectorAll<HTMLElement>('.jack-heart').forEach((heartEl, idx) => {
          heartEl.dataset.on = String(idx < clamped);
        });
        text(
          seat.querySelector('.jack-hands')!,
          !fresh[p]
            ? 'Step into frame'
            : enPct < 8
              ? '⚡ LOW POWER · CATCH CORES TO REFILL!'
              : boost.remaining > 0
                ? 'Hold hands up = rapid burst!'
                : gun.remaining > 0
                  ? 'Raise or sweep to fire upgraded gun!'
                  : raised[p].every(Boolean)
                    ? 'Sweep sideways or dip to reload'
                    : raised[p].some(Boolean)
                      ? 'Sweep to blast · other arm ready'
                      : '↑ Raise or flick hand to fire!',
        );
      });
      hitVignette.dataset.active = String(hits.some((h) => t < h.until));
    },
    dispose() {
      root.remove();
      host.classList.remove('jack-active');
    },
  };
}
