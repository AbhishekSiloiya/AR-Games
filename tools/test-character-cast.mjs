import assert from 'node:assert/strict';
import fs from 'node:fs';
const { chromium } = await import(process.env.AR_PLAYWRIGHT_MODULE || 'playwright');

const out = process.env.AR_TEST_OUTPUT || 'output/playwright/character-cast';
fs.mkdirSync(out, { recursive: true });
const baseUrl = (process.env.AR_GAME_TEST_URL || 'http://127.0.0.1:4181').replace(/\/$/, '');

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
const page = await context.newPage();
page.setDefaultTimeout(15000);
await page.addInitScript(() => {
  Element.prototype.requestFullscreen = () => Promise.resolve();
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error' && m.text() !== 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') errors.push(m.text());
});

try {
  // 1. Validate Step 6 proof scene (Rizzquake 3D rig + 9 sockets, honest Kip/Sway readiness)
  await page.goto(`${baseUrl}/tools/character-proof.html`);
  await page.waitForFunction(() => !!window.__characterProof);
  const rizzState = await page.evaluate(() => window.__characterProof.state());
  assert.equal(rizzState.active, 'rizzquake');
  assert.equal(rizzState.modelReady, true);
  assert.equal(rizzState.sockets.length, 9, 'Rizzquake mounts all 9 contract sockets');
  await page.getByRole('button', { name: 'selected_intro', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/01-rizzquake-proof.png` });

  await page.getByRole('button', { name: 'Sway', exact: true }).click();
  await page.waitForFunction(() => window.__characterProof.state().active === 'sway' && window.__characterProof.state().clips.length === 7);
  await page.getByRole('button', { name: 'selected_intro', exact: true }).click();
  await page.waitForTimeout(350);
  const swayState = await page.evaluate(() => window.__characterProof.state());
  assert.equal(swayState.active, 'sway');
  assert.equal(swayState.modelReady, true);
  assert.equal(swayState.sockets.length, 9, 'Sway mounts all 9 contract sockets');
  assert.equal(swayState.actor?.hasEarring, true, 'Sway includes Earring.L left-ear bone');
  await page.screenshot({ path: `${out}/02-sway-proof.png` });

  await page.getByRole('button', { name: 'Kip', exact: true }).click();
  await page.waitForFunction(() => window.__characterProof.state().active === 'kip' && window.__characterProof.state().clips.length === 7);
  await page.getByRole('button', { name: 'selected_intro', exact: true }).click();
  await page.waitForTimeout(350);
  const kipState = await page.evaluate(() => window.__characterProof.state());
  assert.equal(kipState.active, 'kip');
  assert.equal(kipState.modelReady, true);
  assert.equal(kipState.sockets.length, 9, 'Kip mounts all 9 contract sockets');
  await page.screenshot({ path: `${out}/02b-kip-proof.png` });

  // 2. Validate Home Quick Crew & Meet-the-Crew Picker UI
  await page.route('**/report', (route) => route.fulfill({ status: 204, body: '' }));
  await page.goto(`${baseUrl}/?sim`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: /Goalie —/ }).waitFor({ timeout: 30000 });

  await page.locator('.moon-quick-crew img').evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
  const quickSrcs = await page.locator('.moon-quick-crew img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')));
  assert.ok(quickSrcs.includes('/assets/characters/kip/portrait.webp'));
  assert.ok(quickSrcs.includes('/assets/characters/sway/portrait.webp'));
  await page.screenshot({ path: `${out}/03-home-quick-crew.png` });

  // Click Sway quick-crew chip on Home
  await page.locator('.moon-quick-crew button').nth(2).click();
  assert.match(await page.locator('.moon-crew-status').textContent(), /Sway.*A little jazz/);

  // Open Picker -> check Starter Cast + Legacy Badges + Meet the crew tour
  await page.locator('.moon-player-chip').first().click();
  await page.locator('dialog.moon-player-picker[open]').waitFor();
  assert.equal(await page.locator('.moon-cast-grid button').count(), 3);
  assert.equal(await page.locator('.moon-crew-grid button').count(), 6);

  await page.getByRole('button', { name: /Meet the crew/ }).click();
  await page.waitForTimeout(250);
  assert.match(await page.locator('.moon-power-card').textContent(), /Spark Stomp/);
  await page.getByRole('button', { name: 'Skip intro', exact: true }).click();

  await page.getByRole('button', { name: 'Cast Kip', exact: true }).click();
  await page.locator('.moon-identity-main figure img').evaluate((img) => img.decode());
  await page.screenshot({ path: `${out}/04-player-picker-cast.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/05-player-picker-mobile.png` });

  await page.getByRole('button', { name: 'Let’s play ↗', exact: true }).click();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.match(await page.locator('.moon-crew-status').textContent(), /Kip.*Already halfway there/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('romp.v1')).avatars['Player 1']), 'kip');

  // 3. Verify cast models propagate into real games (Shape Up Sway, Jab Kip, Goalie Sway)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}/tools/shape-proof.html?sim&character=sway`);
  await page.waitForFunction(() => window.__shapeup?.actor.state().character === 'sway');
  await page.evaluate(() => window.__shapeup.advance(3500));
  assert.equal(await page.evaluate(() => !!window.__pc.root.findByName('shape-sway')), true, 'Shape Up loads Sway 3D GLB');
  assert.match(await page.locator('.shape-coach-caption').textContent(), /SWAY/);
  await page.screenshot({ path: `${out}/06-shapeup-sway.png` });

  await page.goto(`${baseUrl}/tools/jab-proof.html?character=kip`);
  await page.waitForFunction(() => window.__jabProof?.state().character === 'kip');
  await page.evaluate(() => window.__jabProof.setMode('present'));
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => !!window.__app.root.findByName('jab-kip-0')), true, 'Jab loads Kip 3D GLB');
  await page.screenshot({ path: `${out}/07-jab-kip.png` });

  await page.goto(`${baseUrl}/tools/goalie-proof.html?sim&character=sway`);
  await page.waitForFunction(() => window.__goalie?.actors?.[0]?.state().character === 'sway');
  await page.evaluate(() => window.advanceTime(3200));
  assert.equal(await page.evaluate(() => !!window.__pc.root.findByName('goalie-sway-0')), true, 'Goalie loads Sway 3D GLB');
  await page.screenshot({ path: `${out}/08-goalie-sway.png` });

  assert.deepEqual(errors, []);
  console.log('PASS character-cast: Rizzquake/Kip/Sway 3D models, sockets, Meet-the-Crew picker & live in-game cast integration pass');
} catch (err) {
  await page.screenshot({ path: `${out}/failure.png` });
  throw err;
} finally {
  await browser.close();
}
