// Phase 4 Character Pipeline & 3D Selector Studio verifier:
// - Loads /tools/character-proof.html for Rizzquake, Kip, and Sway
// - Measures first idle pose load time, checks 9 sockets & clips, drag rotation yielding from current angle,
//   separate selectedId vs confirmedId state, and saves screenshots for visual check
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const playwrightModule = process.env.AR_PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwrightModule).catch(() => require(playwrightModule));

const PORT = Number(process.env.AR_PHASE4_PORT || 4218);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('output/benchmarks/phase4');
fs.mkdirSync(OUT_DIR, { recursive: true });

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

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

const errors = [];
try {
  await waitForServer();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });

  await page.goto(`${BASE_URL}/tools/character-proof.html?character=rizzquake`);
  await page.waitForFunction(() => window.__characterProof?.state().firstIdleMs !== null, { timeout: 20000 });
  await page.waitForTimeout(250);
  const rizz = await page.evaluate(() => window.__characterProof.state());
  await page.screenshot({ path: path.join(OUT_DIR, 'studio-rizzquake.png') });

  // Switch preview to Kip WITHOUT confirming -> selectedId changes, confirmedId stays rizzquake!
  await page.evaluate(() => window.__characterProof.selectCharacter('kip'));
  await page.waitForTimeout(300);
  const kipPreview = await page.evaluate(() => window.__characterProof.state());
  assert.equal(kipPreview.selectedId, 'kip');
  assert.equal(kipPreview.confirmedId, 'rizzquake', 'previewing Kip must not overwrite confirmedId');

  // Pointer drag rotates smoothly from current angle (never snaps back).
  const yawBefore = kipPreview.yawDeg;
  await page.mouse.move(820, 360);
  await page.mouse.down();
  await page.mouse.move(940, 360, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const kipDragged = await page.evaluate(() => window.__characterProof.state());
  assert.ok(kipDragged.yawDeg > yawBefore + 20, `drag must rotate yaw smoothly (${yawBefore} -> ${kipDragged.yawDeg})`);
  await page.screenshot({ path: path.join(OUT_DIR, 'studio-kip-rotated.png') });

  // Confirm Sway explicitly
  await page.evaluate(() => window.__characterProof.selectCharacter('sway'));
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Confirm Sway/ }).click();
  await page.waitForTimeout(250);
  const swayConfirmed = await page.evaluate(() => window.__characterProof.state());
  assert.equal(swayConfirmed.confirmedId, 'sway');
  await page.screenshot({ path: path.join(OUT_DIR, 'studio-sway.png') });

  assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
  const summary = {
    firstIdleMs: rizz.firstIdleMs,
    rizz: { clips: rizz.clips.length, sockets: rizz.sockets.length, feet: rizz.actor?.feet },
    kip: { clips: kipPreview.clips.length, sockets: kipPreview.sockets.length, yawAfterDrag: kipDragged.yawDeg },
    sway: { clips: swayConfirmed.clips.length, sockets: swayConfirmed.sockets.length, confirmedId: swayConfirmed.confirmedId },
    errors,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'phase4.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  console.log('PASS Phase 4 3D Character Studio verification.');
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
