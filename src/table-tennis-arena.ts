import { Color, Entity, Mesh, Texture } from 'playcanvas';
import { app, color, fade, flat, lit, node, own, ribbon, shapes, show, tint, trailLook, type Scene, type View } from './engine.ts';
import { bursts } from './kit.ts';
import { TABLE, tableTennisRingScale, type TableTennisState } from './table-tennis-rules.ts';
import { tableTennisStage } from './table-tennis-stages.ts';

const stadiumTextures = new Map<string, Promise<Texture>>();
const loadTexture = (url: string) => {
  let pending = stadiumTextures.get(url);
  if (!pending) {
    pending = new Promise<Texture>((resolve, reject) =>
      app.assets.loadFromUrl(url, 'texture', (err, asset) => (err || !asset ? reject(err) : resolve(asset.resource as Texture))),
    );
    stadiumTextures.set(url, pending);
    pending.catch(() => stadiumTextures.delete(url));
  }
  return pending;
};

const stageBackdropUrl = (stage: number) =>
  stage >= 4
    ? '/assets/moon/tabletennis/arena-finals-v1.jpg'
    : stage === 3
      ? '/assets/moon/jab/pavilion.webp'
      : '/assets/moon/tabletennis/arena-day-v1.jpg';

export async function tableTennisArena(scene: Scene, stage: number, view: View) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });
  const setting = tableTennisStage(stage);
  const art = stageBackdropUrl(stage);
  const backdropTex = await loadTexture(art);
  if (disposed) return null;

  scene.sky(setting.sky);
  scene.ambient(setting.ambient, 0.78);

  // Camera-anchored baked stadium backplate fills the tilted perspective frustum cleanly with no edge seams.
  const far = view.far * 0.85;
  const tall = 2 * far * Math.tan((view.fov * Math.PI) / 360);
  const backMesh = own(new Mesh(app.graphicsDevice));
  backMesh.setPositions([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
  backMesh.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  backMesh.setUvs(0, [0, 1, 1, 1, 1, 0, 0, 0]);
  backMesh.setIndices([0, 1, 2, 0, 2, 3]);
  backMesh.update();
  const backMat = flat('#ffffff', { fog: false });
  backMat.depthWrite = false;
  backMat.emissiveMap = backdropTex;
  backMat.update();
  const backplate = node(scene.camera, backMesh, backMat, [0, 0, -far]);
  backplate.setLocalScale(tall * (16 / 9) * 1.06, tall * 1.06, 1);
  backplate.name = 'table-tennis-stadium-backplate';

  // Directional lights without real-time PCF5 shadow passes to preserve tablet frame budgets.
  const sun = scene.root.findByName('sun') as Entity | null;
  sun?.setEulerAngles(40, -28, 0);
  if (sun?.light) Object.assign(sun.light, { color: color(setting.sun), intensity: setting.power, castShadows: false });
  const fill = new Entity('table-tennis-fill');
  fill.addComponent('light', { type: 'directional', color: new Color(0.82, 0.92, 1), intensity: 0.38, castShadows: false });
  fill.setEulerAngles(28, 150, 0);
  scene.root.addChild(fill);

  // Soft ground contact shadows under the table so it rests naturally on the baked indoor hall floor.
  const floorShadowMat = flat('#0b1630', { opacity: 0.28, fog: false });
  const centerZ = (TABLE.nearZ + TABLE.farZ) / 2;
  const underShadow = node(scene.root, shapes.circle(3.1, 32), floorShadowMat, [0, -3.348, centerZ]);
  underShadow.setLocalEulerAngles(-90, 0, 0);
  underShadow.setLocalScale(0.95, 1.55, 1);
  underShadow.name = 'table-tennis-floor-shadow';

  // 3D Ping-Pong Table
  const depth = TABLE.nearZ - TABLE.farZ;
  const tableMat = lit('#145b9c', { fog: false });
  const rimMat = lit('#0c1e36', { fog: false });
  const lineMat = flat('#ffffff', { fog: false });
  const postMat = lit('#1b2e4b', { fog: false });
  const netMat = flat('#e0f2fe', { opacity: 0.52, twoSided: true, fog: false });

  const tableRoot = node(scene.root);
  tableRoot.name = 'table-tennis-table';
  const top = node(tableRoot, shapes.box(TABLE.halfW * 2, 0.14, depth), tableMat, [0, TABLE.topY - 0.07, centerZ]);
  top.name = 'table-tennis-surface';
  node(tableRoot, shapes.box(TABLE.halfW * 2 + 0.12, 0.24, depth + 0.12), rimMat, [0, TABLE.topY - 0.2, centerZ]);

  // White court lines (sidelines, baselines, center service stripe)
  for (const side of [-1, 1]) {
    node(tableRoot, shapes.box(0.055, 0.012, depth), lineMat, [side * (TABLE.halfW - 0.028), TABLE.topY + 0.004, centerZ]);
    node(tableRoot, shapes.box(0.16, 1.65, 0.16), postMat, [side * (TABLE.halfW - 0.35), TABLE.topY - 0.96, TABLE.nearZ - 0.55]);
    node(tableRoot, shapes.box(0.16, 1.65, 0.16), postMat, [side * (TABLE.halfW - 0.35), TABLE.topY - 0.96, TABLE.farZ + 0.55]);
  }
  node(tableRoot, shapes.box(TABLE.halfW * 2, 0.012, 0.055), lineMat, [0, TABLE.topY + 0.004, TABLE.nearZ - 0.028]);
  node(tableRoot, shapes.box(TABLE.halfW * 2, 0.012, 0.055), lineMat, [0, TABLE.topY + 0.004, TABLE.farZ + 0.028]);
  node(tableRoot, shapes.box(0.036, 0.012, depth), lineMat, [0, TABLE.topY + 0.004, centerZ]);

  // Net & clamp posts
  const netW = TABLE.halfW * 2 + 0.36;
  const netMesh = node(tableRoot, shapes.quad(netW, TABLE.netH), netMat, [0, TABLE.topY + TABLE.netH / 2, TABLE.netZ]);
  netMesh.name = 'table-tennis-net';
  const netTapeMat = flat('#ffffff', { fog: false });
  const netTape = node(tableRoot, shapes.box(netW + 0.06, 0.045, 0.03), netTapeMat, [0, TABLE.topY + TABLE.netH, TABLE.netZ]);
  for (const side of [-1, 1]) {
    node(tableRoot, shapes.cylinder(0.045, TABLE.netH + 0.12, 16), postMat, [side * (netW / 2), TABLE.topY + TABLE.netH / 2, TABLE.netZ]);
  }

  // Ball, projected table contact shadow, bounce landing rings, corner bonus target & pooled bursts
  const ballMat = lit('#ffa53b', { emissive: '#ff8a1f', glow: 0.35, fog: false });
  const ball = node(scene.root, shapes.sphere(TABLE.ballRadius, 24), ballMat);
  ball.name = 'table-tennis-ball';

  const shadowMat = flat('#0a2230', { opacity: 0.42, fog: false });
  const ballShadow = node(scene.root, shapes.circle(0.19, 20), shadowMat);
  ballShadow.setLocalEulerAngles(-90, 0, 0);

  const ringOuter = node(scene.root, shapes.ring(0.84, 0.9, 48), flat('#fff9e2', { opacity: 0.92, fog: false }));
  ringOuter.setLocalEulerAngles(-90, 0, 0);
  const ringInner = node(scene.root, shapes.ring(0.7, 0.78, 48), flat('#38bdf8', { opacity: 0.92, fog: false }));
  ringInner.setLocalEulerAngles(-90, 0, 0);

  const ripple = node(scene.root, shapes.ring(0.82, 0.94, 48), flat('#fff6d6', { opacity: 0.85, fog: false }));
  ripple.setLocalEulerAngles(-90, 0, 0);
  ripple.enabled = false;

  const targetRing = node(scene.root, shapes.ring(0.55, 0.72, 48), flat('#ffda66', { opacity: 0.88, fog: false }));
  targetRing.setLocalEulerAngles(-90, 0, 0);
  targetRing.enabled = false;
  targetRing.name = 'table-tennis-target-zone';

  // Glowing palm cradle ring underneath ball while held/tossed by off-hand during serve.
  const tossHalo = node(scene.root, shapes.ring(0.26, 0.36, 36), flat('#ffd23f', { opacity: 0.92, fog: false }));
  tossHalo.setLocalEulerAngles(-90, 0, 0);
  tossHalo.enabled = false;
  tossHalo.name = 'table-tennis-toss-halo';

  const TRAIL = 10;
  const ballTrail = ribbon(scene.root, TRAIL, trailLook('#ffcf70'));
  ballTrail.entity.name = 'table-tennis-ball-trail';
  const trailPts = new Float32Array(TRAIL * 3);
  let trailPrimed = false;
  let rippleAge = -1;
  let rippleX = 0;
  let rippleZ = -3;

  const sparks = bursts(scene.root);
  let lastBallHex = '';
  let lastTrailHex = '';
  let lastRingHex = '';
  let lastTapeHex = '';

  return {
    art,
    ball,
    triggerBounceRipple(x: number, z: number) {
      rippleAge = 0;
      rippleX = x;
      rippleZ = z;
    },
    burst(x: number, y: number, z: number, hex: string, count = 16, speed = 5.5) {
      sparks.burst(x, y, z, hex, count, speed);
    },
    clearBursts() {
      sparks.clear();
    },
    update(s: TableTennisState, dt: number, motion: boolean, showCircles: boolean) {
      const ballActive = ['tossHold', 'tossFlight', 'toBounce', 'toStrike', 'toOpponent'].includes(s.phase);
      show(ball, ballActive);
      if (ballActive) {
        ball.setLocalPosition(s.ball.x, s.ball.y, s.ball.z);
        const golden = s.powerShotInFlight || s.phase === 'tossHold' || s.phase === 'tossFlight' || (s.lob && s.phase !== 'toOpponent');
        const ballHex = golden ? '#ffd84d' : '#ffa53b';
        if (ballHex !== lastBallHex) {
          lastBallHex = ballHex;
          tint(ball, ballHex, 'diffuse');
        }
        const tHex = s.powerShotInFlight ? '#ffd23f' : '#ffcf70';
        if (tHex !== lastTrailHex) {
          lastTrailHex = tHex;
          tint(ballTrail.entity, tHex);
        }
      }

      const showTossHalo = s.phase === 'tossHold' || s.phase === 'tossFlight';
      show(tossHalo, showTossHalo);
      if (showTossHalo) {
        const pulse = motion ? 1 + 0.12 * Math.sin(s.age * 7) : 1;
        const haloY = s.phase === 'tossHold' ? s.ball.y - 0.15 : TABLE.topY + 0.015;
        const haloZ = s.phase === 'tossHold' ? s.ball.z : TABLE.nearZ - 0.12;
        tossHalo.setLocalPosition(s.ball.x, haloY, haloZ);
        tossHalo.setLocalScale(pulse, pulse, 1);
      }

      const onTableBounds =
        ballActive &&
        s.ball.x >= -TABLE.halfW - 0.3 &&
        s.ball.x <= TABLE.halfW + 0.3 &&
        s.ball.z >= TABLE.farZ - 0.3 &&
        s.ball.z <= TABLE.nearZ + 0.3;
      show(ballShadow, onTableBounds);
      if (onTableBounds) {
        const height = Math.max(0, s.ball.y - TABLE.topY);
        const shadeScale = 1 + height * 0.22;
        ballShadow.setLocalPosition(s.ball.x, TABLE.topY + 0.011, s.ball.z);
        ballShadow.setLocalScale(shadeScale, shadeScale, 1);
        fade(ballShadow, Math.max(0.08, 0.45 - height * 0.14));
      }

      const showRing = showCircles && (s.phase === 'windup' || s.phase === 'toBounce');
      show(ringOuter, showRing);
      show(ringInner, showRing);
      if (showRing) {
        const u = s.phase === 'windup' ? 0 : Math.min(1, s.ballTime / Math.max(0.01, s.ballDuration));
        const r = tableTennisRingScale(s.bounceX, u);
        ringOuter.setLocalPosition(s.bounceX, TABLE.topY + 0.014, s.bounceZ);
        ringInner.setLocalPosition(s.bounceX, TABLE.topY + 0.016, s.bounceZ);
        ringOuter.setLocalScale(r, r, 1);
        ringInner.setLocalScale(r * (0.28 + 0.72 * u), r * (0.28 + 0.72 * u), 1);
        const rHex = s.lob ? '#ffd84d' : '#38bdf8';
        if (rHex !== lastRingHex) {
          lastRingHex = rHex;
          tint(ringInner, rHex);
        }
      }

      const showTarget = s.targetZone !== null && ['toBounce', 'toStrike', 'toOpponent'].includes(s.phase);
      show(targetRing, showTarget);
      if (showTarget && s.targetZone !== null) {
        const pulse = motion ? 1 + 0.08 * Math.sin(s.age * 7) : 1;
        targetRing.setLocalPosition(s.targetZone, TABLE.topY + 0.015, TABLE.farZ + 1.6);
        targetRing.setLocalScale(pulse, pulse, 1);
      }

      if (rippleAge >= 0) {
        rippleAge += dt;
        const done = rippleAge >= 0.35;
        if (done) rippleAge = -1;
        if (show(ripple, !done && motion)) {
          const u = rippleAge / 0.35;
          const sc = 0.25 + u * 0.85;
          ripple.setLocalPosition(rippleX, TABLE.topY + 0.017, rippleZ);
          ripple.setLocalScale(sc, sc, 1);
          fade(ripple, (1 - u) * 0.8);
        }
      } else {
        show(ripple, false);
      }

      if (show(ballTrail.entity, ballActive && motion)) {
        if (!trailPrimed) {
          for (let k = 0; k < TRAIL; k++) trailPts.set([s.ball.x, s.ball.y, s.ball.z], k * 3);
          trailPrimed = true;
        } else {
          trailPts.copyWithin(3, 0, (TRAIL - 1) * 3);
          trailPts.set([s.ball.x, s.ball.y, s.ball.z], 0);
        }
        const pos = ballTrail.positions;
        for (let k = 0; k < TRAIL; k++) {
          const w = (1 - k / TRAIL) * 0.075;
          const x = trailPts[k * 3];
          const y = trailPts[k * 3 + 1];
          const z = trailPts[k * 3 + 2];
          pos.set([x - w, y, z, x + w, y, z], k * 6);
        }
        ballTrail.commit();
      } else {
        trailPrimed = false;
      }

      if (s.netShudder > 0 && motion) {
        const wobble = Math.sin(s.age * 52) * 0.08 * s.netShudder;
        netMesh.setLocalPosition(0, TABLE.topY + TABLE.netH / 2, TABLE.netZ + wobble);
        netTape.setLocalPosition(0, TABLE.topY + TABLE.netH, TABLE.netZ + wobble);
        if (lastTapeHex !== '#fb7185') {
          lastTapeHex = '#fb7185';
          tint(netTape, '#fb7185');
        }
      } else {
        netMesh.setLocalPosition(0, TABLE.topY + TABLE.netH / 2, TABLE.netZ);
        netTape.setLocalPosition(0, TABLE.topY + TABLE.netH, TABLE.netZ);
        if (lastTapeHex !== '#ffffff') {
          lastTapeHex = '#ffffff';
          tint(netTape, '#ffffff');
        }
      }

      sparks.update(dt);
    },
  };
}
