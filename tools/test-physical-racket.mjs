import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { installStubs, installPoseFixture } from './racket-camera-fixture.mjs';

const { chromium } = await import(
  process.env.AR_PLAYWRIGHT_MODULE || '/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs'
);
const publicUrl = process.env.RACKET_GAMES_URL;
const baseUrl = publicUrl || 'http://127.0.0.1:4193';
const OUT = publicUrl ? 'output/playwright/physical-racket-public' : 'output/playwright/physical-racket';
fs.mkdirSync(OUT, { recursive: true });
const server = publicUrl
  ? null
  : spawn('npx', ['vite', 'preview', '--outDir', 'dist-racket-games', '--host', '127.0.0.1', '--port', '4193', '--strictPort'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
if (server)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('preview timeout')), 15000);
    server.stdout.on('data', (data) => {
      if (String(data).includes('4193')) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.stderr.on('data', (data) => {
      if (String(data).includes('Error')) reject(Error(String(data)));
    });
  });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const errors = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await installStubs(page);
  await page.goto(new URL('/racket-games/table-tennis.html', baseUrl).href);
  await page.getByRole('button', { name: 'Physical racket · experimental' }).click();
  await page.locator('button[data-hand="right"]').click();
  await page.getByLabel(/Practice warm-up first/).uncheck();
  await page.getByRole('button', { name: /Ready with right hand/ }).click();
  await page.locator('.tt-setup').waitFor();
  await installPoseFixture(page);

  // Negative case: no colored face cannot calibrate or enter play.
  await page.evaluate(() => {
    window.__ttFixture.racket.visible = false;
  });
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Calibrate front face', exact: true }).click();
  await page.locator('.racket-calibration').getByText(/Cover the center/).waitFor();
  await page.waitForFunction(() => !document.querySelector('.racket-calibration button').disabled);
  assert.equal(await page.getByRole('button', { name: 'Start Table Tennis', exact: true }).isDisabled(), true);

  // Laptop framing from the report: large, slightly off-center blade and wrist below the handle.
  await page.evaluate(() => {
    const { racket, right, left } = window.__ttFixture;
    Object.assign(racket, { visible: true, x: 0.475, y: 0.455, rx: 100, ry: 108, color: '#f64e36' });
    Object.assign(right, { x: 0.48, y: -1.35, seen: false });
    left.seen = false;
  });
  await page.getByRole('button', { name: 'Calibrate front face', exact: true }).click();
  await page.locator('.racket-calibration').getByText(/Keep your selected wrist/).waitFor();
  // Bring the gripping hand into view within the same attempt. The off hand is out of frame.
  await page.evaluate(() => {
    window.__ttFixture.right.seen = true;
  });
  await page.locator('.racket-calibration').getByText(/Front: ✓ locked/).waitFor({ timeout: 10000 });

  // Optional step: calibrate a black rubber back face.
  await page.evaluate(() => {
    Object.assign(window.__ttFixture.racket, { visible: true, x: 0.5, y: 0.45, rx: 64, ry: 74, color: '#1a1b1e' });
    Object.assign(window.__ttFixture.right, { x: 0.45, y: -0.45, seen: true });
  });
  await page.getByRole('button', { name: 'Calibrate back face (optional)', exact: true }).click();
  await page.locator('.racket-calibration').getByText(/Back: ✓ locked/).waitFor({ timeout: 10000 });
  await page.screenshot({ path: `${OUT}/01-calibration.png` });

  // Switch back to front red face and start play.
  await page.evaluate(() => {
    Object.assign(window.__ttFixture.racket, { visible: true, x: 0.475, y: 0.455, rx: 100, ry: 108, color: '#f64e36' });
    Object.assign(window.__ttFixture.right, { x: 0.48, y: -1.35, seen: true });
  });
  await page.getByRole('button', { name: 'Start Table Tennis', exact: true }).click();
  await page.locator('.tt-hud').waitFor();
  await page.evaluate(() => {
    window.__ttFixture.left.seen = true;
  });
  await page.waitForFunction(() => window.__tabletennis?.snapshot().paddle.on === true);
  const before = await page.evaluate(() => window.__tabletennis.snapshot().paddle.x);

  // Real pixel worker, static wrist: front face movement moves the paddle.
  await page.evaluate(() => {
    window.__ttFixture.racket.x = 0.415;
  });
  await page.waitForFunction((x) => window.__tabletennis.snapshot().paddle.x > x + 0.3, before);
  const after = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.equal(after.input, 'racket');
  assert.equal(after.racket.source, 'face-front');
  await page.screenshot({ path: `${OUT}/02-object-drives-paddle.png` });

  // Advance to a serve, then move the camera-image face through the tossed ball.
  await page.evaluate(() => window.__tabletennis.advance(3400));
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const fx = window.__ttFixture;
    for (let i = 0; i < 130; i++) {
      const game = window.__tabletennis;
      if (!game) break;
      const s = game.state;
      const p = game.snapshot().racket.profile;
      fx.left.y = s.phase === 'tossHold' && i > 5 ? 0.78 : 0;
      if (s.phase === 'tossFlight' || s.phase === 'toStrike' || s.phase === 'toBounce') {
        const contact = s.phase === 'tossFlight' ? s.ballTime > 0.2 : s.phase === 'toStrike';
        const hx = Math.max(-0.95, Math.min(0.95, s.ball.x / 3.45 + (contact ? -0.28 : 0.28)));
        const hy = Math.max(-0.9, Math.min(0.9, (s.ball.y + 0.52) / 1.55));
        fx.racket.x = p.neutral.x - hx * p.reachX;
        fx.racket.y = p.neutral.y - hy * p.reachY;
        fx.right.x = (0.5 - (fx.racket.x + 0.015)) / 0.22;
        fx.right.y = (0.42 - (fx.racket.y + 0.07)) / 0.2;
      }
      if (s.serves >= 1) break;
      await sleep(50);
    }
  });
  const served = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.ok(served.serves >= 1 && served.hits >= 1, `pixel-driven racket serve scores: ${JSON.stringify(served)}`);
  await page.screenshot({ path: `${OUT}/02b-physical-serve.png` });

  // Edge-on / hidden face stays playable seamlessly via hand continuity (no freeze!).
  await page.evaluate(() => {
    window.__ttFixture.racket.visible = false;
  });
  await page.waitForFunction(() => window.__tabletennis.snapshot().racket.source === 'hand');
  const continuity = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.equal(continuity.paddle.on, true, 'edge-on face stays active via hand continuity');
  assert.equal(continuity.recovering, false, 'brief or angled face loss does not pause rally');

  // Show the black back face near the wrist -> switches to face-back!
  await page.evaluate(() => {
    const fx = window.__ttFixture;
    fx.right.x = 0.45;
    fx.right.y = -0.35;
    Object.assign(fx.racket, { visible: true, x: 0.5, y: 0.45, rx: 52, ry: 60, color: '#1a1b1e' });
  });
  await page.waitForFunction(() => window.__tabletennis.snapshot().racket.source === 'face-back', { timeout: 5000 });
  await page.screenshot({ path: `${OUT}/02c-back-face.png` });

  // Full loss (face + hand out of view) triggers recovery pause after grace window, then recovers.
  await page.evaluate(() => {
    window.__ttFixture.racket.visible = false;
    window.__ttFixture.right.seen = false;
  });
  await page.waitForFunction(() => window.__tabletennis.snapshot().recovering === true, { timeout: 5000 });
  await page.screenshot({ path: `${OUT}/03-racket-loss.png` });
  await page.evaluate(() => {
    window.__ttFixture.right.seen = true;
    window.__ttFixture.right.x = 0.45;
    window.__ttFixture.right.y = 0;
    window.__ttFixture.left.y = 0;
    Object.assign(window.__ttFixture.racket, { visible: true, x: 0.5, y: 0.45, rx: 60, ry: 72, color: '#dc2332' });
  });
  await page.waitForFunction(() => window.__tabletennis.snapshot().recovering === false, { timeout: 5000 });

  await page.locator('.tt-pause').click();
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await page.waitForTimeout(200);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.screenshot({ path: `${OUT}/04-landscape.png` });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.locator('.tt-pause').click();
  await page.getByRole('button', { name: 'Change hand / setup' }).click();
  await page.locator('.tt-setup button[data-hand="left"]').click();
  await page.waitForTimeout(200);
  assert.equal(await page.getByRole('button', { name: 'Start Table Tennis', exact: true }).isDisabled(), true, 'changing hand resets calibration');
  await page.getByRole('button', { name: 'Calibrate front face', exact: true }).click();
  await page.locator('.racket-calibration').getByText(/Front: ✓ locked/).waitFor({ timeout: 10000 });
  await page.getByRole('button', { name: 'Start Table Tennis', exact: true }).click();
  await page.locator('.tt-hud').waitFor();
  assert.equal((await page.evaluate(() => window.__tabletennis.snapshot())).hand, 'left');

  // Actual worker cleanup on leaving active setup.
  await page.locator('.tt-pause').click();
  await page.getByRole('button', { name: 'Change hand / setup' }).click();
  await page.getByRole('button', { name: '← Back', exact: true }).click();
  const state = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(state.racket.active, false);
  assert.equal(state.racket.ready, false);
  await page.reload();
  assert.equal(await page.getByRole('button', { name: 'Physical racket · experimental' }).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  console.log('PASS physical racket: dual-face (red front + black back), tilted/glare tracking, seamless hand continuity, full loss recovery, both hands, landscape, cleanup and persistence.');
} catch (error) {
  if (page) {
    await page.screenshot({ path: `${OUT}/failure.png` });
    console.error(await page.locator('body').innerText());
    console.error(await page.evaluate(() => window.render_game_to_text?.()));
  }
  console.error(errors);
  throw error;
} finally {
  await browser.close();
  server?.kill('SIGTERM');
}
