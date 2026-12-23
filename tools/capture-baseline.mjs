import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const { chromium } = await import(
  process.env.AR_PLAYWRIGHT_MODULE || '/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright/index.mjs'
);

const PORT = 4211;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('output/benchmarks/baseline');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Measure production bundle sizes
const assetsDir = path.resolve('dist/assets');
const bundles = fs.existsSync(assetsDir)
  ? fs
      .readdirSync(assetsDir)
      .filter((f) => f.endsWith('.js'))
      .map((f) => ({ file: f, bytes: fs.statSync(path.join(assetsDir, f)).size }))
      .sort((a, b) => b.bytes - a.bytes)
  : [];

const totalJsBytes = bundles.reduce((sum, b) => sum + b.bytes, 0);
const keyBundles = bundles.filter((b) => /^(engine|jacks|tabletennis|main|stage|vision_bundle)-/.test(b.file));

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});

const waitForServer = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(BASE_URL);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server failed to start');
};

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});

const errors = [];

const installStubs = async (page) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('romp.v1')) {
      localStorage.setItem(
        'romp.v1',
        JSON.stringify({
          profiles: ['Player 1', 'Player 2'],
          sessions: [1, 2, 3, 4].map((stage) => ({
            t: Date.now(),
            who: 'Player 1',
            game: 'jacks',
            variant: '',
            stage,
            score: 300,
            points: 0,
            stars: 3,
            xp: 0,
          })),
        }),
      );
    }
    Object.defineProperty(globalThis, 'MediaStreamTrackProcessor', { value: undefined, configurable: true });
    Element.prototype.requestFullscreen = () => Promise.resolve();
    const Native = window.Worker;
    window.__testWorkers = [];
    window.Worker = class extends Native {
      constructor(...args) {
        super(...args);
        window.__testWorkers.push(this);
      }
    };
  });
  await page.route('**/report', (route) => route.fulfill({ status: 204, body: '' }));
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    const txt = m.text();
    if (
      m.type() === 'error' &&
      txt !== 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.' &&
      !txt.includes('A VideoFrame was garbage collected without being closed.')
    ) {
      errors.push(`console.error: ${txt}`);
    }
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
        [0, 0.5, 0.15],
        [11, 0.42, 0.3],
        [12, 0.58, 0.3],
        [13, 0.35, 0.4],
        [14, 0.65, 0.4],
        [15, 0.32, 0.48],
        [16, 0.68, 0.48],
        [23, 0.44, 0.55],
        [24, 0.56, 0.55],
      ]) {
        b[j] = [x, y, 1];
      }
      const pl = pose.players[0];
      pl.present = true;
      pl.body = b;
      pl.frame = { x: 0.5 * (16 / 9), y: 0.3, sw: 0.28, aspect: 16 / 9 };
      pl.rig = b.map((q) => [(q[0] - 0.5) * 4, (0.3 - q[1]) * 4, 1, 0, 0]);
      pl.steer = Math.sin(now / 700) * 0.4;
      for (let h = 0; h < 2; h++) {
        Object.assign(pl.hands[h], {
          x: (h ? 0.35 : -0.35) + Math.sin(now / 450 + h) * 0.2,
          y: Math.sin(now / 500 + h) * 0.25,
          vx: Math.cos(now / 450 + h) * 0.5,
          vy: Math.cos(now / 500 + h) * 0.5,
          seen: true,
          t: now,
        });
      }
      pose.trackingSeen[0] = now;
      if (pose.poseSamples?.[0]) {
        pose.poseSamples[0] = { sequence: ++window.__poseSeq, capturedAt: now, receivedAt: now };
      }
    };
    window.__pushPose();
    window.__benchTimer = setInterval(window.__pushPose, 33);
  });
};

const summarizeFrames = (dts) => {
  if (!dts.length) return null;
  const s = [...dts].sort((a, b) => a - b);
  const at = (q) => +s[Math.floor((s.length - 1) * q)].toFixed(1);
  return {
    frames: s.length,
    p50: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    worst: at(1),
    over34ms: s.filter((v) => v > 34).length,
    over34Pct: +((s.filter((v) => v > 34).length / s.length) * 100).toFixed(1),
  };
};

const sampleScenePerf = async (page, ms = 5000) => {
  return page.evaluate(
    (dur) =>
      new Promise((resolve) => {
        const dts = [];
        let last = performance.now();
        const start = last;
        const step = (now) => {
          dts.push(now - last);
          last = now;
          if (now - start >= dur) {
            const pc = window.__pc;
            const diag = window.__romp?.trackerDiagnostics?.() ?? null;
            const drawCalls = pc?.stats?.drawCalls?.total ?? pc?._stats?.drawCalls?.total ?? null;
            resolve({
              dts: dts.slice(1),
              drawCalls,
              renderWidth: pc?.graphicsDevice?.width ?? null,
              renderHeight: pc?.graphicsDevice?.height ?? null,
              diag,
            });
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    ms,
  );
};

try {
  await waitForServer();

  // Benchmark 1: Jack Attack Stage 2 Pro (Wave 1 active)
  const jaPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  await installStubs(jaPage);
  await jaPage.goto(`${BASE_URL}/`);
  await jaPage.waitForLoadState('networkidle');
  await jaPage.getByRole('button', { name: 'Start', exact: true }).click();
  await jaPage.getByRole('button', { name: /Tracking/ }).waitFor({ timeout: 60000 });
  await installPoseLoop(jaPage);
  await jaPage.getByRole('button', { name: /Jack Attack/ }).first().click();
  await jaPage.locator('.node').nth(1).click();
  await jaPage.getByRole('button', { name: 'Game settings' }).click();
  await jaPage.getByRole('button', { name: 'Pro', exact: true }).click();
  await jaPage.getByRole('button', { name: 'Close game settings', exact: true }).click();
  await jaPage.getByRole('button', { name: 'Play', exact: true }).click();
  await jaPage.getByRole('button', { name: 'Start game', exact: true }).click();
  await jaPage.waitForFunction(() => window.__jacks?.snapshot().time > 0);
  const jaRaw = await sampleScenePerf(jaPage, 4500);
  const jaSummary = {
    scene: 'Jack Attack · Stage 2 Pro (1440x900)',
    ...summarizeFrames(jaRaw.dts),
    drawCalls: jaRaw.drawCalls,
    renderSize: [jaRaw.renderWidth, jaRaw.renderHeight],
    trackerStatus: jaRaw.diag?.status ?? null,
  };
  await jaPage.screenshot({ path: path.join(OUT_DIR, 'jack-attack-baseline.png') });
  await jaPage.close();

  // Benchmark 2: Table Tennis Stage 2 (vs Momo)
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
  await ttPage.waitForSelector('.tt-hud', { timeout: 15000 });
  await ttPage.waitForFunction(() => window.__tabletennis?.snapshot().time > 0);
  const ttRaw = await sampleScenePerf(ttPage, 4500);
  const ttSummary = {
    scene: 'Table Tennis · Stage 2 (1440x900)',
    ...summarizeFrames(ttRaw.dts),
    drawCalls: ttRaw.drawCalls,
    renderSize: [ttRaw.renderWidth, ttRaw.renderHeight],
    trackerStatus: ttRaw.diag?.status ?? null,
  };
  await ttPage.screenshot({ path: path.join(OUT_DIR, 'table-tennis-baseline.png') });
  await ttPage.close();

  assert.deepEqual(errors, [], `Console/page errors: ${errors.join('; ')}`);

  const report = {
    capturedAt: new Date().toISOString(),
    environment: 'Headless Chromium + SwiftShader (deterministic regression baseline)',
    totalJsBytes,
    keyBundles,
    scenes: {
      jackAttack: jaSummary,
      tableTennis: ttSummary,
    },
    errors,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'baseline.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
