import './jack-hud.css';
import type { JackRapid } from './jack-rapid.ts';
import type { JackPower } from './jack-power.ts';
import { JACK_TUNING, type JackDifficulty } from './jack-settings.ts';

const text = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value;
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

  const diffTag =
    difficulty === 'sport' ? '' : `<em class="jack-diff-pill">${JACK_TUNING[difficulty].label.toUpperCase()}</em>`;

  root.innerHTML =
    `<header>` +
    `<div class="jack-identity"><span>MOON ORBITAL CLUB</span><strong>JACK ATTACK</strong><b class="jack-score"><span class="jack-score-value">0</span> <small>POINTS</small></b></div>` +
    `<div class="jack-status"><span>STAGE ${stage} / 5 ${diffTag}</span><strong class="jack-wave">WAVE 01</strong><b class="jack-time"><span class="jack-time-value">70</span><small> SEC</small></b></div>` +
    `</header>` +
    `<div class="jack-cue" role="status"><b>LOWER. AIM. FIRE.</b><span>Move your hand. Follow the aim marker.</span></div>` +
    `<div class="jack-attack-clock" role="timer" aria-live="off" aria-label="Fleet attack countdown"></div>` +
    `<div class="jack-duel-bar" hidden></div>` +
    `<footer>${Array.from(
      { length: n },
      (_, p) =>
        `<div class="jack-seat">` +
        `<div class="jack-seat-head"><span>${n > 1 ? `P${p + 1} · ` : ''}${team ? 'SHARED SHIELDS' : 'SHIELDS'} <b class="jack-shields">◆ ◆ ◆</b></span><em class="jack-streak" hidden></em></div>` +
        `<strong class="jack-hit" role="status" hidden></strong>` +
        `<strong class="jack-hands">↓ Lower hands to load</strong>` +
        `<div class="jack-rapid"><b>⚡ PURPLE SHIP</b><span>5s rapid-fire pickup</span></div>` +
        `<div class="jack-power"><span>STARFALL <b class="jack-charge">0 / 8</b></span><progress max="8" value="0" aria-label="Starfall charge"></progress><small class="jack-power-action">Earn hits to charge</small></div>` +
        `<div class="jack-seat-boss" hidden><span>COMMANDER</span><progress max="8" value="8" aria-label="Commander health"></progress></div>` +
        `</div>`,
    ).join('')}</footer>`;

  host.append(root);
  host.classList.add('jack-active');

  const wave = root.querySelector('.jack-wave')!;
  const cue = root.querySelector('.jack-cue')!;
  const duelBar = root.querySelector<HTMLElement>('.jack-duel-bar')!;

  let until = 0;
  let message = '';
  let bountyUntil = 0;
  let lastBounty = '';
  const hits = Array.from({ length: n }, () => ({ until: -Infinity, shields: 3 }));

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
    ) {
      text(root.querySelector('.jack-time-value')!, String(Math.max(0, Math.ceil(70 - Math.max(0, t)))));
      text(
        root.querySelector('.jack-score-value')!,
        crews.map((c, i) => `${n > 1 && !team ? 'P' + (i + 1) + ' · ' : ''}${c.score}`).join(' / '),
      );
      text(wave, `WAVE ${String(Math.max(...crews.map((c) => c.wave)) + 1).padStart(2, '0')}`);

      const messageText = powers.some((p) => p.active > 0)
        ? 'STARFALL · LET IT FLY'
        : rapid.some((p) => p.remaining > 0)
          ? 'RAPID FIRE · KEEP HANDS UP'
          : t < 0
            ? 'LOWER. AIM. FIRE.'
            : !fresh.some(Boolean)
              ? 'STEP BACK INTO VIEW'
              : t < until
                ? message
                : !active
                  ? 'HANDS READY'
                  : 'RAISE. SHOOT. LOWER. REPEAT.';

      text(cue.querySelector('b')!, messageText);
      text(
        cue.querySelector('span')!,
        powers.some((p) => p.active > 0)
          ? 'Your gauntlets handle the barrage.'
          : rapid.some((p) => p.remaining > 0)
            ? 'Temporary pickup · lower your hands to stop shooting'
            : t < 0
              ? 'Raise to shoot instantly. Lower for another shot.'
              : !fresh.some(Boolean)
                ? 'Tracking paused · no shots will fire'
                : !active
                  ? 'Breathe. Next wave on its way.'
                  : 'One shot per raise · purple ship gives 5s rapid fire',
      );

      const attack = root.querySelector('.jack-attack-clock')!;
      text(
        attack,
        t < 0
          ? 'FLEET ARRIVING'
          : crews
              .map(
                (c, i) =>
                  `${crews.length > 1 ? 'P' + (i + 1) + ' · ' : ''}${c.shields <= 0 ? 'REGROUP' : c.attackIn === null ? 'NEXT WAVE' : c.attackIn <= 0 ? 'ATTACKING' : 'ATTACK IN'}${c.shields <= 0 || c.attackIn === null ? ' ' + Math.max(0, c.rest).toFixed(1) + 's' : c.attackIn > 0 ? ' ' + c.attackIn.toFixed(1) + 's' : ''}`,
              )
              .join('   /   '),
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
              ? '⚔️ NECK & NECK · +15 WAVE BOUNTY'
              : s0 > s1
                ? `👑 P1 LEADS +${diff}`
                : `👑 P2 LEADS +${diff}`;
        duelBar.dataset.hot = t < bountyUntil && bountyBanner ? 'true' : 'false';
        text(duelBar, banner);
      } else if (showHotSolo) {
        duelBar.dataset.hot = maxStreak >= 10 ? 'true' : 'false';
        text(
          duelBar,
          maxStreak >= 15
            ? `⚡ ${maxStreak}× UNSTOPPABLE!`
            : maxStreak >= 8
              ? `🔥 ${maxStreak}× OVERDRIVE!`
              : `🔥 ${maxStreak}× LOCKED IN`,
        );
      }

      root.querySelectorAll('.jack-seat').forEach((seat, p) => {
        const boost = rapid[p];
        const rapidEl = seat.querySelector('.jack-rapid') as HTMLElement;
        rapidEl.dataset.active = String(boost.remaining > 0);
        text(rapidEl.querySelector('b')!, boost.remaining > 0 ? '⚡ RAPID FIRE' : '⚡ PURPLE SHIP');
        text(
          rapidEl.querySelector('span')!,
          boost.remaining > 0 ? boost.remaining.toFixed(1) + 's · hold hands up' : '5s rapid-fire pickup',
        );

        const power = powers[p];
        const powerEl = seat.querySelector('.jack-power') as HTMLElement;
        powerEl.dataset.ready = String(power.charge === 8);
        powerEl.dataset.active = String(power.active > 0);
        (powerEl.querySelector('progress') as HTMLProgressElement).value = power.charge;
        text(
          powerEl.querySelector('.jack-charge')!,
          power.active > 0 ? 'ACTIVE' : power.charge === 8 ? 'READY' : `${power.charge} / 8`,
        );
        text(
          powerEl.querySelector('.jack-power-action')!,
          power.active > 0
            ? 'Barrage in flight'
            : power.charge < 8
              ? 'Earn hits to charge'
              : !power.armed
                ? 'Lower hands to arm'
                : power.hold > 0
                  ? `Hold high · ${Math.ceil((0.8 - power.hold) * 10) / 10}s`
                  : 'Jump or hold both hands high',
        );

        const c = crews[team ? 0 : p];
        const hit = hits[p];
        const hitEl = seat.querySelector<HTMLElement>('.jack-hit')!;
        hitEl.hidden = t >= hit.until;
        seat.setAttribute('data-hit', String(t < hit.until));
        text(hitEl, hit.shields ? `SHIELD HIT · ${hit.shields} / 3 LEFT` : 'SHIELDS DOWN · REGROUP');
        seat.setAttribute('data-guard', String((c.invulnerable ?? 0) > 0));

        const isLeading = versusDuel && crews[p].score > crews[1 - p].score;
        seat.setAttribute('data-leading', String(isLeading));

        const streakEl = seat.querySelector<HTMLElement>('.jack-streak')!;
        const st = streaks[p] ?? 0;
        streakEl.hidden = st < 3;
        if (st >= 3) text(streakEl, `🔥 ${st}×`);

        const bar = seat.querySelector('.jack-seat-boss') as HTMLElement;
        bar.hidden = c.bossHp <= 0;
        (bar.querySelector('progress') as HTMLProgressElement).value = c.bossHp;

        text(
          seat.querySelector('.jack-shields')!,
          `${c.shields} / 3  ` + '◆ '.repeat(c.shields) + '◇ '.repeat(3 - c.shields),
        );
        text(
          seat.querySelector('.jack-hands')!,
          !fresh[p]
            ? 'Step into view'
            : boost.remaining > 0
              ? 'Hands up = rapid fire'
              : raised[p].every(Boolean)
                ? '↓ Lower hands for next shots'
                : raised[p].some(Boolean)
                  ? '↓ Lower to reload · ↑ other hand ready'
                  : 'Raise a hand to shoot instantly',
        );
      });
    },
    dispose() {
      root.remove();
      host.classList.remove('jack-active');
    },
  };
}
