import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const macPlaywright = '/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs';
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
let chromium;
let executablePath = process.env.CHROMIUM_EXECUTABLE_PATH;
try {
  ({ chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH ?? 'playwright'));
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || !existsSync(macPlaywright)) throw error;
  ({ chromium } = await import(macPlaywright));
  executablePath ??= macChrome;
}

const base = process.env.RACKET_GAMES_URL || 'http://127.0.0.1:4190';
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const response = await page.goto(`${base}/`);
  assert.equal(response.status(), 200);
  await page.getByRole('heading', { name: 'Your room. Your court.' }).waitFor();
  assert.equal(await page.locator('.game').count(), 4);
  await page.getByRole('link', { name: 'Play table tennis' }).click();
  await page.locator('.tt-lobby').waitFor();

  await page.goto(`${base}/racket-games/table-tennis.html?sim`);
  await page.locator('button[data-hand="right"]').click();
  await page.getByRole('button', { name: 'Play in Simulator', exact: true }).click();
  await page.locator('.tt-hud').waitFor();
  const before = await page.evaluate(() => window.__tabletennis.snapshot().paddle.x);
  await page.mouse.move(200, 400);
  await page.waitForFunction(paddleX => window.__tabletennis.snapshot().paddle.x !== paddleX, before);

  const screenshot = 'output/playwright/racket-games/10-public-gameplay.png';
  mkdirSync(dirname(screenshot), { recursive: true });
  await page.screenshot({ path: screenshot });
  await page.locator('.tt-pause').click();
  await page.getByRole('button', { name: 'Keep playing' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS Racket Games catalog, navigation, simulator first input, assets, pause and console.');
} finally {
  await browser.close();
}
