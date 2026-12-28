export const installStubs = async (page) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.resolve();
    localStorage.setItem('romp.model', 'lite');
    localStorage.setItem('moon.tabletennis.settings.v1', JSON.stringify({ hand: 'right', pace: 'pro' }));
    Object.defineProperty(globalThis, 'MediaStreamTrackProcessor', { value: undefined, configurable: true });

    const fx = {
      present: true,
      bodyShiftX: 0,
      racket: { visible: true, x: .5, y: .45, color: '#dc2332', rx: 60, ry: 72 },
      left: { x: -0.45, y: 0, seen: true, raised: false },
      right: { x: 0.45, y: 0, seen: true, raised: false },
    };
    window.__ttFixture = fx;

    const buildLandmarks = () => {
      if (!fx.present) return [];
      const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
      const put = (j, mx, y, v = 1) => {
        lm[j] = { x: 1 - mx - (fx.bodyShiftX || 0), y, z: 0, visibility: v };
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

      for (const [wrist,pinky,index,thumb] of [[15,17,19,21],[16,18,20,22]]) {
        lm[pinky]={...lm[wrist]};lm[index]={...lm[wrist]};lm[thumb]={...lm[wrist]};
      }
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
      if (fx.racket.visible) {
        ctx.fillStyle = fx.racket.color;
        ctx.beginPath(); ctx.ellipse(fx.racket.x * 1280, fx.racket.y * 720, fx.racket.rx, fx.racket.ry, 0, 0, Math.PI * 2); ctx.fill();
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

export const installPoseFixture = async (page) => {
  await page.waitForFunction(() => window.__testWorkers && window.__testWorkers.length > 0);
  await page.evaluate(() => window.__ttPushPose());
};
