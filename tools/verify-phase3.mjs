// Phase 3 HUD Readability & Cross-Game UI Consistency verifier:
// - 3 live backgrounds: Dark Space (Jack Attack), Bright Hall (Table Tennis), Busy Motion/Particles (Jack Attack Overdrive)
// - 4 responsive viewports: 1440x900, 1024x768, 640x360, 375x812
// - Checks: scrollWidth <= innerWidth, unobstructed center playfield >= 75%,
//           zero backdrop-filter blur, root pointer-events: none, WCAG text contrast >= 4.5:1
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const playwrightModule = process.env.AR_PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwrightModule).catch(() => require(playwrightModule));

const PORT = Number(process.env.AR_PHASE3_PORT || 4216);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('output/benchmarks/phase3');
fs.mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: 'desktop-1440x900', width: 1440, height: 900 },
  { name: 'tablet-1024x768', width: 1024, height: 768 },
  { name: 'mobile-land-640x360', width: 640, height: 360 },
  { name: 'mobile-port-375x812', width: 375, height: 812 },
];

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

const waitForServer = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) return;
    } catch { /* retrying */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not start on ${BASE_URL}`);
};

const installStubs = async (page) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('romp.v1')) {
      localStorage.setItem(
        'romp.v1',
        JSON.stringify({
          profiles: ['Player 1', 'Player 2'],
          sessions: [1, 2, 3, 4].map((stage) => ({
            t: Date.now(), who: 'Player 1', game: 'jacks', variant: '', stage, score: 300, points: 0, stars: 3, xp: 0,
          })),
        }),
      );
    }
    Object.defineProperty(globalThis, 'MediaStreamTrackProcessor', { value: undefined, configurable: true });
    Element.prototype.requestFullscreen = () => Promise.resolve();
    const Native = window.Worker;
    window.__testWorkers = [];
    window.Worker = class extends Native {
      constructor(...args) { super(...args); window.__testWorkers.push(this); }
    };
  });
};

const installPoseLoop = async (page) => {
  await page.evaluate(() => {
    window.__testWorkers.forEach((w) => w.terminate());
    const v = document.querySelector('video');
    if (v) v.requestVideoFrameCallback = () => 0;
    const pose = window.__romp;
    window.__poseSeq = 1;
    window.__pushPose = () => {
      const now = performance.now();
      const b = Array.from({ length: 33 }, () => [0.5, 0.5, 1]);
      for (const [j, x, y] of [
        [0, 0.5, 0.15], [11, 0.42, 0.3], [12, 0.58, 0.3],
        [13, 0.35, 0.4], [14, 0.65, 0.4], [15, 0.32, 0.48],
        [16, 0.68, 0.48], [23, 0.44, 0.55], [24, 0.56, 0.55],
      ]) b[j] = [x, y, 1];
      const pl = pose.players[0];
      pl.present = true;
      pl.body = b;
      pl.frame = { x: 0.5 * (16 / 9), y: 0.3, sw: 0.28, aspect: 16 / 9 };
      pl.rig = b.map((q) => [(q[0] - 0.5) * 4, (0.3 - q[1]) * 4, 1, 0, 0]);
      for (let h = 0; h < 2; h++) {
        Object.assign(pl.hands[h], { x: h ? 0.35 : -0.35, y: 0, vx: 0, vy: 0, seen: true, t: now });
      }
      pose.trackingSeen[0] = now;
      if (pose.poseSamples?.[0]) pose.poseSamples[0] = { sequence: ++window.__poseSeq, capturedAt: now, receivedAt: now };
    };
    window.__pushPose();
    window.__benchTimer = setInterval(window.__pushPose, 33);
  });
};

const auditHud = (page, hudSelector, cardSelectors, textSelectors) =>
  page.evaluate(
    ({ hudSel, cardSels, textSels }) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const overflow = document.documentElement.scrollWidth > vw;
      const hud = document.querySelector(hudSel);
      const rootPointer = hud ? getComputedStyle(hud).pointerEvents : 'missing';

      // Check backdrop-filter across all HUD descendants
      const blurEls = [];
      if (hud) {
        for (const el of [hud, ...hud.querySelectorAll('*')]) {
          const bf = getComputedStyle(el).backdropFilter;
          if (bf && bf !== 'none') blurEls.push({ cls: el.className, bf });
        }
      }

      // Compute union area of visible HUD panels inside full viewport (and center 60%x60% box)
      const rects = [];
      for (const sel of cardSels) {
        for (const el of document.querySelectorAll(sel)) {
          const st = getComputedStyle(el);
          if (el.hidden || st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) rects.push({ sel, x: Math.max(0, r.left), y: Math.max(0, r.top), r: Math.min(vw, r.right), b: Math.min(vh, r.bottom), w: r.width, h: r.height });
        }
      }
      const hudArea = rects.reduce((sum, rc) => sum + Math.max(0, rc.r - rc.x) * Math.max(0, rc.b - rc.y), 0);
      const unobstructedPct = +(Math.max(0, 1 - hudArea / (vw * vh)) * 100).toFixed(1);

      // Center playfield box: x=[15%, 85%], y=[20%, 80%]
      const cx0 = vw * 0.15, cx1 = vw * 0.85, cy0 = vh * 0.2, cy1 = vh * 0.8;
      const centerArea = (cx1 - cx0) * (cy1 - cy0);
      const centerBlocked = rects.reduce((sum, rc) => {
        const ix = Math.max(0, Math.min(cx1, rc.r) - Math.max(cx0, rc.x));
        const iy = Math.max(0, Math.min(cy1, rc.b) - Math.max(cy0, rc.y));
        return sum + ix * iy;
      }, 0);
      const centerClearPct = +(Math.max(0, 1 - centerBlocked / centerArea) * 100).toFixed(1);

      // Check WCAG contrast for key visible text elements
      const parseRgba = (str) => {
        const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
      };
      const blend = (top, bot) => {
        const a = top.a + bot.a * (1 - top.a);
        if (a <= 0) return { r: 6, g: 8, b: 20, a: 1 };
        return { r: (top.r * top.a + bot.r * bot.a * (1 - top.a)) / a, g: (top.g * top.a + bot.g * bot.a * (1 - top.a)) / a, b: (top.b * top.a + bot.b * bot.a * (1 - top.a)) / a, a };
      };
      const lum = (c) => {
        const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
      };
      const effectiveBg = (el) => {
        const layers = [];
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const st = getComputedStyle(cur);
          const bg = parseRgba(st.backgroundColor);
          if (bg && bg.a > 0) layers.push(bg);
          else if (st.backgroundImage && st.backgroundImage.includes('rgb')) {
            const first = parseRgba(st.backgroundImage);
            if (first) layers.push(first);
          }
          if (bg && bg.a >= 0.98) break;
          cur = cur.parentElement;
        }
        let acc = { r: 3, g: 4, b: 14, a: 1 };
        for (let i = layers.length - 1; i >= 0; i--) acc = blend(layers[i], acc);
        return acc;
      };
      const contrasts = [];
      for (const sel of textSels) {
        const el = document.querySelector(sel);
        if (!el || el.hidden || getComputedStyle(el).display === 'none') continue;
        const fg = parseRgba(getComputedStyle(el).color);
        if (!fg) continue;
        const bg = effectiveBg(el);
        const l1 = Math.max(lum(fg), lum(bg));
        const l2 = Math.min(lum(fg), lum(bg));
        contrasts.push({ sel, text: (el.textContent || '').trim().slice(0, 24), ratio: +((l1 + 0.05) / (l2 + 0.05)).toFixed(2) });
      }
      return { vw, vh, scrollWidth: document.documentElement.scrollWidth, overflow, rootPointer, blurEls, unobstructedPct, centerClearPct, contrasts };
    },
    { hudSel: hudSelector, cardSels: cardSelectors, textSels: textSelectors },
  );

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});

const report = { jackAttack: {}, jackBusy: {}, tableTennis: {} };
try {
  await waitForServer();

  // 1. Jack Attack across all 4 viewports (dark space + busy Overdrive particles)
  const jaPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  await installStubs(jaPage);
  await jaPage.goto(`${BASE_URL}/`);
  await jaPage.waitForLoadState('networkidle');
  await jaPage.getByRole('button', { name: 'Start', exact: true }).click();
  await jaPage.getByRole('button', { name: /Tracking/ }).waitFor({ timeout: 60000 });
  await installPoseLoop(jaPage);
  await jaPage.getByRole('button', { name: /Jack Attack/ }).first().click();
  await jaPage.locator('.node').nth(1).click();
  await jaPage.getByRole('button', { name: 'Play', exact: true }).click();
  await jaPage.getByRole('button', { name: 'Start game', exact: true }).click();
  await jaPage.waitForFunction(() => window.__jacks?.snapshot().time > 0, { timeout: 25000 });

  const jaCards = ['.jack-identity', '.jack-lives-bar', '.jack-status', '.jack-energy', '.jack-rapid', '.jack-power', '.jack-cue'];
  const jaTexts = ['.jack-identity strong', '.jack-score-value', '.jack-lives-label', '.jack-wave', '.jack-time-value', '.jack-energy-pct', '.jack-rapid b', '.jack-power>span'];
  for (const vp of VIEWPORTS) {
    await jaPage.setViewportSize({ width: vp.width, height: vp.height });
    await jaPage.waitForTimeout(220);
    report.jackAttack[vp.name] = await auditHud(jaPage, '.jack-hud', jaCards, jaTexts);
    await jaPage.screenshot({ path: path.join(OUT_DIR, `jacks-${vp.name}.png`) });
  }

  // Busy motion/particles state at desktop 1440x900
  await jaPage.setViewportSize({ width: 1440, height: 900 });
  await jaPage.evaluate(() => {
    const j = window.__jacks;
    j.me[0].power.active = 5;
    j.me[0].rapid.remaining = 5;
    j.me[0].energy = 20;
    const pk = j.pickups.find((q) => !q.on);
    if (pk) {
      const st = j.bodies[0].shieldTarget();
      Object.assign(pk, { on: true, x: st.x, y: -2.8, vy: 0, zone: 0, kind: 'nova' });
    }
    j.advance(250);
  });
  await jaPage.waitForTimeout(150);
  report.jackBusy['desktop-1440x900'] = await auditHud(jaPage, '.jack-hud', jaCards, jaTexts);
  await jaPage.screenshot({ path: path.join(OUT_DIR, 'jacks-busy-1440x900.png') });
  await jaPage.close();

  // 2. Table Tennis across all 4 viewports (bright daylight hall)
  const ttPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  await installStubs(ttPage);
  await ttPage.goto(`${BASE_URL}/`);
  await ttPage.waitForLoadState('networkidle');
  await ttPage.getByRole('button', { name: 'Start', exact: true }).click();
  await ttPage.getByRole('button', { name: /Tracking/ }).waitFor({ timeout: 60000 });
  await installPoseLoop(ttPage);
  await ttPage.locator('button.moon-poster[data-game="tabletennis"]').click();
  await ttPage.waitForSelector('.moon-brief[data-game="tabletennis"]');
  await ttPage.getByRole('button', { name: 'Game settings' }).click();
  await ttPage.waitForSelector('.tt-hub-options');
  await ttPage.getByLabel(/Practice warm-up first/).uncheck();
  await ttPage.locator('.tt-hub-options button[data-hand="right"]').click();
  await ttPage.getByRole('button', { name: 'Close game settings' }).click();
  await ttPage.getByRole('button', { name: 'Play', exact: true }).click();
  await ttPage.waitForSelector('.player-setup');
  await ttPage.getByRole('button', { name: 'Start game', exact: true }).click();
  await ttPage.waitForSelector('.tt-hud', { timeout: 25000 });
  await ttPage.waitForFunction(() => window.__tabletennis?.snapshot().time > 0);

  const ttCards = ['.tt-brand', '.tt-score', '.tt-cue', '.tt-tools'];
  const ttTexts = ['.tt-brand b', '.tt-score small', '.tt-rally', '.tt-cue small', '.tt-cue strong', '.tt-cue > span', '.tt-clock'];
  for (const vp of VIEWPORTS) {
    await ttPage.setViewportSize({ width: vp.width, height: vp.height });
    await ttPage.waitForTimeout(220);
    report.tableTennis[vp.name] = await auditHud(ttPage, '.tt-hud', ttCards, ttTexts);
    await ttPage.screenshot({ path: path.join(OUT_DIR, `tabletennis-${vp.name}.png`) });
  }
  await ttPage.close();

  fs.writeFileSync(path.join(OUT_DIR, 'phase3.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));

  // Enforce Phase 3 exit gates across every backdrop & viewport.
  for (const [group, vps] of Object.entries(report)) {
    for (const [vpName, data] of Object.entries(vps)) {
      assert.equal(data.overflow, false, `${group} ${vpName}: horizontal overflow ${data.scrollWidth} > ${data.vw}`);
      assert.equal(data.rootPointer, 'none', `${group} ${vpName}: root pointer-events must be none`);
      assert.deepEqual(data.blurEls, [], `${group} ${vpName}: found backdrop-filter blur`);
      assert.ok(data.centerClearPct >= 75, `${group} ${vpName}: centerClearPct ${data.centerClearPct}% < 75%`);
      for (const c of data.contrasts) {
        assert.ok(c.ratio >= 4.5, `${group} ${vpName} ${c.sel}: contrast ${c.ratio}:1 < 4.5:1`);
      }
    }
  }
  console.log('PASS Phase 3 HUD readability & responsive gates across all backdrops and viewports.');
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
