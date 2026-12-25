import { Color, Entity } from 'playcanvas';
import { flat, lit, node, ribbon, show, shapes, trailLook, type Scene } from '../../engine.ts';
import { COURT, activeHalfWidth, type TennisState } from './tennis-rules.ts';
import { TENNIS_SURFACES, type TennisSurfaceId } from './tennis-surfaces.ts';

/**
 * Builds the 4 vibrant Wii-Sports-style Lawn Tennis stadium arenas (Grass, Red Clay, Blue Hard, Night Finals)
 * with crowd stands, clubhouse/floodlights, crisp court lines, ball motion streak, and bounce ripple/dust.
 */
export function createTennisArena(scene: Scene, surfaceId: TennisSurfaceId, doubles: boolean) {
  const s = TENNIS_SURFACES[surfaceId];
  // Disable heavy 5-pass full-screen bloom so TV/tablet pacing stays locked and bright.
  scene.postFx?.(false);

  // Sky dome backdrop & soft daylight/night fog.
  scene.sky(s.skyBottom);
  scene.fog(s.fogHex, 28, 86);
  scene.ambient(s.sunHex, s.ambientIntensity);
  const sky = node(scene.root, shapes.sphere(82, 16), flat(s.skyTop, { twoSided: true, fog: false }));
  sky.setLocalPosition(0, 6, -4);
  const horizonBand = node(scene.root, shapes.cylinder(78, 22, 24), flat(s.skyBottom, { twoSided: true, fog: false }), [0, 3, -4]);
  horizonBand.name = 'horizon-band';

  const apronMat = lit(s.apronHex);
  const courtMat = lit(s.courtHex);
  const stripeMat = lit(s.stripeHex);
  const lineMat = flat(s.lineHex, { fog: false });
  const wallMat = lit(s.wallHex);
  const wallAccentMat = lit(s.wallAccentHex, s.isNight ? { emissive: s.wallAccentHex, glow: 0.45 } : undefined);
  const standMat = lit(s.standHex);

  // Wide outer apron & inner court surface.
  node(scene.root, shapes.floor(42, 46), apronMat, [0, -0.02, 0]);
  const courtW = COURT.doublesHalfW * 2;
  const courtL = COURT.halfLen * 2;
  node(scene.root, shapes.floor(courtW, courtL), courtMat, [0, 0, 0]);

  // Classic lawn mow stripes (or subtle depth bands on clay/hard/night).
  for (let i = -3; i <= 3; i += 2) {
    node(scene.root, shapes.floor(courtW, courtL / 8), stripeMat, [0, 0.002, (i / 8) * courtL]);
  }

  // Crisp white regulation court lines.
  const line = (x: number, z: number, w: number, d: number) =>
    node(scene.root, shapes.floor(w, d), lineMat, [x, 0.008, z]);
  const lw = 0.095;
  line(0, COURT.nearBaselineZ, courtW + lw, lw * 1.4); // near baseline
  line(0, COURT.farBaselineZ, courtW + lw, lw * 1.4); // far baseline
  line(-COURT.doublesHalfW, 0, lw, courtL * 0.9); // left doubles sideline
  line(COURT.doublesHalfW, 0, lw, courtL * 0.9); // right doubles sideline
  line(-COURT.singlesHalfW, 0, lw, courtL * 0.9); // left singles sideline
  line(COURT.singlesHalfW, 0, lw, courtL * 0.9); // right singles sideline
  line(0, COURT.serviceBoxZ, COURT.singlesHalfW * 2, lw); // near service line
  line(0, -COURT.serviceBoxZ, COURT.singlesHalfW * 2, lw); // far service line
  line(0, 0, lw, COURT.serviceBoxZ * 2); // center service line
  line(0, COURT.nearBaselineZ - 0.16, lw, 0.34); // center mark near
  line(0, COURT.farBaselineZ + 0.16, lw, 0.34); // center mark far

  // Taut net + crisp white top tape + sturdy side posts.
  const netSpan = activeHalfWidth(doubles ? 'coop-doubles' : 'singles') * 2 + 1.4;
  node(scene.root, shapes.quad(netSpan, COURT.netTopY), flat(s.netHex, { opacity: 0.42, twoSided: true }), [0, COURT.netTopY * 0.5, COURT.netZ]);
  node(scene.root, shapes.box(netSpan + 0.1, 0.09, 0.06), lineMat, [0, COURT.netTopY, COURT.netZ]);
  node(scene.root, shapes.box(0.06, COURT.netTopY, 0.06), lineMat, [0, COURT.netTopY * 0.5, COURT.netZ]);
  node(scene.root, shapes.cylinder(0.08, COURT.netTopY + 0.15, 10), lit('#334155'), [-netSpan / 2, COURT.netTopY * 0.5, COURT.netZ]);
  node(scene.root, shapes.cylinder(0.08, COURT.netTopY + 0.15, 10), lit('#334155'), [netSpan / 2, COURT.netTopY * 0.5, COURT.netZ]);

  // Perimeter stadium walls & trim accent band.
  node(scene.root, shapes.box(34, 2.5, 0.6), wallMat, [0, 1.25, -16.8]);
  node(scene.root, shapes.box(34, 0.35, 0.68), wallAccentMat, [0, 2.55, -16.8]);
  node(scene.root, shapes.box(0.6, 2.4, 34), wallMat, [-15.8, 1.2, 0]);
  node(scene.root, shapes.box(0.68, 0.32, 34), wallAccentMat, [-15.8, 2.45, 0]);
  node(scene.root, shapes.box(0.6, 2.4, 34), wallMat, [15.8, 1.2, 0]);
  node(scene.root, shapes.box(0.68, 0.32, 34), wallAccentMat, [15.8, 2.45, 0]);

  // Tiered seating & lively stylized crowd clusters (animate cheer bob on winners!).
  const crowdGroup = node(scene.root);
  const crowdPalette = ['#f43f5e', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399', '#fb923c', '#f8fafc'];
  const crowdMats = crowdPalette.map((hex) => lit(hex));
  const seatRows = 3;
  const skinToneMat = lit('#f0c8a8');
  for (let r = 0; r < seatRows; r++) {
    const y = 3.1 + r * 1.45;
    const zBack = -18.2 - r * 1.7;
    node(scene.root, shapes.box(36, 1.1, 1.5), standMat, [0, y - 0.55, zBack]);
    for (let i = -14; i <= 14; i += 1.65) {
      const m = crowdMats[Math.abs(Math.round(i * 3 + r * 5)) % crowdMats.length];
      node(crowdGroup, shapes.box(0.56, 0.62, 0.38), m, [i, y + 0.25, zBack + 0.15]);
      node(crowdGroup, shapes.sphere(0.22, 8), skinToneMat, [i, y + 0.72, zBack + 0.15]);
    }
    // Side stands.
    for (const side of [-1, 1]) {
      const xSide = side * (17.2 + r * 1.6);
      node(scene.root, shapes.box(1.5, 1.1, 32), standMat, [xSide, y - 0.55, -2]);
      for (let z = -12; z <= 8; z += 2.2) {
        const m = crowdMats[Math.abs(Math.round(z * 2 + r * 3 + side)) % crowdMats.length];
        node(crowdGroup, shapes.box(0.4, 0.58, 0.54), m, [xSide - side * 0.15, y + 0.24, z]);
        node(crowdGroup, shapes.sphere(0.21, 8), skinToneMat, [xSide - side * 0.15, y + 0.68, z]);
      }
    }
  }

  // Venue signature landmarks!
  if (surfaceId === 'grass') {
    // Sunlit Wimbledon-style timber clubhouse behind the back wall.
    const wood = lit('#6e4c34');
    const roof = lit('#245a3d');
    node(scene.root, shapes.box(13, 3.8, 4.2), lit('#e7dfd1'), [0, 8.2, -23.5]);
    node(scene.root, shapes.box(13.8, 0.45, 4.8), roof, [0, 10.2, -23.5]);
    node(scene.root, shapes.box(1.2, 3.6, 0.2), wood, [-4.2, 8.1, -21.35]);
    node(scene.root, shapes.box(1.2, 3.6, 0.2), wood, [4.2, 8.1, -21.35]);
  } else if (surfaceId === 'clay') {
    // Climbing ivy strips along the deep forest-green wall.
    const ivy = lit('#4d7c0f');
    for (let x = -12; x <= 12; x += 3) {
      node(scene.root, shapes.box(1.6, 0.9, 0.2), ivy, [x, 2.3, -16.4]);
    }
  } else if (surfaceId === 'hard') {
    // Umpire high chair on the left sideline.
    const chairMat = lit('#0f4c5c');
    node(scene.root, shapes.box(0.7, 2.3, 0.7), chairMat, [-netSpan / 2 - 1.2, 1.15, 0]);
    node(scene.root, shapes.box(0.9, 0.15, 0.9), lit('#38bdf8'), [-netSpan / 2 - 1.2, 2.35, 0]);
  } else if (surfaceId === 'night') {
    // Four soaring floodlight towers glowing softly against twilight indigo sky.
    const towerMat = lit('#334155');
    const lampMat = flat('#fffbeb', { fog: false });
    for (const [tx, tz] of [[-16.5, -17], [16.5, -17], [-16.5, 4], [16.5, 4]]) {
      node(scene.root, shapes.cylinder(0.28, 12.5, 8), towerMat, [tx, 6.25, tz]);
      node(scene.root, shapes.box(3.0, 1.5, 0.6), lampMat, [tx * 0.92, 12.8, tz]);
    }
  }

  // Glowing yellow tennis ball + contact shadow + flowing streak ribbon!
  const ballMat = flat(s.ballHex, { fog: false });
  const ballMesh = node(scene.root, shapes.sphere(0.2, 14), ballMat);
  const ballShadow = node(scene.root, shapes.circle(0.24, 14), flat('#0a0f1c', { opacity: 0.42, fog: false }));
  ballShadow.setLocalEulerAngles(-90, 0, 0);

  const BALL_TRAIL = 14;
  const ballTrail = ribbon(scene.root, BALL_TRAIL, trailLook(s.ballTrailHex));
  const bPts = new Float32Array(BALL_TRAIL * 3);
  let trailOn = false;

  // Service box / landing target ring on the court.
  const targetRing = node(scene.root, shapes.ring(0.55, 0.72, 24), flat(s.ballTrailHex, { opacity: 0.78, fog: false }));
  targetRing.setLocalEulerAngles(-90, 0, 0);

  // Bounce ripple / clay dust puff entity.
  const bouncePuff = node(scene.root, shapes.circle(0.65, 20), flat(s.dustHex, { opacity: 0.85, fog: false }));
  bouncePuff.setLocalEulerAngles(-90, 0, 0);
  show(bouncePuff, false);
  let puffTimer = 0;
  let cheerTimer = 0;
  let clock = 0;

  // Set subtle background clear color matching horizon.
  const cam = (scene as unknown as { app?: { root: Entity } });
  void cam;
  void Color;

  return {
    triggerBounce(x: number, z: number) {
      puffTimer = 0.45;
      bouncePuff.setLocalPosition(x, 0.04, z);
      bouncePuff.setLocalScale(0.35, 0.35, 1);
      show(bouncePuff, true);
    },
    triggerCheer(duration = 1.4) {
      cheerTimer = Math.max(cheerTimer, duration);
    },
    resetTrail() {
      trailOn = false;
      show(ballTrail.entity, false);
    },
    update(st: TennisState, dt: number, motionFx: boolean, showGuides: boolean) {
      clock += dt;
      // Crowd wave / winner cheer bounce.
      if (cheerTimer > 0 && motionFx) {
        cheerTimer = Math.max(0, cheerTimer - dt);
        crowdGroup.setLocalPosition(0, Math.abs(Math.sin(clock * 14)) * 0.28, 0);
      } else {
        crowdGroup.setLocalPosition(0, 0, 0);
      }

      // Ball & shadow.
      show(ballMesh, st.ballVisible);
      show(ballShadow, st.ballVisible);
      if (st.ballVisible) {
        ballMesh.setLocalPosition(st.ball.x, Math.max(0.16, st.ball.y), st.ball.z);
        ballShadow.setLocalPosition(st.ball.x, 0.02, st.ball.z);
        const sc = Math.max(0.45, 1.15 - Math.max(0, st.ball.y) * 0.14);
        ballShadow.setLocalScale(sc, sc, 1);
      }

      // Flowing ball streak ribbon (golden on Grass & Night, cyan on Blue Hard, gold on Clay!).
      if (show(ballTrail.entity, motionFx && st.ballVisible && (st.phase === 'toOpponent' || st.phase === 'toBounce' || st.phase === 'toStrike'))) {
        if (!trailOn) {
          for (let k = 0; k < BALL_TRAIL; k++) bPts.set([st.ball.x, st.ball.y, st.ball.z], k * 3);
          trailOn = true;
        } else {
          bPts.copyWithin(3, 0, (BALL_TRAIL - 1) * 3);
          bPts.set([st.ball.x, st.ball.y, st.ball.z], 0);
        }
        const pos = ballTrail.positions;
        for (let k = 0; k < BALL_TRAIL; k++) {
          const w = (1 - k / BALL_TRAIL) * (st.lastShot === 'power' || st.lastShot === 'serve' ? 0.32 : 0.22);
          pos.set([bPts[k * 3], bPts[k * 3 + 1] - w, bPts[k * 3 + 2], bPts[k * 3], bPts[k * 3 + 1] + w, bPts[k * 3 + 2]], k * 6);
        }
        ballTrail.commit();
      } else {
        trailOn = false;
      }

      // Landing / service box ring.
      const guideVisible = showGuides && (st.phase === 'serveHold' || st.phase === 'toBounce' || st.phase === 'toStrike');
      show(targetRing, guideVisible);
      if (guideVisible) {
        targetRing.setLocalPosition(st.targetX, 0.028, st.targetZ);
        const pulse = 0.92 + Math.sin(clock * 6) * 0.08;
        targetRing.setLocalScale(pulse, pulse, 1);
      }

      // Bounce puff / ripple decay.
      if (puffTimer > 0) {
        puffTimer = Math.max(0, puffTimer - dt);
        const progress = 1 - puffTimer / 0.45;
        const scale = 0.35 + progress * 1.45;
        bouncePuff.setLocalScale(scale, scale, 1);
        if (puffTimer <= 0) show(bouncePuff, false);
      }
    },
  };
}
