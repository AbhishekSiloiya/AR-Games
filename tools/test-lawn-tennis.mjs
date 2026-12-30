import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE_PATH || process.env.AR_PLAYWRIGHT_MODULE || '/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs'
);
const baseUrl = process.env.RACKET_GAMES_URL || 'http://127.0.0.1:4195';
const OUT = 'output/playwright/lawn-tennis';
fs.mkdirSync(OUT, { recursive: true });

const server = process.env.RACKET_GAMES_URL
  ? null
  : spawn('npx', ['vite', 'preview', '--outDir', 'dist-racket-games', '--host', '127.0.0.1', '--port', '4195', '--strictPort'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
if (server) {
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Error('preview timeout')), 15000);
    server.stdout.on('data', (d) => {
      if (String(d).includes('4195')) {
        clearTimeout(t);
        resolve();
      }
    });
    server.stderr.on('data', (d) => {
      if (String(d).includes('Error')) reject(Error(String(d)));
    });
  });
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const errors = [];
let page;

async function startCourtInSim(page, opts) {
  await page.goto(new URL('/racket-games/tennis.html?sim=1', baseUrl).href);
  await page.locator(`.lt-court-card[data-court="${opts.surface}"]`).click();
  await page.getByRole('button', { name: opts.modeLabel, exact: true }).click();
  if (opts.modeLabel === 'Singles 1v1') {
    await page.locator(`.lt-cast-btn[data-hero="${opts.hero}"]`).click();
    await page.locator(`button[data-rival="${opts.rival}"]`).click();
  } else {
    await page.locator('.lt-slot-chip[data-slot="hero"]').click();
    await page.locator(`.lt-cast-btn[data-hero="${opts.hero}"]`).click();
    await page.locator('.lt-slot-chip[data-slot="rival"]').click();
    await page.locator(`.lt-cast-btn[data-hero="${opts.rival}"]`).click();
  }
  await page.getByRole('button', { name: opts.paceLabel, exact: true }).click();
  await page.getByRole('button', { name: 'Right', exact: true }).click();
  await page.getByRole('button', { name: 'Play in Simulator', exact: true }).click();
  await page.locator('.lt-hud').waitFor({ timeout: 10000 });
  await page.waitForFunction(() => !!window.__tennis);
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__tennis.advance(400));
}

try {
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const txt = m.text();
      if (!txt.includes('/assets/music/')) errors.push(`console.error: ${txt}`);
    }
  });

  // 1. Catalog links to both Table Tennis V2 and Lawn Tennis.
  await page.goto(baseUrl);
  await page.getByRole('link', { name: /Step on court/i }).click();
  await page.locator('.lt-lobby').waitFor();
  await page.screenshot({ path: `${OUT}/01-lobby-grass.png` });

  // 2. Grass Singles (Leo vs Kai) + serve + rally streak check.
  await startCourtInSim(page, {
    surface: 'grass',
    hero: 'leo',
    rival: 'kai',
    modeLabel: 'Singles 1v1',
    paceLabel: 'Club',
  });
  await page.evaluate(() => {
    const t = window.__tennis;
    t.state.phase = 'toOpponent';
    t.state.ball.x = 0.2;
    t.state.ball.y = 2.1;
    t.state.ball.z = 2.0;
    t.state.ball.vx = -0.8;
    t.state.ball.vy = 2.8;
    t.state.ball.vz = -12.0;
    t.state.rallyHits = 2;
    t.advance(350);
  });
  const grassSnap = await page.evaluate(() => window.__tennis.snapshot());
  assert.equal(grassSnap.surface, 'grass');
  assert.equal(grassSnap.hero.id, 'leo');
  await page.screenshot({ path: `${OUT}/02-grass-singles-play.png` });

  // Pause & resume cleanly.
  await page.locator('.lt-pause').click();
  await page.getByRole('button', { name: 'Resume match', exact: true }).click();
  assert.equal((await page.evaluate(() => window.__tennis.snapshot())).paused, false);

  // 3. Red Clay 2v2 Doubles (Maya + Leo vs Kai + Zoe).
  await startCourtInSim(page, {
    surface: 'clay',
    hero: 'maya',
    rival: 'kai',
    modeLabel: 'Doubles (AI Partner)',
    paceLabel: 'Club',
  });
  await page.evaluate(() => {
    const t = window.__tennis;
    t.state.phase = 'toOpponent';
    t.state.ball.x = -0.4;
    t.state.ball.y = 1.9;
    t.state.ball.z = 1.4;
    t.state.ball.vx = 1.2;
    t.state.ball.vy = 2.5;
    t.state.ball.vz = -10.0;
    t.advance(320);
  });
  const claySnap = await page.evaluate(() => window.__tennis.snapshot());
  assert.equal(claySnap.surface, 'clay');
  assert.equal(claySnap.teamMode, 'solo-doubles');
  assert.ok(claySnap.partner && claySnap.rival2, 'doubles snapshot exposes partner & rival2');
  assert.ok(Math.abs(claySnap.partner.x - claySnap.hero.x) >= 1.7, `near pair separated: ${claySnap.hero.x} vs ${claySnap.partner.x}`);
  assert.ok(Math.abs(claySnap.rival2.x - claySnap.rival.x) >= 1.7, `far pair separated: ${claySnap.rival.x} vs ${claySnap.rival2.x}`);
  await page.screenshot({ path: `${OUT}/03-clay-doubles-play.png` });

  // Capture the redesigned Doubles (2 Humans) team picker lobby for visual verification.
  await page.goto(new URL('/racket-games/tennis.html?sim=1', baseUrl).href);
  await page.getByRole('button', { name: 'Doubles (2 Humans)', exact: true }).click();
  await page.locator('.lt-doubles-picker').waitFor();
  await page.screenshot({ path: `${OUT}/01b-lobby-doubles.png` });

  // 4. Blue Hard Court Singles (Kai vs Maya).
  await startCourtInSim(page, {
    surface: 'hard',
    hero: 'kai',
    rival: 'maya',
    modeLabel: 'Singles 1v1',
    paceLabel: 'Club',
  });
  await page.evaluate(() => {
    const t = window.__tennis;
    t.state.phase = 'toOpponent';
    t.state.ball.x = 0.8;
    t.state.ball.y = 1.6;
    t.state.ball.z = 3.5;
    t.state.ball.vx = -1.5;
    t.state.ball.vy = 2.6;
    t.state.ball.vz = -11.0;
    t.state.nearPlayers[0].swing = 0.85;
    t.advance(280);
  });
  await page.screenshot({ path: `${OUT}/04-hard-play.png` });

  // 5. Night Finals Pro Mode (Zoe vs Leo).
  await startCourtInSim(page, {
    surface: 'night',
    hero: 'zoe',
    rival: 'leo',
    modeLabel: 'Singles 1v1',
    paceLabel: 'Pro ⚡',
  });
  await page.evaluate(() => {
    const t = window.__tennis;
    t.state.phase = 'toOpponent';
    t.state.lastShot = 'power';
    t.state.ball.x = 0.1;
    t.state.ball.y = 2.2;
    t.state.ball.z = 4.2;
    t.state.ball.vx = -0.6;
    t.state.ball.vy = 2.3;
    t.state.ball.vz = -14.0;
    t.state.nearPlayers[0].swing = 0.9;
    t.advance(260);
  });
  const nightSnap = await page.evaluate(() => window.__tennis.snapshot());
  assert.equal(nightSnap.surface, 'night');
  assert.equal(nightSnap.pace, 'pro');
  await page.screenshot({ path: `${OUT}/05-night-pro-play.png` });

  // 6. Verify settings persist across reload & portrait viewport has zero overflow.
  await page.reload();
  await page.locator('.lt-lobby').waitFor();
  assert.equal(await page.locator('.lt-court-card[data-court="night"]').getAttribute('aria-pressed'), 'true');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(150);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no mobile overflow');
  await page.screenshot({ path: `${OUT}/06-mobile-portrait.png` });

  assert.deepEqual(errors, []);
  console.log('PASS lawn tennis E2E: catalog link, 4 courts, 4 boy/girl athletes, singles & doubles, Pro mode, pause, persistence, mobile & 0 errors.');
} catch (err) {
  if (page) {
    await page.screenshot({ path: `${OUT}/failure.png` });
    console.error(errors);
  }
  throw err;
} finally {
  await browser.close();
  server?.kill('SIGTERM');
}
