import { Color, Entity, Mesh, Texture } from 'playcanvas';
import { app, color, flat, lit, node, own, ribbon, show, shapes, trailLook, type Scene, type View } from '../../engine.ts';
import { COURT, activeHalfWidth, type TennisState } from './tennis-rules.ts';
import { TENNIS_SURFACES, type TennisSurfaceId } from './tennis-surfaces.ts';

const textureCache = new Map<string, Promise<Texture>>();
const loadTexture = (url: string) => {
  let pending = textureCache.get(url);
  if (!pending) {
    pending = new Promise<Texture>((resolve, reject) =>
      app.assets.loadFromUrl(url, 'texture', (err, asset) =>
        err || !asset ? reject(err ?? Error(`Failed to load ${url}`)) : resolve(asset.resource as Texture),
      ),
    );
    textureCache.set(url, pending);
    pending.catch(() => textureCache.delete(url));
  }
  return pending;
};

export const preloadTennisCourt = (id:TennisSurfaceId)=>loadTexture(TENNIS_SURFACES[id].backdropUrl);

/**
 * Baked Nintendo-style stadium arena (same architecture as Table Tennis V2):
 * camera-anchored painted stadium backplate + crisp 3D perspective court lines +
 * translucent taut net + flowing golden/cyan ball streak + surface bounce puff/ripple.
 */
export async function createTennisArena(
  scene: Scene,
  surfaceId: TennisSurfaceId,
  doubles: boolean,
  view: View,
) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  const s = TENNIS_SURFACES[surfaceId];
  scene.postFx?.(false);
  scene.sky(s.skyBottom);
  scene.ambient(s.sunHex, s.isNight ? 0.68 : 0.85);

  const backdropTex = await loadTexture(s.backdropUrl);
  if (disposed) return null;

  // Camera-anchored full-bleed stadium backplate fills the entire view with zero seams.
  const far = view.far * 0.82;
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
  const backplate = node(scene.camera, backMesh, backMat, [0, tall * 0.13, -far]);
  backplate.setLocalScale(tall * (16 / 9) * 1.28, tall * 1.28, 1);
  backplate.name = 'tennis-stadium-backplate';

  // Directional key + cool fill lights (no shadow passes — keeps tablet/TV locked 60fps).
  const sun = scene.root.findByName('sun') as Entity | null;
  sun?.setEulerAngles(42, -30, 0);
  if (sun?.light) Object.assign(sun.light, { color: color(s.sunHex), intensity: s.sunIntensity, castShadows: false });
  const fill = new Entity('tennis-fill-light');
  fill.addComponent('light', { type: 'directional', color: new Color(0.84, 0.92, 1), intensity: s.isNight ? 0.45 : 0.36, castShadows: false });
  fill.setEulerAngles(26, 150, 0);
  scene.root.addChild(fill);

  // Subtle translucent court playfield mat so Grass/Clay/Night floor texture shines right through!
  const courtW = COURT.doublesHalfW * 2;
  const courtL = COURT.halfLen * 2;
  const playfieldOpacity = surfaceId === 'hard' || surfaceId === 'night' ? 0.9 : 0.24;
  node(scene.root, shapes.floor(courtW, courtL * 0.9), flat(s.courtHex, { opacity: playfieldOpacity, fog: false }), [0, 0.002, 0]);

  if (surfaceId === 'hard' || surfaceId === 'night') {
    for (let i = -3; i <= 3; i += 2) {
      node(scene.root, shapes.floor(courtW, courtL / 8.8), flat(s.stripeHex, { opacity: 0.42, fog: false }), [0, 0.004, (i / 8.8) * courtL * 0.9]);
    }
  }

  // Crisp regulation white court lines (slightly raised & unlit so they pop cleanly from TV distance).
  const lineMat = flat(s.lineHex, { fog: false });
  const line = (x: number, z: number, w: number, d: number) =>
    node(scene.root, shapes.floor(w, d), lineMat, [x, 0.012, z]);
  const lw = 0.11;
  line(0, COURT.nearBaselineZ, courtW + lw, lw * 1.45);
  line(0, COURT.farBaselineZ, courtW + lw, lw * 1.45);
  line(-COURT.doublesHalfW, 0, lw, courtL * 0.9);
  line(COURT.doublesHalfW, 0, lw, courtL * 0.9);
  line(-COURT.singlesHalfW, 0, lw, courtL * 0.9);
  line(COURT.singlesHalfW, 0, lw, courtL * 0.9);
  line(0, COURT.serviceBoxZ, COURT.singlesHalfW * 2, lw);
  line(0, -COURT.serviceBoxZ, COURT.singlesHalfW * 2, lw);
  line(0, 0, lw, COURT.serviceBoxZ * 2);
  line(0, COURT.nearBaselineZ - 0.18, lw, 0.36);
  line(0, COURT.farBaselineZ + 0.18, lw, 0.36);

  // Clean taut net with translucent mesh, woven horizontal straps, bright top tape & metallic posts.
  const netSpan = activeHalfWidth(doubles ? 'coop-doubles' : 'singles') * 2 + 1.5;
  const netMesh = node(
    scene.root,
    shapes.quad(netSpan, COURT.netTopY),
    flat(s.isNight ? '#0f172a' : '#1f2937', { opacity: 0.34, twoSided: true, fog: false }),
    [0, COURT.netTopY * 0.5, COURT.netZ],
  );
  netMesh.name = 'tennis-net';
  for (let row = 1; row <= 4; row++) {
    node(scene.root, shapes.box(netSpan, 0.016, 0.012), flat('#e2e8f0', { opacity: 0.45, fog: false }), [0, (row / 5) * COURT.netTopY, COURT.netZ]);
  }
  node(scene.root, shapes.box(netSpan + 0.12, 0.11, 0.06), lineMat, [0, COURT.netTopY, COURT.netZ]);
  node(scene.root, shapes.box(0.08, COURT.netTopY, 0.06), lineMat, [0, COURT.netTopY * 0.5, COURT.netZ]);
  const postMat = lit('#1e293b', { fog: false });
  for (const side of [-1, 1]) {
    node(scene.root, shapes.cylinder(0.085, COURT.netTopY + 0.2, 12), postMat, [side * (netSpan / 2), COURT.netTopY * 0.5, COURT.netZ]);
    node(scene.root, shapes.sphere(0.105, 10), flat('#f8fafc', { fog: false }), [side * (netSpan / 2), COURT.netTopY + 0.11, COURT.netZ]);
  }

  // Soft glowing yellow tennis ball + crisp ground shadow + flowing golden/cyan streak ribbon!
  const ballMat = lit(s.ballHex, { emissive: s.ballHex, glow: 0.24, fog: false });
  const ballMesh = node(scene.root, shapes.sphere(s.physics.ballRadius, 16), ballMat);
  const ballShadow = node(scene.root, shapes.circle(0.28, 16), flat('#0a0f1c', { opacity: 0.36, fog: false }));
  ballShadow.setLocalEulerAngles(-90, 0, 0);

  const BALL_TRAIL = 10;
  const ballTrail = ribbon(scene.root, BALL_TRAIL, trailLook(s.ballTrailHex));
  const bPts = new Float32Array(BALL_TRAIL * 3);
  let trailOn = false;

  // Pulsing service box / landing target ring on the court.
  const targetRing = node(scene.root, shapes.ring(0.55, 0.72, 28), flat(s.ballTrailHex, { opacity: 0.85, fog: false }));
  targetRing.setLocalEulerAngles(-90, 0, 0);

  // Expanding surface bounce ripple / clay dust puff.
  const bouncePuff = node(scene.root, shapes.ring(0.32, 0.72, 24), flat(s.dustHex, { opacity: 0.88, fog: false }));
  bouncePuff.setLocalEulerAngles(-90, 0, 0);
  show(bouncePuff, false);

  // Expanding racket-ball impact starburst ring (scales with swing power for juicy contact feel!).
  const hitBurst = node(scene.root, shapes.ring(0.18, 0.44, 20), flat('#fffbeb', { opacity: 0.95, twoSided: true, fog: false }));
  const hitCore = node(hitBurst, shapes.circle(0.24, 16), flat(s.ballTrailHex, { opacity: 0.85, twoSided: true, fog: false }));
  show(hitBurst, false);

  // Wii-Sports serve apex timing ring right around the tossed ball (shrinks into bright gold at peak!).
  const serveHaloMat = flat('#e2e8f0', { opacity: 0.88, twoSided: true, fog: false });
  const serveHalo = node(scene.root, shapes.ring(0.32, 0.42, 24), serveHaloMat);
  show(serveHalo, false);

  let puffTimer = 0;
  let burstTimer = 0;
  let burstPower = 0.5;
  let clock = 0;
  let camKick = 0;
  const baseCamPos = [...view.position] as [number, number, number];
  let camX = baseCamPos[0];

  return {
    triggerBounce(x: number, z: number) {
      puffTimer = 0.48;
      bouncePuff.setLocalPosition(x, 0.04, z);
      bouncePuff.setLocalScale(0.35, 0.35, 1);
      show(bouncePuff, true);
    },
    triggerHit(x: number, y: number, z: number, power: number) {
      burstTimer = 0.28;
      burstPower = Math.max(0.25, Math.min(1, power));
      hitBurst.setLocalPosition(x, Math.max(0.65, y), z);
      hitBurst.setLocalScale(0.35, 0.35, 1);
      hitCore.setLocalScale(1, 1, 1);
      show(hitBurst, true);
      camKick = Math.max(camKick, 0.14 + burstPower * 0.36);
    },
    triggerCheer(_duration = 1.4) {
      // Baked stadium crowd stays crisp & zero draw-call cost; future sprite shimmer hook.
    },
    resetTrail() {
      trailOn = false;
      show(ballTrail.entity, false);
      show(hitBurst, false);
      show(serveHalo, false);
      camKick = 0;
      scene.camera.setLocalPosition(baseCamPos[0], baseCamPos[1], baseCamPos[2]);
    },
    update(st: TennisState, dt: number, motionFx: boolean, showGuides: boolean) {
      clock += dt;

      // Subtle dynamic camera sway following hero + micro-kick on crisp contact (disabled under reduced motion).
      if (motionFx) {
        const targetCamX = Math.max(-0.30, Math.min(0.30, st.nearPlayers[0].x * 0.055));
        camX += (targetCamX - camX) * Math.min(1, dt * 4.5);
        camKick = Math.max(0, camKick - dt * 2.4);
        const kickZ = -camKick * 0.38;
        const shakeY = camKick > 0.05 ? Math.sin(clock * 60) * camKick * 0.08 : 0;
        scene.camera.setLocalPosition(camX, baseCamPos[1] + shakeY, baseCamPos[2] + kickZ);
      }

      show(ballMesh, st.ballVisible);
      show(ballShadow, st.ballVisible);
      if (st.ballVisible) {
        ballMesh.setLocalPosition(st.ball.x, Math.max(s.physics.ballRadius, st.ball.y), st.ball.z);
        ballShadow.setLocalPosition(st.ball.x, 0.025, st.ball.z);
        const sc = Math.max(0.45, 1.15 - Math.max(0, st.ball.y) * 0.14);
        ballShadow.setLocalScale(sc, sc, 1);
      }

      // Shrinking serve timing halo around the tossed ball (blazes gold at sweet spot!).
      const showHalo = (st.phase === 'tossFlight' || st.contactReady) && st.ballVisible;
      show(serveHalo, showHalo);
      if (showHalo) {
        serveHalo.setLocalPosition(st.ball.x, st.ball.y, st.ball.z + 0.06);
        const ringScale = st.contactReady ? 1.15 : st.serveQuality === 'perfect' ? 1.0 + Math.sin(clock * 22) * 0.08 : 2.1 - st.serveTiming * 1.05;
        serveHalo.setLocalScale(ringScale, ringScale, 1);
        serveHaloMat.diffuse = (st.contactReady || st.serveQuality === 'perfect') ? color('#fde047') : color('#e2e8f0');
        serveHaloMat.emissive = (st.contactReady || st.serveQuality === 'perfect') ? color('#fde047') : color('#94a3b8');
        serveHaloMat.update();
      }

      // Power-scaled flowing ball motion streak (reset on teleport jumps so resets never slash across court).
      if (show(ballTrail.entity, motionFx && st.ballVisible && (st.phase === 'toOpponent' || st.phase === 'toBounce' || st.phase === 'toStrike'))) {
        const jumped = trailOn && Math.hypot(st.ball.x - bPts[0], st.ball.y - bPts[1], st.ball.z - bPts[2]) > 4.5;
        if (!trailOn || jumped) {
          for (let k = 0; k < BALL_TRAIL; k++) bPts.set([st.ball.x, st.ball.y, st.ball.z], k * 3);
          trailOn = true;
        } else {
          bPts.copyWithin(3, 0, (BALL_TRAIL - 1) * 3);
          bPts.set([st.ball.x, st.ball.y, st.ball.z], 0);
        }
        const pos = ballTrail.positions;
        const baseW = st.lastShot === 'power' || st.lastShot === 'smash' ? 0.15 : 0.065 + (st.lastShotPower ?? 0.4) * 0.075;
        for (let k = 0; k < BALL_TRAIL; k++) {
          const w = (1 - k / BALL_TRAIL) * baseW;
          pos.set([bPts[k * 3], bPts[k * 3 + 1] - w, bPts[k * 3 + 2], bPts[k * 3], bPts[k * 3 + 1] + w, bPts[k * 3 + 2]], k * 6);
        }
        ballTrail.commit();
      } else {
        trailOn = false;
      }

      // Show landing ring on BOTH serve/incoming AND right after player hits so aim direction is unmistakable!
      const guideVisible = showGuides && (st.phase === 'serveHold' || st.phase === 'toBounce' || st.phase === 'toStrike' || st.phase === 'toOpponent');
      show(targetRing, guideVisible);
      if (guideVisible) {
        const mark = st.receiveMark && st.legalLanding ? st.receiveMark : null;
        targetRing.setLocalPosition(mark?.x??st.targetX, 0.03, mark?.z??st.targetZ);
        const pulse = (st.phase === 'toOpponent' ? 0.78 : 0.92) + Math.sin(clock * 7) * 0.08;
        targetRing.setLocalScale(pulse, pulse, 1);
      }

      if (puffTimer > 0) {
        puffTimer = Math.max(0, puffTimer - dt);
        const progress = 1 - puffTimer / 0.48;
        const scale = 0.35 + progress * 1.65;
        bouncePuff.setLocalScale(scale, scale, 1);
        if (puffTimer <= 0) show(bouncePuff, false);
      }

      if (burstTimer > 0) {
        burstTimer = Math.max(0, burstTimer - dt);
        const progress = 1 - burstTimer / 0.28;
        const maxS = 0.95 + burstPower * 0.85;
        const sNow = 0.35 + progress * maxS;
        hitBurst.setLocalScale(sNow, sNow, 1);
        hitCore.setLocalScale(Math.max(0.1, 1 - progress), Math.max(0.1, 1 - progress), 1);
        if (burstTimer <= 0) show(hitBurst, false);
      }
    },
  };
}
