import { Quat, Vec3, type Entity } from 'playcanvas';
import { node, lit, flat, mergeBoxes, shapes, show, fade, type Scene } from './engine.ts';
import { jackAim } from './jack-aim.ts';

/**
 * Custom Transformer-style Space Exo-Mech ('NOVA-MECH X1' / 'VORTEX-MECH X2').
 * Compact aerial-proportioned mech with:
 * - Analog `steer` horizontal flight smoothing (zero head-jitter)
 * - Swept aerial hover posture (forward flight pitch, tucked thruster knees, pulsing exhaust rings)
 * - Independently placed plasma wing gauntlets that track arm up/down motion 1:1 without quaternion gimbal distortion
 */
export async function jackPilot(scene: Scene, p: number, n: number, team = false) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  const baseX = n === 1 ? 0 : (p - 0.5) * 8;
  // Compact aerial scale so the whole playfield opens up for flying, dodging, and swarming!
  const scale = n === 1 ? 0.41 : 0.34;

  const primaryHex = p ? '#1e293b' : '#f1f5f9';
  const secondaryHex = p ? '#334155' : '#cbd5e1';
  const accentHex = p ? '#ff2e93' : '#38f9ff';
  const trimHex = p ? '#fde047' : '#ef4444';

  const armorMain = lit(primaryHex, { emissive: p ? '#0f172a' : '#334155', glow: 0.22 });
  const armorDark = lit('#0f172a', { emissive: '#020617', glow: 0.12 });
  const armorTrim = lit(trimHex, { emissive: trimHex, glow: 0.25 });
  const steelMat = lit(secondaryHex);
  const neonMat = flat(accentHex);
  const visorMat = flat(p ? '#fde047' : '#38f9ff');
  const reactorMat = flat(p ? '#ff2e93' : '#38f9ff');
  const lowPowerMat = flat('#f97316');
  const hitArmorMat = flat('#ff2e4c');
  const muzzleFlashMat = flat('#fef08a');
  const flameOuter = flat('#f97316', { opacity: 0.94 });
  const flameCore = flat('#fde047', { opacity: 0.98 });

  const root = node(scene.root);
  root.name = `jack-rizzquake-${p}`;
  root.setLocalPosition(baseX, -3.35, 1.15);
  root.setLocalScale(scale, scale, scale);

  const bodyTilt = node(root);
  bodyTilt.name = `mech-tilt-${p}`;
  // Heroic aerial hover pitch forward + slight silhouette depth
  bodyTilt.setLocalEulerAngles(-12, 0, 0);

  // Pelvis / Waist Core + Merged Static Armor Trim (belt, chest V-bars, shoulder pauldrons: 3→1 draw call!)
  node(bodyTilt, shapes.box(0.72, 0.3, 0.44), armorDark, [0, 0.12, 0]);
  node(
    bodyTilt,
    mergeBoxes([
      { size: [0.4, 0.2, 0.5], at: [0, 0.12, 0.04] },
      ...[-1, 1].map((s) => ({ size: [0.44, 0.11, 0.1] as [number, number, number], at: [s * 0.19, 0.87, 0.36] as [number, number, number], rot: [0, 0, s * 22] as [number, number, number] })),
      ...[-1, 1].map((s) => ({ size: [0.5, 0.38, 0.54] as [number, number, number], at: [s * 0.8, 1.0, 0] as [number, number, number], rot: [0, 0, -s * 16] as [number, number, number] })),
    ]),
    armorTrim,
  );

  // Armored Chest Thorax + Glowing Arc Reactor
  const chest = node(bodyTilt, shapes.box(1.12, 0.88, 0.58), armorMain, [0, 0.72, 0.02]);
  node(chest, shapes.box(0.82, 0.42, 0.64), steelMat, [0, 0.12, 0.04]);
  const reactor = node(chest, shapes.cylinder(0.2, 0.12, 10), reactorMat, [0, 0.05, 0.34]);
  reactor.setLocalEulerAngles(90, 0, 0);
  const chestPowerRing = node(chest, shapes.ring(0.22, 0.29, 16), reactorMat, [0, 0.05, 0.36]);

  // Shoulder Pauldron Neon Strips (merged L/R static geometry)
  node(
    bodyTilt,
    mergeBoxes([-1, 1].map((s) => ({ size: [0.38, 0.11, 0.58] as [number, number, number], at: [s * 0.836, 1.125, 0.02] as [number, number, number], rot: [0, 0, -s * 16] as [number, number, number] }))),
    neonMat,
  );

  // Transforming Swept Jet Wings
  const wings: Entity[] = [-1, 1].map((s, idx) => {
    const wingPivot = node(bodyTilt);
    wingPivot.name = `mech-wing-${p}-${idx}`;
    wingPivot.setLocalPosition(s * 0.34, 0.92, -0.32);
    const mainBlade = node(wingPivot, shapes.box(1.26, 0.5, 0.09), armorMain, [s * 0.64, 0.1, 0]);
    mainBlade.setLocalEulerAngles(0, 0, s * 18);
    node(mainBlade, shapes.box(1.12, 0.11, 0.12), armorTrim, [s * 0.04, 0.16, 0.02]);
    node(mainBlade, shapes.box(0.9, 0.08, 0.13), neonMat, [s * 0.06, -0.13, 0.02]);
    return wingPivot;
  });

  // Twin Backpack Boosters + Roaring Exhaust Plumes + Hover Pulse Ring
  const thrusters: Entity[] = [-1, 1].map((s, idx) => {
    const pod = node(bodyTilt, shapes.cylinder(0.15, 0.44, 12), armorDark, [s * 0.36, 0.52, -0.34]);
    const jet = node(pod, shapes.cone(0.15, 0.68, 8), flameOuter, [0, -0.54, 0]);
    jet.name = `fighter-thruster-${p}-${idx}`;
    jet.setLocalEulerAngles(0, 0, 180);
    node(jet, shapes.cone(0.08, 0.42, 8), flameCore, [0, -0.05, 0.03]);
    return jet;
  });

  // Cyber-Helmet with Neon Visor + V-Fin Crest
  const head = node(bodyTilt);
  head.name = `mech-head-${p}`;
  head.setLocalPosition(0, 1.42, 0.06);
  node(head, shapes.box(0.56, 0.54, 0.54), armorMain);
  node(head, shapes.box(0.62, 0.15, 0.42), steelMat, [0, 0.22, -0.02]);
  node(head, shapes.box(0.44, 0.14, 0.12), visorMat, [0, 0.02, 0.26]);
  node(head, shapes.box(0.3, 0.16, 0.1), armorDark, [0, -0.15, 0.26]);
  node(
    head,
    mergeBoxes([-1, 1].map((s) => ({ size: [0.09, 0.4, 0.15] as [number, number, number], at: [s * 0.32, 0.16, 0] as [number, number, number], rot: [0, 0, -s * 12] as [number, number, number] }))),
    armorTrim,
  );
  node(
    head,
    mergeBoxes([-1, 1].map((s) => ({ size: [0.32, 0.08, 0.06] as [number, number, number], at: [s * 0.17, 0.32, 0.28] as [number, number, number], rot: [0, 0, s * 28] as [number, number, number] }))),
    reactorMat,
  );

  // Swept Aerial-Hover Thruster Legs (angled slightly back/bent in flight instead of stiff standing pillars!)
  const legs: Entity[] = [-1, 1].map((s, idx) => {
    const hip = node(bodyTilt);
    hip.name = `mech-leg-${p}-${idx}`;
    hip.setLocalPosition(s * 0.28, -0.05, 0);
    hip.setLocalEulerAngles(18, 0, s * 5);
    const thigh = node(hip, shapes.box(0.28, 0.46, 0.34), steelMat, [0, -0.24, 0]);
    const knee = node(thigh);
    knee.setLocalPosition(0, -0.22, 0);
    knee.setLocalEulerAngles(-24, 0, 0);
    node(knee, shapes.box(0.34, 0.42, 0.4), armorMain, [0, -0.2, 0.04]);
    const boot = node(knee, shapes.box(0.32, 0.14, 0.46), armorDark, [0, -0.44, 0.08]);
    node(boot, shapes.cone(0.11, 0.34, 8), neonMat, [0, -0.24, -0.05]).setLocalEulerAngles(0, 0, 180);
    return hip;
  });

  // Articulated Mech Upper/Forearm Visuals (purely visual limbs aligned with live wrists)
  const shoulderPivots = [-1, 1].map((s) => {
    const sp = node(bodyTilt);
    sp.setLocalPosition(s * 0.8, 0.92, 0.06);
    return sp;
  });
  const armBones: Entity[] = [];
  for (const h of [0, 1]) {
    const s = h ? 1 : -1;
    const upper = node(shoulderPivots[h]);
    node(upper, shapes.cylinder(0.13, 0.46, 10), steelMat, [s * 0.23, 0, 0]).setLocalEulerAngles(0, 0, 90);
    const elbow = node(upper);
    elbow.setLocalPosition(s * 0.46, 0, 0);
    const forearm = node(elbow);
    node(forearm, shapes.box(0.44, 0.22, 0.22), armorMain, [0, -0.22, 0]);
    armBones.push(upper, forearm);
  }

  // Twin Forearm-Mounted Wrist Plasma Cannons locked seamlessly onto the Mech's elbows/wrists!
  const gauntletBodyGeo = shapes.box(0.32, 0.58, 0.26);
  const gauntletCoreGeo = shapes.box(0.2, 0.42, 0.28);
  const gauntletTipGeo = shapes.cylinder(0.1, 0.12, 16);
  const gauntletFlashGeo = shapes.sphere(0.22, 10);
  const gauntletDiscGeo = shapes.circle(0.14, 24);
  const gauntletRailsGeo = mergeBoxes([-1, 1].map((s) => ({ size: [0.08, 0.42, 0.14] as [number, number, number], at: [s * 0.2, 0.08, 0] as [number, number, number] })));
  const gear = [0, 1].map((_, h) => {
    const e = node(scene.root);
    e.name = `jack-gauntlet-${p}-${h}`;
    node(e, gauntletBodyGeo, armorDark);
    node(e, gauntletCoreGeo, steelMat, [0, 0.14, 0.02]);
    const tip = node(e, gauntletTipGeo, neonMat, [0, 0.46, 0.02]);
    tip.name = `jack-muzzle-${p}-${h}`;
    const flash = node(tip, gauntletFlashGeo, muzzleFlashMat, [0, 0.14, 0.02]);
    flash.enabled = false;
    const core = node(e, gauntletDiscGeo, reactorMat, [0, 0.05, 0.16]);
    node(e, gauntletRailsGeo, armorTrim);
    return { root: e, tip, flash, core, pulse: 0, dx: 0, dy: 1, wx: baseX + (h ? 0.5 : -0.5), wy: -2.9 };
  });

  // Hover Exhaust Energy Pool on horizon floor + Shockwave ring for hit juice
  const shadow = node(scene.root, shapes.ring(0.45, 0.95, 24), flat(accentHex, { opacity: 0.24 }), [baseX, -3.65, 0.4]);
  shadow.setLocalScale(1.3, 0.2, 1);

  const shield = node(scene.root, shapes.ring(0.76, 0.86, 6), flat(accentHex, { opacity: 0.88 }));
  shield.name = `jack-pilot-shield-${p}`;
  shield.enabled = false;

  const damageRing = node(scene.root, shapes.ring(0.38, 0.58, 24), flat('#ff2e4c', { opacity: 0.92 }));
  damageRing.name = `jack-hit-shockwave-${p}`;
  damageRing.enabled = false;

  const from = new Vec3();
  const to = new Vec3();
  const q = new Quat();
  let pulse = 0;
  let seen = false;
  let shieldHit = 0;
  let hitFlash = 0;
  let dodgeTimer = 0;
  let dodgeDir = 1;
  let overdriveOn = false;
  let energyPct = 1;
  let curX = baseX;
  let smoothSteer = 0;
  let vx = 0;
  let aims: ReturnType<typeof jackAim>[] = [null, null];
  let lastRMat: unknown = reactorMat;
  let lastChestMat: unknown = armorMain;

  if (disposed) return null;

  return {
    root,
    model: root,
    at: { x: baseX, y: -3.35, scale },
    shieldTarget() {
      return { x: curX, y: -2.65 };
    },
    isDodging() {
      return dodgeTimer > 0;
    },
    setOverdrive(active: boolean) {
      overdriveOn = active;
    },
    setEnergy(pct: number) {
      energyPct = Math.max(0, Math.min(1, pct));
    },
    react(kind: string, _t: number) {
      pulse = 0.26;
      if (kind === 'shield' || kind === 'hit') {
        shieldHit = 1.25;
        hitFlash = kind === 'hit' ? 0.48 : 0.25;
      }
      if (kind === 'dodge') {
        dodgeTimer = 0.46;
        dodgeDir = vx >= 0 ? 1 : -1;
      }
    },
    fire(h: number) {
      gear[h].pulse = 0.26;
    },
    update(rig: number[][], fresh: boolean, dt: number, t: number, motion: boolean, lift = 0, steer = 0) {
      seen = fresh;
      pulse = Math.max(0, pulse - dt);
      shieldHit = Math.max(0, shieldHit - dt);
      hitFlash = Math.max(0, hitFlash - dt);
      dodgeTimer = Math.max(0, dodgeTimer - dt);

      // Calibrated analog left/right flight gliding (~30% calmer mid-lean sensitivity + steady 0.05 center deadzone,
      // while cubic toe-in still preserves full corner reach on an intentional wide step/lean)
      const rawSteer = fresh ? Math.max(-1, Math.min(1, steer)) : 0;
      const mag = Math.abs(rawSteer);
      const dz = mag < 0.05 ? 0 : (mag - 0.05) / 0.95;
      const shapedSteer = Math.sign(rawSteer) * (dz * 0.58 + dz * dz * dz * 0.42);
      smoothSteer += (shapedSteer - smoothSteer) * Math.min(1, dt * 6.8);
      const maxStrafe = team ? 5.2 : n === 1 ? 5.6 : 2.3;
      const targetX = baseX + smoothSteer * maxStrafe;
      const prevX = curX;
      curX += (targetX - curX) * Math.min(1, dt * 7.8);
      vx = dt > 0.001 ? (curX - prevX) / dt : 0;

      // Barrel-roll dash on quick duck (`lift < -0.45`)!
      if (fresh && lift < -0.45 && dodgeTimer <= 0) {
        dodgeTimer = 0.46;
        dodgeDir = vx >= 0 ? 1 : -1;
        pulse = 0.25;
      }

      const bankDeg = Math.max(-22, Math.min(22, -vx * 2.4));
      const yawDeg = Math.max(-18, Math.min(18, vx * 1.8));
      const recoilPitch = hitFlash > 0 && motion ? Math.sin((hitFlash / 0.48) * Math.PI) * 24 : 0;
      const rollSpin = dodgeTimer > 0 ? dodgeDir * (1 - dodgeTimer / 0.46) * 360 : 0;

      // Dynamic multi-axis aerial hover (smooth float + slight figure-8 sway)
      const hoverFloatY = motion ? Math.sin(t * 3.8 + p) * 0.14 + Math.cos(t * 7.6 + p) * 0.04 : 0;
      const hoverFloatX = motion ? Math.sin(t * 2.1 + p) * 0.08 : 0;
      const liftY = fresh ? Math.max(-0.2, Math.min(0.42, lift * 0.55)) : 0;
      const mechX = curX + hoverFloatX;
      const mechY = -3.3 + liftY + hoverFloatY;

      root.setLocalPosition(mechX, mechY, 1.15);
      root.setLocalEulerAngles(motion ? recoilPitch : 0, motion ? yawDeg : 0, motion ? bankDeg + rollSpin : 0);

      // Compute unified shoulder-to-wrist direction for each arm so Mech arm + blaster cannon lock together as ONE body part!
      aims = [0, 1].map((h) => (fresh ? jackAim(rig, h, team ? 0 : curX, team ? 7 : n === 1 ? 7.4 : 3.4) : null));
      const armDirs: [number, number][] = [0, 1].map((h) => {
        const s = h ? 1 : -1;
        const w = rig[15 + h];
        const sh = rig[11 + h];
        const valid = fresh && w?.[2] >= 0.4 && sh?.[2] >= 0.4 && Number.isFinite(w[0] + w[1] + sh[0] + sh[1]);
        if (!valid) return [s * 0.78, -0.62];
        const dx = s * 0.45 + Math.max(-0.75, Math.min(0.75, (w[0] - sh[0]) * 0.55));
        const dy = Math.max(-0.65, Math.min(1.05, (w[1] - sh[1]) * 1.35 + 0.08));
        const dlen = Math.max(0.01, Math.hypot(dx, dy));
        return [dx / dlen, dy / dlen];
      });

      // Align Mech visual upper arm & forearm coaxially into each shoulder-to-wrist cannon direction
      armBones.forEach((bone, i) => {
        const h = i < 2 ? 0 : 1;
        const s = h ? 1 : -1;
        const [ux, uy] = armDirs[h];
        from.set(i % 2 === 0 ? s : 0, i % 2 === 0 ? 0 : -1, 0);
        to.set(ux, uy, 0).normalize();
        bone.setRotation(q.setFromDirections(from, to));
      });

      // Legs trail smoothly with velocity/hover
      legs.forEach((hip, idx) => {
        const s = idx ? 1 : -1;
        const legTrail = motion ? 18 + Math.min(18, Math.abs(vx) * 1.4) + Math.sin(t * 4.2 + idx) * 5 : 18;
        hip.setLocalEulerAngles(legTrail, 0, s * 6 + bankDeg * 0.2);
      });

      // Transform wing sweep: wider swept jet delta on Overdrive, Dodge, or high-speed strafe!
      const jetMode = overdriveOn || dodgeTimer > 0 || Math.abs(vx) > 3.2;
      wings.forEach((wing, idx) => {
        const s = idx ? 1 : -1;
        const wingAng = jetMode ? -s * 24 : s * 16 + (motion ? Math.sin(t * 3.4 + idx) * 5 : 0);
        wing.setLocalEulerAngles(jetMode ? 18 : 0, 0, wingAng);
      });

      // Pulsing dual thrusters & Energy Core Reactor crystal (scales & shifts color live with energyPct + hitFlash!)
      thrusters.forEach((jet, idx) => {
        const boost = jetMode ? 1.55 : 1.05;
        const flicker = motion ? boost * (0.85 + 0.38 * Math.sin(t * 32 + idx * 2.1)) : boost;
        jet.setLocalScale(jetMode ? 1.2 : 1, flicker + pulse * 0.9, 1);
      });
      const rMat = hitFlash > 0.16 ? hitArmorMat : energyPct < 0.25 ? lowPowerMat : reactorMat;
      if (lastRMat !== rMat) {
        lastRMat = rMat;
        reactor.render!.meshInstances[0].material = rMat;
        chestPowerRing.render!.meshInstances[0].material = rMat;
      }
      const coreLevel = 0.42 + energyPct * 0.72;
      const rScale = coreLevel + pulse * 0.35 + (overdriveOn && motion ? Math.sin(t * 14) * 0.22 : 0);
      reactor.setLocalScale(rScale, 1, rScale);
      const ringScale = 0.65 + energyPct * 0.55;
      chestPowerRing.setLocalScale(ringScale, ringScale, 1);

      // Flash main chest armor crimson-white briefly when hit!
      const cMat = hitFlash > 0.22 ? hitArmorMat : armorMain;
      if (lastChestMat !== cMat) {
        lastChestMat = cMat;
        chest.render!.meshInstances[0].material = cMat;
      }

      const headTilt = fresh && rig[0] && rig[11] && rig[12] ? rig[0][0] - (rig[11][0] + rig[12][0]) / 2 : 0;
      head.setLocalEulerAngles(0, Math.max(-20, Math.min(20, headTilt * 28)), motion ? bankDeg * -0.35 : 0);

      shadow.setLocalPosition(curX, -3.68, 0.4);
      const ringPulse = motion ? 1 + 0.14 * Math.sin(t * 7) : 1;
      shadow.setLocalScale(1.25 * ringPulse, 0.2 * ringPulse, 1);

      const showBarrier = shieldHit > 0 || dodgeTimer > 0;
      show(shield, showBarrier);
      if (showBarrier) {
        shield.setLocalPosition(curX, -2.65 + liftY + hoverFloatY, 1.55);
        const k = (n === 1 ? 0.92 : 0.78) * (dodgeTimer > 0 ? 1.15 : 1);
        shield.setLocalScale(k, k * 1.1, 1);
        fade(shield, dodgeTimer > 0 ? 0.72 : Math.min(0.9, shieldHit));
      }

      // Expanding fiery shatter shockwave ring when damaged
      const showWave = hitFlash > 0;
      show(damageRing, showWave);
      if (showWave) {
        const prog = 1 - hitFlash / 0.48;
        const sc = 0.7 + prog * 2.4;
        damageRing.setLocalPosition(mechX, mechY + 0.6 * scale, 1.65);
        damageRing.setLocalScale(sc, sc, 1);
        fade(damageRing, Math.max(0, (1 - prog) * 0.95));
      }

      // Physically mount Wrist Gauntlet Cannons right onto shoulder -> forearm tip (`armReach = 0.72 * scale`, same z depth)!
      gear.forEach((g, h) => {
        const s = h ? 1 : -1;
        const [ux, uy] = armDirs[h];
        const shoulderX = mechX + s * 0.78 * scale;
        const shoulderY = mechY + 0.92 * scale;
        const target = aims[h];
        const dx = target ? target.x - shoulderX : ux;
        const dy = target ? target.y - shoulderY : uy;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        g.dx = dx / len;
        g.dy = dy / len;
        g.pulse = Math.max(0, g.pulse - dt);

        const recoil = Math.max(0, g.pulse - 0.1) * 0.55 * scale;
        const wristDist = 0.72 * scale;
        const targetX = shoulderX + ux * wristDist - g.dx * recoil;
        const targetY = shoulderY + uy * wristDist - g.dy * recoil;
        g.wx += (targetX - g.wx) * Math.min(1, dt * 28);
        g.wy += (targetY - g.wy) * Math.min(1, dt * 28);

        g.root.enabled = fresh && !!target;
        g.root.setLocalPosition(g.wx, g.wy, 1.24);
        g.root.setLocalEulerAngles(0, 0, (Math.atan2(g.dy, g.dx) * 180) / Math.PI - 90);
        const k = 1.0 + g.pulse * 0.35;
        g.root.setLocalScale(scale * k, scale * k, scale);
        g.core.setLocalScale(1 + g.pulse * 1.8, 1 + g.pulse * 1.8, 1);
        g.flash.enabled = fresh && !!target && g.pulse > 0.14;
        if (g.flash.enabled) {
          const fs = 0.75 + (g.pulse - 0.14) * 7.5;
          g.flash.setLocalScale(fs, fs * 1.5, fs);
        }
      });
    },
    aim(h: number) {
      return aims[h];
    },
    muzzle(h: number) {
      const g = gear[h];
      const at = g.tip.getPosition();
      return { x: at.x, y: at.y, dx: g.dx, dy: g.dy };
    },
    state() {
      return {
        shieldHit,
        hitFlash,
        energyPct,
        shieldTarget: { x: curX, y: -2.65 },
        dodging: dodgeTimer > 0,
        x: curX,
        character: 'nova-mech',
        ship: 'transformer-exo',
        mesh: 'procedural-mech-3d',
        fresh: seen,
        hands: gear.map((g) => [g.wx, g.wy, 2.8]),
        bones: armBones.map((b) => b.getRotation().toArray()),
        gear: gear.map((g, h) => ({
          name: 'orbital pulse gauntlet',
          muzzle: g.tip.getPosition().toArray(),
          direction: [g.dx, g.dy],
          pulse: g.pulse,
          visible: g.root.enabled,
          target: aims[h],
        })),
        scale,
      };
    },
  };
}
