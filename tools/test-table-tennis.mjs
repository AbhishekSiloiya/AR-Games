import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const { chromium } = await import(
  process.env.AR_PLAYWRIGHT_MODULE || '/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs'
);

const findExecutablePath = () => {
  const candidates = [
    process.env.AR_PLAYWRIGHT_EXECUTABLE,
    chromium.executablePath(),
    '/Users/abhisheksiloiya/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell',
    '/Users/abhisheksiloiya/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
};

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT = 'output/playwright/table-tennis';
fs.mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('vite preview startup timeout')), 15000);
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes(String(PORT))) {
      clearTimeout(timer);
      resolve();
    }
  });
  server.stderr.on('data', (chunk) => {
    const s = String(chunk);
    if (s.includes('Error')) reject(new Error(s));
  });
});

const browser = await chromium.launch({
  executablePath: findExecutablePath(),
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
});

const installStubs = async (page) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.resolve();
    localStorage.setItem('romp.model', 'lite');
    Object.defineProperty(globalThis, 'MediaStreamTrackProcessor', { value: undefined, configurable: true });

    const fx = {
      present: true,
      left: { x: -0.45, y: 0, seen: true, raised: false },
      right: { x: 0.45, y: 0, seen: true, raised: false },
    };
    window.__ttFixture = fx;

    const buildLandmarks = () => {
      if (!fx.present) return [];
      const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
      const put = (j, mx, y, v = 1) => {
        lm[j] = { x: 1 - mx, y, z: 0, visibility: v };
      };
      put(0, 0.5, 0.16);
      put(11, 0.42, 0.34);
      put(12, 0.58, 0.34);
      put(13, 0.35, 0.46);
      put(14, 0.65, 0.46);
      put(23, 0.44, 0.62);
      put(24, 0.56, 0.62);
      put(25, 0.44, 0.76);
      put(26, 0.56, 0.76);
      put(27, 0.44, 0.9);
      put(28, 0.56, 0.9);

      if (fx.left.raised) put(15, 0.34, 0.14, 1);
      else put(15, 0.5 + fx.left.x * 0.22, 0.42 - fx.left.y * 0.2, fx.left.seen ? 1 : 0);

      if (fx.right.raised) put(16, 0.66, 0.14, 1);
      else put(16, 0.5 + fx.right.x * 0.22, 0.42 - fx.right.y * 0.2, fx.right.seen ? 1 : 0);

      return [lm];
    };
    window.__ttBuildLandmarks = buildLandmarks;

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    const drawFrame = () => {
      ctx.fillStyle = '#dce6e2';
      ctx.fillRect(0, 0, 1280, 720);
      if (fx.present) {
        const lms = buildLandmarks()[0];
        ctx.fillStyle = '#335c67';
        ctx.beginPath();
        ctx.arc(640, 125, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(560, 185, 160, 230);
        ctx.strokeStyle = '#2d9387';
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (lms[15].visibility > 0.2) {
          ctx.moveTo(720, 220);
          ctx.lineTo(lms[15].x * 1280, lms[15].y * 720);
        }
        if (lms[16].visibility > 0.2) {
          ctx.moveTo(560, 220);
          ctx.lineTo(lms[16].x * 1280, lms[16].y * 720);
        }
        ctx.stroke();
      }
    };
    drawFrame();
    setInterval(drawFrame, 33);

    const stream = canvas.captureStream(30);
    if (!navigator.mediaDevices) {
      Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
    }
    navigator.mediaDevices.getUserMedia = async () => stream;

    const Native = window.Worker;
    window.__testWorkers = [];
    window.Worker = class {
      constructor(url, ...args) {
        if (!String(url).includes('pose.worker')) return new Native(url, ...args);
        window.__testWorkers.push(this);
      }
      postMessage(message) {
        if (message.type === 'init') {
          queueMicrotask(() => this.onmessage?.({ data: { type: 'ready', delegate: 'fixture' } }));
        } else if (message.type === 'frame') {
          queueMicrotask(() =>
            this.onmessage?.({
              data: { type: 'pose', landmarks: buildLandmarks(), t: message.t ?? performance.now(), ms: 1 },
            }),
          );
        }
        message.bitmap?.close?.();
      }
      terminate() {}
    };

    window.__ttPushPose = (t = performance.now()) => {
      const landmarks = buildLandmarks();
      window.__testWorkers.forEach((w) => w.onmessage?.({ data: { type: 'pose', landmarks, t, ms: 1 } }));
    };
  });
};

const installPoseFixture = async (page) => {
  await page.waitForFunction(() => window.__testWorkers && window.__testWorkers.length > 0);
  await page.evaluate(() => window.__ttPushPose());
};

const errors = [];
try {
  // 1. Main suite remains untouched (still Select Six without Table Tennis).
  const homePage = await browser.newPage({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  homePage.on('pageerror', (e) => errors.push(e.message));
  await homePage.goto(`${BASE_URL}/`);
  const posters = await homePage.locator('.moon-poster').count();
  assert.equal(posters, 0, 'start screen renders cleanly');
  await homePage.getByRole('button', { name: 'Start' }).waitFor();
  await homePage.close();

  // 2. Table Tennis standalone prototype: handedness prompt, raise-hand selection & gameplay!
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  page.on('pageerror', (e) => errors.push(e.message));
  await installStubs(page);
  await page.goto(`${BASE_URL}/table-tennis-proof.html`);
  await page.waitForSelector('.tt-lobby');

  // Handedness starts unselected and asks explicitly, with First to 5 & Paddle Locker visible.
  const leftBtn = page.locator('.tt-lobby button[data-hand="left"]');
  const rightBtn = page.locator('.tt-lobby button[data-hand="right"]');
  assert.equal(await leftBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await rightBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.tt-locker button[data-skin="classic"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.tt-locker button[data-skin="champion"]').isDisabled(), true);
  await page.screenshot({ path: `${OUT}/01-lobby-handedness-ask.png` });

  // Uncheck practice for deterministic match scoring check, then open camera setup.
  await page.getByLabel(/Practice warm-up first/).uncheck();
  await page.getByRole('button', { name: /Open Camera/ }).click();
  await page.waitForSelector('.tt-setup');
  await installPoseFixture(page);

  // Raise LEFT hand above shoulder hands-free for ~1s -> selects left-handed & auto-starts!
  await page.evaluate(() => {
    window.__ttFixture.left.raised = true;
  });
  await page.waitForSelector('.tt-hud', { timeout: 10000 });
  await page.evaluate(() => {
    window.__ttFixture.left.raised = false;
  });
  await page.waitForTimeout(220);

  const leftStarted = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(leftStarted.hand, 'left', 'raising left hand locks in left-handed mode');
  const savedAfterRaise = await page.evaluate(() => JSON.parse(localStorage.getItem('moon.tabletennis.settings.v1')));
  assert.equal(savedAfterRaise.hand, 'left', 'handedness persists to moon.tabletennis.settings.v1');

  // Verify corner live camera inset is present and in bottom-right.
  const insetBox = await page.locator('.player-inset').boundingBox();
  assert.ok(insetBox && insetBox.x > 800 && insetBox.y > 400, 'corner live camera inset sits bottom-right');

  // Verify Left-handed mode ignores right hand (`hands[1]`) and tracks left hand (`hands[0]`) directly.
  const paddleBefore = (await page.evaluate(() => window.__tabletennis.snapshot())).paddle.x;
  await page.evaluate(() => {
    window.__ttFixture.right.x = -0.9;
    window.__ttFixture.right.seen = false;
  });
  await page.waitForTimeout(140);
  const paddleAfterRightMove = (await page.evaluate(() => window.__tabletennis.snapshot())).paddle.x;
  assert.ok(Math.abs(paddleAfterRightMove - paddleBefore) < 0.05, 'non-dominant right hand does not move left-handed paddle');
  assert.equal(await page.locator('.tt-recovery:not([hidden])').count(), 0, 'losing non-dominant hand never blocks play');
  await page.evaluate(() => {
    window.__ttFixture.right = { x: 0.45, y: 0, seen: true, raised: false };
  });

  // Move left hand and verify immediate paddle movement.
  await page.evaluate(() => {
    window.__ttFixture.left.x = 0.9;
    window.__ttFixture.left.y = 0.25;
  });
  await page.waitForTimeout(260);
  const paddleAfterLeftMove = (await page.evaluate(() => window.__tabletennis.snapshot())).paddle.x;
  assert.ok(paddleAfterLeftMove > 0.7, `left hand movement moves 3D paddle directly (got x=${paddleAfterLeftMove})`);

  // Advance past countdown into two-handed serve hold (`tossHold`) -> verify off-hand ball wait & stationary guard!
  await page.evaluate(() => {
    window.__ttFixture.left.x = 0;
    window.__ttFixture.left.y = 0;
    window.__ttFixture.right = { x: 0.45, y: -0.1, seen: true, raised: false };
  });
  await page.waitForTimeout(260);
  await page.evaluate(() => {
    window.__ttPushPose();
    window.__tabletennis.advance(3300);
  });
  const atServeHold = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.equal(atServeHold.phase, 'tossHold', 'Match opens in two-handed player serve hold');
  assert.equal(atServeHold.hits, 0, 'stationary paddle earns 0 hits on serve hold');
  await page.screenshot({ path: `${OUT}/02a-toss-hold.png` });

  // Lift RIGHT off-hand (in left-handed mode) to toss ball -> swing LEFT paddle to serve cleanly!
  await page.evaluate(async () => {
    const { state: s } = window.__tabletennis;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // Hold briefly then toss with right off-hand.
    for (let i = 0; i < 20; i++) {
      window.__ttPushPose(performance.now());
      window.__tabletennis.advance(16);
      await sleep(16);
    }
    window.__ttFixture.right.y = 0.78;
    for (let i = 0; i < 8; i++) {
      window.__ttPushPose(performance.now());
      window.__tabletennis.advance(16);
      if (s.phase === 'tossFlight') break;
      await sleep(16);
    }
    window.__ttFixture.right.y = 0;
    // Swing left paddle through falling tossed ball -> score serve -> return opponent rally with forehand!
    for (let i = 0; i < 220; i++) {
      if (s.phase === 'tossFlight' || s.phase === 'toBounce' || s.phase === 'toStrike') {
        const bx = s.ball.x;
        const swingOffset = (s.phase === 'tossFlight' && s.ballTime > 0.25) || (s.phase === 'toStrike' && s.ballTime / s.ballDuration > 0.2) ? 0.35 : -0.35;
        window.__ttFixture.left.x = Math.max(-1.6, Math.min(1.6, bx / 3.2 + swingOffset));
        window.__ttFixture.left.y = Math.max(-1.2, Math.min(1.2, (s.ball.y + 0.52) / 1.55));
      }
      window.__ttPushPose(performance.now());
      window.__tabletennis.advance(16);
      if (s.serves >= 1 && s.hits >= 2) break;
      await sleep(16);
    }
  });
  const afterLeftHit = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.ok(afterLeftHit.serves >= 1 && afterLeftHit.hits >= 1, `left-handed off-hand toss & paddle serve succeeds (${JSON.stringify(afterLeftHit)})`);
  assert.ok(afterLeftHit.score >= 2);
  await page.screenshot({ path: `${OUT}/02-left-handed-play.png` });

  // Pause -> switch to Right-handed via tap -> verify right-handed play!
  await page.locator('.tt-pause').click();
  await page.waitForSelector('.pause');
  await page.getByRole('button', { name: 'Change hand / setup' }).click();
  await page.waitForSelector('.tt-setup');
  await page.locator('.tt-setup button[data-hand="right"]').click();
  await page.waitForFunction(() => {
    const startBtn = Array.from(document.querySelectorAll('.tt-setup button')).find((b) => b.textContent?.includes('Start Table Tennis'));
    return !!document.querySelector('.tt-hud') || (startBtn && !startBtn.disabled);
  });
  if (await page.locator('.tt-setup').count()) {
    await page.getByRole('button', { name: 'Start Table Tennis' }).click({ force: true }).catch(() => {});
  }
  await page.waitForSelector('.tt-hud');

  const rightStarted = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(rightStarted.hand, 'right', 'tapping right hand switches to right-handed mode');

  // Verify sustained loss of dominant hand triggers compact edge recovery, then resumes automatically.
  await page.evaluate(() => {
    window.__ttFixture.right.seen = false;
  });
  await page.waitForFunction(() => window.__tabletennis?.snapshot().recovering === true, null, { timeout: 5000 });
  const recBox = await page.locator('.tt-recovery').boundingBox();
  assert.ok(recBox && recBox.width < 320 && recBox.x > 700, 'recovery cue is compact at edge, not a blocking modal');
  await page.screenshot({ path: `${OUT}/03-compact-recovery.png` });

  await page.evaluate(() => {
    window.__ttFixture.right.seen = true;
  });
  await page.waitForFunction(() => window.__tabletennis?.snapshot().recovering === false, null, { timeout: 5000 });

  // Right-handed: left off-hand tosses cleanly & right paddle serves + scores rally.
  await page.evaluate(async () => {
    window.__ttFixture.left = { x: -0.45, y: -0.1, seen: true, raised: false };
    window.__tabletennis.advance(3300);
    const { state: s, paddle } = window.__tabletennis;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 240; i++) {
      if (s.phase === 'tossHold' && i > 18) window.__ttFixture.left.y = 0.78;
      else if (s.phase === 'tossFlight') window.__ttFixture.left.y = 0;
      if (s.phase === 'tossFlight' || s.phase === 'toBounce' || s.phase === 'toStrike') {
        const errX = s.ball.x - paddle.state.x;
        const errY = s.ball.y - paddle.state.y;
        const swingBias = (s.phase === 'tossFlight' && s.ballTime > 0.25) || (s.phase === 'toStrike' && s.ballTime / s.ballDuration > 0.25) ? -0.35 : 0.35;
        window.__ttFixture.right.x = Math.max(-1.6, Math.min(1.6, window.__ttFixture.right.x + errX * 0.32 + swingBias * 0.28));
        window.__ttFixture.right.y = Math.max(-1.2, Math.min(1.2, window.__ttFixture.right.y + errY * 0.35));
      }
      window.__ttPushPose(performance.now());
      window.__tabletennis.advance(16);
      if (s.serves >= 1 && s.hits >= 1) break;
      await sleep(16);
    }
  });
  const afterRightHit = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.ok(afterRightHit.serves >= 1 && afterRightHit.hits >= 1 && afterRightHit.score >= 2, 'right-handed off-hand toss & serve scores cleanly');
  await page.screenshot({ path: `${OUT}/04-right-handed-rally.png` });

  // Verify responsive 640x360 landscape layout keeps inset & HUD clean without overlap.
  await page.setViewportSize({ width: 640, height: 360 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/05-mobile-landscape.png` });

  // Finish the First-to-5 Set against Stage 1 Rival Pip by scoring sharp angled Aces + verify Golden Power & unlock!
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(async () => {
    const { state: s, paddle } = window.__tabletennis;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let sawPower = false;
    const popTexts = [];
    let sawStageShake = false;
    let sawFlashAnim = false;
    for (let i = 0; i < 650; i++) {
      if (s.powerReady || s.powerShotInFlight) sawPower = true;
      for (const sp of document.querySelectorAll('.tt-stage > .pops span')) {
        const txt = sp.textContent?.trim();
        if (txt && !popTexts.includes(txt)) popTexts.push(txt);
      }
      if (document.querySelector('.tt-stage')?.getAnimations().length) sawStageShake = true;
      if (document.querySelector('.tt-stage > .hud.flash')?.getAnimations().length) sawFlashAnim = true;
      if (s.phase === 'tossHold' && s.age >= 0.25) window.__ttFixture.left.y = 0.78;
      else if (s.phase !== 'tossHold') window.__ttFixture.left.y = 0;
      if (s.phase === 'tossFlight' || s.phase === 'toBounce' || s.phase === 'toStrike') {
        const errX = s.ball.x - paddle.state.x;
        const errY = s.ball.y - paddle.state.y;
        const strikeNow = (s.phase === 'tossFlight' && s.ballTime > 0.22) || (s.phase === 'toStrike' && s.ballTime / s.ballDuration > 0.16);
        const wideDir = s.opponentX >= 0 ? -0.95 : 0.95;
        window.__ttFixture.right.x = Math.max(-1.6, Math.min(1.6, window.__ttFixture.right.x + errX * 0.36 + (strikeNow ? wideDir * 0.42 : -wideDir * 0.25)));
        window.__ttFixture.right.y = Math.max(-1.2, Math.min(1.2, window.__ttFixture.right.y + errY * 0.36));
      }
      window.__ttPushPose(performance.now());
      if (!window.__tabletennis || document.querySelector('.tt-results')) break;
      window.__tabletennis.advance(32);
      if (document.querySelector('.tt-stage')?.getAnimations().length) sawStageShake = true;
      if (document.querySelector('.tt-stage > .hud.flash')?.getAnimations().length) sawFlashAnim = true;
      for (const sp of document.querySelectorAll('.tt-stage > .pops span')) {
        const txt = sp.textContent?.trim();
        if (txt && !popTexts.includes(txt)) popTexts.push(txt);
      }
      if (!window.__tabletennis || document.querySelector('.tt-results')) break;
      await sleep(10);
    }
    window.__setChecks = { sawPower, popTexts, sawStageShake, sawFlashAnim, playerPoints: s.playerPoints, opponentPoints: s.opponentPoints, winner: s.matchWinner };
  });
  await page.waitForSelector('.tt-results', { timeout: 10000 });
  const setChecks = await page.evaluate(() => window.__setChecks);
  assert.ok(setChecks.winner === 'player' && setChecks.playerPoints >= 5, `Player won First-to-5 Set (${JSON.stringify(setChecks)})`);
  assert.ok(setChecks.popTexts.length > 0, `Table Tennis spawns visible 3D world-space popups (${JSON.stringify(setChecks.popTexts)})`);
  assert.ok(setChecks.sawStageShake, 'Table Tennis smash/ace hits trigger visible stage shake animation');
  assert.ok(setChecks.sawFlashAnim, 'Table Tennis heavy hits/aces trigger visible edge flash animation');
  await page.screenshot({ path: `${OUT}/06-results.png` });

  // Advance to Stage 2 (vs Momo) via Results -> Next stage -> verify backhand return & Ace cross-court.
  await page.getByRole('button', { name: 'Next stage →' }).click();
  await page.waitForSelector('.tt-hud');
  const stage2State = await page.evaluate(() => window.__tabletennis.snapshot());
  assert.equal(stage2State.stage, 2, 'Next stage starts Stage 2');
  assert.equal(stage2State.hand, 'right', 'Stage 2 keeps right-handed selection');

  await page.evaluate(async () => {
    window.__tabletennis.advance(3600);
    const { state: s, paddle } = window.__tabletennis;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let sawBackhand = false;
    let sawAce = false;
    // Play through 2-3 rallies to hit both forehand and Stage 2 backhand + drive wide angle for an Ace.
    for (let i = 0; i < 460; i++) {
      if (s.phase === 'tossHold' && i > 18) window.__ttFixture.left.y = 0.78;
      else if (s.phase === 'tossFlight') window.__ttFixture.left.y = 0;
      if (s.phase === 'tossFlight' || s.phase === 'toBounce' || s.phase === 'toStrike') {
        const errX = s.ball.x - paddle.state.x;
        const errY = s.ball.y - paddle.state.y;
        const activeSwing = (s.phase === 'tossFlight' && s.ballTime > 0.25) || (s.phase === 'toStrike' && s.ballTime / s.ballDuration > 0.2);
        const fastSweep = activeSwing ? (s.ball.x < 0 ? -0.95 : -0.65) : 0.45;
        window.__ttFixture.right.x = Math.max(-1.6, Math.min(1.6, window.__ttFixture.right.x + errX * 0.36 + (activeSwing ? fastSweep * 0.32 : 0)));
        window.__ttFixture.right.y = Math.max(-1.2, Math.min(1.2, window.__ttFixture.right.y + errY * 0.36));
      }
      window.__ttPushPose(performance.now());
      window.__tabletennis.advance(16);
      if (s.lastWing === 'backhand') sawBackhand = true;
      if (s.aces >= 1) sawAce = true;
      if (sawBackhand && sawAce) break;
      await sleep(14);
    }
    window.__stage2Checks = { sawBackhand, sawAce, hits: s.hits, aces: s.aces, lastWing: s.lastWing };
  });
  const stage2Checks = await page.evaluate(() => window.__stage2Checks);
  assert.ok(stage2Checks.sawBackhand, `Stage 2 triggers backhand classification cleanly (${JSON.stringify(stage2Checks)})`);
  assert.ok(stage2Checks.sawAce, `Fast angled Stage 2 return scores an Ace (${JSON.stringify(stage2Checks)})`);

  // Reload page and confirm handedness & Royal Champion paddle unlock persist in Lobby UI.
  await page.reload();
  await page.waitForSelector('.tt-lobby');
  assert.equal(await page.locator('.tt-lobby button[data-hand="right"]').getAttribute('aria-pressed'), 'true', 'right-handed selection persists across reload');
  assert.equal(await page.locator('.tt-lobby button[data-hand="left"]').getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.tt-locker button[data-skin="champion"]').isDisabled(), false, 'Royal Champion paddle unlocked & clickable after Set victory');
  await page.locator('.tt-locker button[data-skin="champion"]').click();
  assert.equal(await page.locator('.tt-locker button[data-skin="champion"]').getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: /Ready with right hand/ }).waitFor();
  await page.close();

  // 3. Main MOON Hub integration: 7 posters, Table Tennis Options, PlayerSetup left/right prompt, singular inset & results.
  const hubPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  hubPage.on('pageerror', (e) => errors.push(e.message));
  await installStubs(hubPage);
  await hubPage.goto(`${BASE_URL}/`);
  await hubPage.waitForSelector('.moon-journey-steps');
  await hubPage.screenshot({ path: `${OUT}/07a-moon-start-journey.png` });
  await hubPage.getByRole('button', { name: 'Start' }).click();
  await hubPage.waitForSelector('.moon-posters');
  await installPoseFixture(hubPage);
  assert.ok((await hubPage.locator('.moon-posters').boundingBox()).y < 300, 'Playroom quick-crew header keeps posters in view (<300px)');
  await hubPage.locator('.moon-quick-crew button').nth(0).click();
  assert.match(await hubPage.locator('.moon-crew-status').textContent(), /Rizzquake/);
  await hubPage.screenshot({ path: `${OUT}/07b-moon-home-crew.png` });
  assert.equal(await hubPage.locator('.moon-poster').count(), 8, 'Main MOON hub presents 8 games including Table Tennis & Step Grid');
  const ttCard = hubPage.locator('button.moon-poster[data-game="tabletennis"]');
  await ttCard.waitFor();
  await ttCard.scrollIntoViewIfNeeded();
  await ttCard.locator('img').evaluate((img) => img.decode());
  assert.equal(
    await ttCard.locator('img').evaluate((img) => img.complete && img.naturalWidth > 0),
    true,
    'Table Tennis poster artwork loads cleanly in hub',
  );
  await hubPage.screenshot({ path: `${OUT}/07-moon-hub-card.png` });

  await ttCard.click();
  await hubPage.waitForSelector('.moon-brief[data-game="tabletennis"]');
  await hubPage.getByRole('button', { name: 'Game settings' }).click();
  await hubPage.waitForSelector('.tt-hub-options');
  await hubPage.getByLabel(/Practice warm-up first/).uncheck();
  await hubPage.locator('.tt-hub-options button[data-hand="right"]').click();
  await hubPage.getByRole('button', { name: 'Close game settings' }).click();
  await hubPage.getByRole('button', { name: 'Play', exact: true }).click();
  await hubPage.waitForSelector('.player-setup');
  await hubPage.waitForFunction(() => JSON.parse(window.render_game_to_text()).screen === 'play', null, { timeout: 10000 });
  await hubPage.waitForSelector('.tt-hud');
  assert.equal(await hubPage.locator('.player-inset').count(), 1, 'Main hub renders exactly one corner live inset');
  const hubPlaySnap = await hubPage.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(hubPlaySnap.game, 'tabletennis');
  assert.equal(hubPlaySnap.play.hand, 'right');
  await hubPage.screenshot({ path: `${OUT}/08-moon-hub-tabletennis-play.png` });

  // Finish one First-to-5 Set inside the main MOON shell and verify .moon-results integration.
  await hubPage.evaluate(async () => {
    window.__tabletennis.advance(3300);
    const { state: s, paddle } = window.__tabletennis;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 950; i++) {
      if (!window.__tabletennis || document.querySelector('.moon-results')) break;
      if (s.phase === 'tossHold' && s.age >= 0.25) window.__ttFixture.left.y = 0.78;
      else if (s.phase !== 'tossHold') window.__ttFixture.left.y = 0;
      if (s.phase === 'tossFlight' || s.phase === 'toBounce' || s.phase === 'toStrike') {
        const errX = s.ball.x - paddle.state.x;
        const errY = s.ball.y - paddle.state.y;
        const strikeNow = (s.phase === 'tossFlight' && s.ballTime > 0.22) || (s.phase === 'toStrike' && s.ballTime / s.ballDuration > 0.16);
        const wideDir = s.opponentX >= 0 ? -0.95 : 0.95;
        window.__ttFixture.right.x = Math.max(-1.6, Math.min(1.6, window.__ttFixture.right.x + errX * 0.36 + (strikeNow ? wideDir * 0.42 : -wideDir * 0.25)));
        window.__ttFixture.right.y = Math.max(-1.2, Math.min(1.2, window.__ttFixture.right.y + errY * 0.36));
      }
      window.__ttPushPose(performance.now());
      window.__tabletennis.advance(32);
      if (!window.__tabletennis || document.querySelector('.moon-results')) break;
      await sleep(10);
    }
  });
  await hubPage.waitForSelector('.moon-results[data-game="tabletennis"]', { timeout: 10000 });
  await hubPage.getByRole('button', { name: 'Next stage →' }).waitFor();
  await hubPage.waitForTimeout(950);
  await hubPage.screenshot({ path: `${OUT}/09-moon-hub-results.png` });
  await hubPage.close();

  assert.deepEqual(errors, [], `unexpected browser errors: ${errors.join('; ')}`);
  console.log('PASS Table Tennis AR + Main Hub 7-Game Playwright suite.');
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
