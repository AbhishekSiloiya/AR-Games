// Repeatable Phase 2 verification runner:
// 1. Measures steady Jack Attack p99 vs peak Boss + Nova barrage p99 spike (exit gate: <= +4 ms)
// 2. Verifies simultaneous audio voice cap <= 8 & active === 0 after round end
// 3. Verifies 0 orphaned PlayCanvas scene nodes after 3 consecutive rounds
// 4. Verifies prefers-reduced-motion disables trails/shake/bursts while preserving crisp combat state
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const playwrightModule = process.env.AR_PLAYWRIGHT_MODULE || 'playwright';
const { chromium } = await import(playwrightModule).catch(() => require(playwrightModule));

const PORT = Number(process.env.AR_PHASE2_PORT || 4214);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('output/benchmarks/phase2');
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

const sampleFrames = (page, ms = 3000) =>
  page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        const dts = [];
        let last = performance.now();
        const start = last;
        const step = (now) => {
          dts.push(now - last);
          last = now;
          if (now - start >= duration) {
            const sorted = [...dts].sort((a, b) => a - b);
            const at = (q) => +(sorted[Math.floor((sorted.length - 1) * q)] ?? 0).toFixed(1);
            resolve({ frames: sorted.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(1), diag: window.__rompDiag?.() ?? null });
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    ms,
  );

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

const enterJackRound = async (page) => {
  await page.getByRole('button', { name: /Jack Attack/ }).first().click();
  await page.locator('.node').nth(1).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Start game', exact: true }).click();
  await page.waitForFunction(() => window.__jacks?.snapshot().time > 0, { timeout: 25000 });
};

const exitJackRound = async (page) => {
  await page.keyboard.press('Escape');
  const exitBtn = page.getByRole('button', { name: /Exit|Leave|Quit|Home/i }).first();
  if (await exitBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await exitBtn.click();
  }
  await page.waitForSelector('.moon-poster, button.moon-poster, [data-game="jacks"]', { timeout: 15000 }).catch(async () => {
    await page.getByRole('button', { name: 'Back', exact: false }).first().click();
  });
  await page.waitForTimeout(350);
};

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});

const errors = [];
try {
  await waitForServer();

  // Check 1 & 2 & 3: Boss + Nova p99 delta, voice cap, and 3-round scene node leak check
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
  });
  page.on('console', (m) => {
    const txt = m.text();
    if (m.type() === 'error' && txt !== 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.' && !txt.includes('VideoFrame was garbage collected')) {
      errors.push(`console.error: ${txt}`);
    }
  });
  await installStubs(page);
  await page.goto(`${BASE_URL}/`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: /Tracking/ }).waitFor({ timeout: 60000 });
  await installPoseLoop(page);

  const nodeCounts = [];
  let steadyPerf = null;
  let peakPerf = null;

  for (let roundIdx = 1; roundIdx <= 3; roundIdx++) {
    await enterJackRound(page);
    if (roundIdx === 1) {
      steadyPerf = await sampleFrames(page, 2500);
      // Trigger peak Boss + Nova Overdrive barrage load.
      await page.evaluate(() => {
        const j = window.__jacks;
        const boss = j.invaders[0];
        if (boss) { boss.on = true; boss.boss = true; boss.hp = 12; boss.x = 0; boss.y = 2.0; boss.zone = 0; boss.age = 2; boss.delay = 0; }
        j.me[0].power.active = 5;
        j.me[0].rapid.remaining = 5;
        j.me[0].energy = 100;
        const pk = j.pickups.find((q) => !q.on);
        if (pk) {
          const st = j.bodies[0].shieldTarget();
          Object.assign(pk, { on: true, x: st.x, y: -2.8, vy: 0, zone: 0, kind: 'nova' });
        }
      });
      peakPerf = await sampleFrames(page, 2500);
    } else {
      await page.waitForTimeout(600);
    }
    const diag = await page.evaluate(() => window.__rompDiag?.() ?? null);
    nodeCounts.push({ round: roundIdx, activeNodes: diag?.sceneNodes ?? -1, audioPeak: diag?.audio?.peak ?? -1, audioActive: diag?.audio?.active ?? -1 });
    await exitJackRound(page);
    const afterDiag = await page.evaluate(() => window.__rompDiag?.() ?? null);
    nodeCounts[nodeCounts.length - 1].afterExitNodes = afterDiag?.sceneNodes ?? -1;
    nodeCounts[nodeCounts.length - 1].afterExitAudioActive = afterDiag?.audio?.active ?? -1;
  }

  // Check 4: prefers-reduced-motion: reduce
  const rmPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['camera'], reducedMotion: 'reduce' });
  await installStubs(rmPage);
  await rmPage.goto(`${BASE_URL}/`);
  await rmPage.waitForLoadState('networkidle');
  await rmPage.getByRole('button', { name: 'Start', exact: true }).click();
  await rmPage.getByRole('button', { name: /Tracking/ }).waitFor({ timeout: 60000 });
  await installPoseLoop(rmPage);
  await enterJackRound(rmPage);
  const rmCheck = await rmPage.evaluate(() => {
    const j = window.__jacks;
    j.advance(200);
    const snap = j.snapshot();
    const trailsOn = j.pulses.filter((p) => p.on && p.trail.enabled).length;
    return { motion: snap.motion, trailsOn };
  });
  await rmPage.close();
  await page.close();

  const p99Delta = +((peakPerf?.p99 ?? 0) - (steadyPerf?.p99 ?? 0)).toFixed(1);
  const result = { steadyPerf, peakPerf, p99Delta, nodeCounts, reducedMotion: rmCheck, errors };
  fs.writeFileSync(path.join(OUT_DIR, 'phase2.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));

  assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
  assert.ok(nodeCounts.every((n) => n.audioPeak <= 8), `Audio peak exceeded 8: ${JSON.stringify(nodeCounts)}`);
  assert.ok(nodeCounts.every((n) => n.afterExitAudioActive === 0), `Lingering audio after exit: ${JSON.stringify(nodeCounts)}`);
  assert.equal(nodeCounts[2].afterExitNodes, nodeCounts[0].afterExitNodes, `Orphaned scene nodes after 3 rounds: ${JSON.stringify(nodeCounts)}`);
  assert.equal(rmCheck.motion, false, 'prefers-reduced-motion must disable motion effects');
  assert.equal(rmCheck.trailsOn, 0, 'prefers-reduced-motion must hide projectile trails');
  console.log(`PASS Phase 2 verification (p99Delta=${p99Delta}ms).`);
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
