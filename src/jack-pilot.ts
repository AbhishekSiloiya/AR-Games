import { Quat, Vec3, type Entity } from 'playcanvas';
import { node, lit, flat, shapes, show, fade, type Scene } from './engine.ts';
import { jackAim, jackArmVector } from './jack-aim.ts';

const LIMBS = [[11, 13], [13, 15], [12, 14], [14, 16]];
const REST = [[-0.25, -0.85], [-0.15, -0.95], [0.25, -0.85], [0.15, -0.95]];

/**
 * Custom Transformer-style Space Exo-Mech ('NOVA-MECH X1' / 'VORTEX-MECH X2').
 * Features an armored visor helmet, pulsing chest reactor core, folding jet-wings
 * that transform during Overdrive/Dodge, wide shoulder-lean horizontal strafing,
 * and articulated twin wing/forearm plasma cannons.
 */
export async function jackPilot(scene: Scene, p: number, n: number, team = false) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });

  const baseX = n === 1 ? 0 : (p - 0.5) * 8;
  const scale = n === 1 ? 0.58 : 0.46;

  // 1UP = Titanium White / Crimson / Cyan ('NOVA-MECH') | 2UP = Cobalt-Slate / Hot-Magenta / Gold ('VORTEX-MECH')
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
  const reactorMat = flat(p ? '#ff2e93' : '#fde047');
  const flameOuter = flat('#f97316', { opacity: 0.94 });
  const flameCore = flat('#fde047', { opacity: 0.98 });

  const root = node(scene.root);
  root.name = `jack-rizzquake-${p}`;
  root.setLocalPosition(baseX, -3.45, 1.15);
  root.setLocalScale(scale, scale, scale);

  // Pelvis / Waist Core
  const torsoPivot = node(root);
  torsoPivot.name = `mech-torso-${p}`;
  node(torsoPivot, shapes.box(0.75, 0.32, 0.48), armorDark, [0, 0.15, 0]);
  node(torsoPivot, shapes.box(0.42, 0.22, 0.54), armorTrim, [0, 0.15, 0.04]);

  // Armored Chest Thorax + Glowing Arc Reactor
  const chest = node(torsoPivot, shapes.box(1.18, 0.92, 0.62), armorMain, [0, 0.76, 0.02]);
  node(chest, shapes.box(0.86, 0.44, 0.68), steelMat, [0, 0.12, 0.04]);
  // Chest V-Crest + Pulsing Core
  for (const s of [-1, 1]) {
    const vBar = node(chest, shapes.box(0.46, 0.12, 0.1), armorTrim, [s * 0.2, 0.16, 0.36]);
    vBar.setLocalEulerAngles(0, 0, s * 22);
  }
  const reactor = node(chest, shapes.cylinder(0.18, 0.1, 8), reactorMat, [0, 0.06, 0.34]);
  reactor.setLocalEulerAngles(90, 0, 0);

  // Shoulder Pauldrons
  for (const s of [-1, 1]) {
    const pauldron = node(torsoPivot, shapes.box(0.54, 0.42, 0.58), armorTrim, [s * 0.84, 1.06, 0]);
    pauldron.setLocalEulerAngles(0, 0, -s * 16);
    node(pauldron, shapes.box(0.42, 0.12, 0.62), neonMat, [0, 0.14, 0.02]);
  }

  // Transforming Jet Wings attached to Backpack
  const wings: Entity[] = [-1, 1].map((s, idx) => {
    const wingPivot = node(torsoPivot);
    wingPivot.name = `mech-wing-${p}-${idx}`;
    wingPivot.setLocalPosition(s * 0.36, 0.96, -0.34);
    const mainBlade = node(wingPivot, shapes.box(1.32, 0.54, 0.1), armorMain, [s * 0.68, 0.12, 0]);
    mainBlade.setLocalEulerAngles(0, 0, s * 18);
    node(mainBlade, shapes.box(1.18, 0.12, 0.13), armorTrim, [s * 0.04, 0.18, 0.02]);
    node(mainBlade, shapes.box(0.95, 0.09, 0.14), neonMat, [s * 0.06, -0.14, 0.02]);
    return wingPivot;
  });

  // Twin Backpack Thrusters + Roaring Booster Flames
  const thrusters: Entity[] = [-1, 1].map((s, idx) => {
    const pod = node(torsoPivot, shapes.cylinder(0.16, 0.48, 12), armorDark, [s * 0.38, 0.55, -0.36]);
    const jet = node(pod, shapes.cone(0.15, 0.62, 8), flameOuter, [0, -0.52, 0]);
    jet.name = `fighter-thruster-${p}-${idx}`;
    jet.setLocalEulerAngles(0, 0, 180);
    node(jet, shapes.cone(0.08, 0.38, 8), flameCore, [0, -0.05, 0.03]);
    return jet;
  });

  // Cyber-Helmet with Neon Visor + Transformer V-Fin Crest
  const head = node(torsoPivot);
  head.name = `mech-head-${p}`;
  head.setLocalPosition(0, 1.48, 0.06);
  node(head, shapes.box(0.6, 0.58, 0.58), armorMain);
  node(head, shapes.box(0.66, 0.16, 0.46), steelMat, [0, 0.24, -0.02]); // Helmet crown
  node(head, shapes.box(0.46, 0.15, 0.12), visorMat, [0, 0.02, 0.28]); // Glowing optic visor
  node(head, shapes.box(0.32, 0.18, 0.1), armorDark, [0, -0.16, 0.28]); // Respirator faceplate
  for (const s of [-1, 1]) {
    const ear = node(head, shapes.box(0.1, 0.44, 0.16), armorTrim, [s * 0.34, 0.18, 0]);
    ear.setLocalEulerAngles(0, 0, -s * 12);
    const vFin = node(head, shapes.box(0.34, 0.09, 0.06), reactorMat, [s * 0.18, 0.34, 0.3]);
    vFin.setLocalEulerAngles(0, 0, s * 28);
  }

  // Hovering Armored Legs + Foot Thruster Pods
  for (const s of [-1, 1]) {
    const leg = node(torsoPivot, shapes.box(0.32, 0.68, 0.38), steelMat, [s * 0.3, -0.34, 0]);
    node(leg, shapes.box(0.38, 0.26, 0.48), armorMain, [0, -0.38, 0.06]);
    node(leg, shapes.box(0.34, 0.1, 0.5), neonMat, [0, -0.44, 0.08]);
  }

  // Articulated Mech Upper/Forearm Rig -> Ends at Neon Plasma Wing Gauntlets
  const shoulderPivots = [-1, 1].map((s) => {
    const sp = node(torsoPivot);
    sp.setLocalPosition(s * 0.84, 0.96, 0.05);
    return sp;
  });
  const armBones: Entity[] = [];
  const handMounts: Entity[] = [];
  for (const h of [0, 1]) {
    const s = h ? 1 : -1;
    const upper = node(shoulderPivots[h]);
    node(upper, shapes.cylinder(0.14, 0.52, 10), steelMat, [s * 0.26, 0, 0]).setLocalEulerAngles(0, 0, 90);
    const elbow = node(upper);
    elbow.setLocalPosition(s * 0.52, 0, 0);
    const forearm = node(elbow);
    node(forearm, shapes.box(0.5, 0.26, 0.26), armorMain, [0, -0.25, 0]);
    const wrist = node(forearm);
    wrist.setLocalPosition(0, -0.5, 0);
    armBones.push(upper, forearm);
    handMounts.push(wrist);
  }

  // Twin Wing/Arm Plasma Cannons (`jack-gauntlet-${p}-${h}` + `jack-muzzle-${p}-${h}`)
  const gear = handMounts.map((_, h) => {
    const e = node(scene.root);
    e.name = `jack-gauntlet-${p}-${h}`;
    node(e, shapes.box(0.36, 0.64, 0.28), armorDark);
    node(e, shapes.box(0.24, 0.44, 0.3), steelMat, [0, 0.12, 0.02]);
    const tip = node(e, shapes.cylinder(0.11, 0.1, 16), neonMat, [0, 0.56, 0.02]);
    tip.name = `jack-muzzle-${p}-${h}`;
    const core = node(e, shapes.circle(0.15, 24), reactorMat, [0, 0.05, 0.17]);
    for (const s of [-1, 1]) {
      node(e, shapes.box(0.08, 0.46, 0.14), armorTrim, [s * 0.24, 0.06, 0]);
    }
    return { root: e, tip, core, pulse: 0, dx: 0, dy: 1 };
  });

  const shadow = node(scene.root, shapes.circle(1, 36), flat(accentHex, { opacity: 0.2 }), [baseX, -3.58, 0.4]);
  shadow.setLocalScale(1.4, 0.14, 1);

  const shield = node(scene.root, shapes.ring(0.95, 1.06, 6), flat(accentHex, { opacity: 0.9 }));
  shield.name = `jack-pilot-shield-${p}`;
  shield.enabled = false;

  const from = new Vec3();
  const to = new Vec3();
  const q = new Quat();
  let pulse = 0;
  let seen = false;
  let shieldHit = 0;
  let dodgeTimer = 0;
  let dodgeDir = 1;
  let overdriveOn = false;
  let curX = baseX;
  let prevX = baseX;
  let aims: ReturnType<typeof jackAim>[] = [null, null];

  if (disposed) return null;

  return {
    root,
    model: root,
    at: { x: baseX, y: -3.45, scale },
    shieldTarget() {
      return { x: curX, y: -2.45 };
    },
    isDodging() {
      return dodgeTimer > 0;
    },
    setOverdrive(active: boolean) {
      overdriveOn = active;
    },
    react(kind: string, _t: number) {
      pulse = 0.26;
      if (kind === 'shield') shieldHit = 1.25;
      if (kind === 'dodge') {
        dodgeTimer = 0.46;
        dodgeDir = curX >= prevX ? 1 : -1;
      }
    },
    fire(h: number) {
      gear[h].pulse = 0.24;
    },
    update(rig: number[][], fresh: boolean, dt: number, t: number, motion: boolean, lift = 0) {
      seen = fresh;
      pulse = Math.max(0, pulse - dt);
      shieldHit = Math.max(0, shieldHit - dt);
      dodgeTimer = Math.max(0, dodgeTimer - dt);

      // Wide fluid shoulder-lean horizontal strafe across the arena!
      const shoulderMid = fresh && rig[11] && rig[12] ? (rig[11][0] + rig[12][0]) / 2 : 0;
      const headOffset = fresh && rig[0] ? rig[0][0] - shoulderMid : 0;
      // Combine shoulder frame x + subtle head lean for intuitive steering seated or standing
      const steerInput = fresh ? headOffset * 1.4 : 0;
      const maxStrafe = team ? 4.8 : n === 1 ? 5.2 : 2.1;
      const targetX = baseX + Math.max(-maxStrafe, Math.min(maxStrafe, steerInput * 6.5));
      prevX = curX;
      curX += (targetX - curX) * Math.min(1, dt * 11);

      // Trigger barrel-roll dash on quick duck (`lift < -0.45`)!
      if (fresh && lift < -0.45 && dodgeTimer <= 0) {
        dodgeTimer = 0.46;
        dodgeDir = targetX >= curX ? 1 : -1;
        pulse = 0.25;
      }

      const bankDeg = Math.max(-24, Math.min(24, (targetX - curX) * -10));
      const rollSpin = dodgeTimer > 0 ? dodgeDir * (1 - dodgeTimer / 0.46) * 360 : 0;

      // Articulated Mech Arm orientation from live player rig
      armBones.forEach((bone, i) => {
        const [a, b] = LIMBS[i];
        const A = rig[a];
        const B = rig[b];
        const valid = fresh && A?.[2] > 0.4 && B?.[2] > 0.4 && Number.isFinite(A[0] + A[1] + B[0] + B[1]);
        const segment = valid ? jackArmVector(A, B, i < 2 ? -1 : 1) : null;
        const dx = segment ? segment[0] : REST[i][0];
        const dy = segment ? segment[1] : REST[i][1];
        from.set(i % 2 === 0 ? (i < 2 ? -1 : 1) : 0, i % 2 === 0 ? 0 : -1, 0);
        to.set(dx, dy, 0).normalize();
        bone.setRotation(q.setFromDirections(from, to));
      });

      const hoverBob = motion ? Math.sin(t * 4.5 + p) * 0.06 : 0;
      const hoverY = (fresh ? Math.max(-0.2, Math.min(0.4, lift * 0.5)) : 0) + hoverBob;
      root.setLocalPosition(curX, -3.45 + hoverY, 1.15);
      root.setLocalEulerAngles(dodgeTimer > 0 ? -18 : 0, motion ? bankDeg * 0.55 : 0, motion ? bankDeg + rollSpin : 0);

      // Transform wings cleanly: wide swept Jet Delta in Overdrive/Dodge vs Heroic Mech Wing V!
      const jetMode = overdriveOn || dodgeTimer > 0;
      wings.forEach((wing, idx) => {
        const s = idx ? 1 : -1;
        const wingAng = jetMode ? -s * 24 : s * 16 + (motion ? Math.sin(t * 3 + idx) * 4 : 0);
        wing.setLocalEulerAngles(jetMode ? 18 : 0, 0, wingAng);
      });

      // Animate twin booster exhaust jets + reactor pulse
      thrusters.forEach((jet, idx) => {
        const boost = jetMode ? 1.45 : 1;
        const flicker = motion ? boost * (0.85 + 0.38 * Math.sin(t * 32 + idx * 2.1)) : boost;
        jet.setLocalScale(jetMode ? 1.25 : 1, flicker + pulse * 0.85, 1);
      });
      const rScale = 1 + pulse * 0.5 + (overdriveOn && motion ? Math.sin(t * 14) * 0.2 : 0);
      reactor.setLocalScale(rScale, 1, rScale);

      // Head tracking tilt
      head.setLocalEulerAngles(0, Math.max(-18, Math.min(18, headOffset * 26)), motion ? bankDeg * -0.3 : 0);

      shadow.setLocalPosition(curX, -3.58, 0.4);
      const showBarrier = shieldHit > 0 || dodgeTimer > 0;
      show(shield, showBarrier);
      if (showBarrier) {
        shield.setLocalPosition(curX, -2.55 + hoverY, 2.9);
        const k = (n === 1 ? 1.15 : 0.95) * (dodgeTimer > 0 ? 1.2 : 1);
        shield.setLocalScale(k, k * 1.15, 1);
        fade(shield, dodgeTimer > 0 ? 0.75 : Math.min(0.9, shieldHit));
      }

      // Compute aim markers & position plasma gauntlets smoothly at mech hands
      aims = [0, 1].map((h) => (fresh ? jackAim(rig, h, team ? 0 : curX, team ? 7 : n === 1 ? 7.4 : 3.4) : null));
      gear.forEach((g, h) => {
        g.root.enabled = fresh && !!aims[h];
        g.pulse = Math.max(0, g.pulse - dt);
        const mount = handMounts[h].getPosition();
        const target = aims[h];
        const dx = target ? target.x - mount.x : 0;
        const dy = target ? target.y - mount.y : 1;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        g.dx = dx / len;
        g.dy = dy / len;
        g.root.setLocalPosition(mount.x, mount.y, 2.8);
        g.root.setLocalEulerAngles(0, 0, (Math.atan2(g.dy, g.dx) * 180) / Math.PI - 90);
        const k = 1.1 + g.pulse * 0.5;
        g.root.setLocalScale(scale * k, scale * k, scale);
        g.core.setLocalScale(1 + g.pulse * 2.2, 1 + g.pulse * 2.2, 1);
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
        shieldTarget: { x: curX, y: -2.45 },
        dodging: dodgeTimer > 0,
        x: curX,
        character: 'nova-mech',
        ship: 'transformer-exo',
        mesh: 'procedural-mech-3d',
        fresh: seen,
        hands: handMounts.map((m) => m.getPosition().toArray()),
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
