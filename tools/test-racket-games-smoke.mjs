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
  await page.locator('.game[data-game="tabletennis"]').click();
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
  // V2 fairness regression in the actual built browser game. Test-only
  // deterministic ball trajectories enter the same update loop as real swings.
  await page.getByRole('button', { name: 'Keep playing' }).click();
  const proof = await page.evaluate(() => {
    const game = window.__tabletennis;
    const s = game.state;
    const setShot = (legal, practice = false) => {
      const b = {
        x: legal ? 2.1 : 3.65, y: legal ? -1.41 : -0.5,
        z: legal ? -9.8 : -10.40,
        vx: 0, vy: legal ? -4 : 0, vz: legal ? -5 : -9,
        spinY: 0, spinX: 0, bouncesNear: 0, bouncesFar: 0, netHit: false
      };
      Object.assign(s, { phase:'toOpponent', age:0, ballTime:0, ballDuration:.65,
        ball:{x:b.x,y:b.y,z:b.z}, ballPrev:{x:b.x,y:b.y,z:b.z}, ballistic:b,
        opponentBounced:false, nearBounced:false, nearBounceX:null, nearBounceZ:null,
        opponentX:-2.2, opponentTargetX:-2.2, powerShotInFlight:false, pendingPoints:practice?0:2 });
    };
    const firstPractice = s.practice;
    for (let i=0;i<3;i++) { setShot(true,true); game.advance(350); }
    // Third legal return alone transitions to the match, no auto-timeout.
    const warmupDone = !s.practice && s.playerPoints===0 && s.opponentPoints===0 && s.score===0;
    game.advance(3400);
    setShot(false); game.advance(150);
    const out = { player:s.playerPoints, rival:s.opponentPoints, skill:s.score, phase:s.phase };
    setShot(true); game.advance(350);
    const winner={player:s.playerPoints,rival:s.opponentPoints,skill:s.score,phase:s.phase};
    return { firstPractice,warmupDone,out,winner };
  });
  assert.equal(proof.firstPractice,true);
  assert.equal(proof.warmupDone,true, JSON.stringify(proof));
  assert.deepEqual(proof.out,{player:0,rival:1,skill:0,phase:'missed'});
  assert.equal(proof.winner.player,1); assert.equal(proof.winner.rival,1);
  assert.equal(proof.winner.skill,5); assert.equal(proof.winner.phase,'pointWon');
  assert.match(await page.locator('.tt-score b').innerText(),/1\s*:\s*1/);
  await page.screenshot({path:'output/playwright/racket-games/11-fairness-score.png'});
  assert.deepEqual(errors, []);

  // A device without WebGL2 must return a useful error, not a black stage.
  const unavailable = await browser.newPage({ viewport: {width:390,height:844} });
  await unavailable.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(kind,...args) {
      return /^webgl/i.test(kind) ? null : original.call(this,kind,...args);
    };
  });
  await unavailable.goto(`${base}/racket-games/table-tennis.html?sim`);
  await unavailable.locator('button[data-hand="right"]').click();
  await unavailable.getByRole('button',{name:'Play in Simulator',exact:true}).click();
  await unavailable.getByText('3D graphics could not start.',{exact:false}).waitFor();
  assert.equal(await unavailable.locator('.tt-lobby').count(),1);
  await unavailable.close();
  console.log('PASS legal landing scoring, real HUD, three-return warm-up and WebGL recovery.');
  console.log('PASS Racket Games catalog, navigation, simulator first input, assets, pause and console.');
} finally {
  await browser.close();
}
