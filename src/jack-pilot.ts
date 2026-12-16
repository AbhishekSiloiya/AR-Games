import { Color, Texture, Vec2, Quat, Vec3, type Entity, type MeshInstance, type StandardMaterial } from 'playcanvas';
import { app, instantiate, node, own, lit, flat, shapes, show, fade, type Scene } from './engine.ts';
import { jackAim, jackArmVector } from './jack-aim.ts';

let wool: Promise<Texture> | undefined;
const LIMBS = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
const REST = [[-0.17, -1], [-0.1, -1], [0.17, -1], [0.1, -1], [-0.1, -1], [0, -1], [0.1, -1], [0, -1]];

export async function jackPilot(scene: Scene, p: number, n: number, team = false) {
  let disposed = false;
  scene.cleanup(() => { disposed = true; });
  const [{ entity: model }, fabric] = await Promise.all([
    instantiate('/assets/moon/jab/rizzquake.glb'),
    (wool ??= new Promise<Texture>((resolve, reject) =>
      app.assets.loadFromUrl('/assets/moon/jab/wool.webp', 'texture', (e, a) =>
        e || !a ? reject(e) : resolve(a.resource as Texture),
      ),
    )),
  ]);
  if (disposed) {
    model.destroy();
    return null;
  }

  const baseX = n === 1 ? 0 : (p - 0.5) * 8;
  const scale = n === 1 ? 0.52 : 0.43;
  const accentHex = p ? '#ff2e93' : '#38f9ff';
  const trimHex = p ? '#fb7185' : '#ef4444';

  const root = node(scene.root);
  root.name = `jack-rizzquake-${p}`;
  root.addChild(model);
  root.setLocalScale(scale, scale, scale);
  root.setLocalPosition(baseX, -3.65, 1.0);

  for (const r of model.findComponents('render') as unknown as { meshInstances: MeshInstance[] }[]) {
    for (const mi of r.meshInstances) {
      const m = own((mi.material as StandardMaterial).clone());
      m.useMetalness = false;
      m.useSkybox = false;
      m.useSheen = false;
      m.specular = new Color(0.03, 0.03, 0.035);
      m.gloss = 0.12;
      if (!/eye|iris|pupil|catchlight/.test(m.name)) {
        m.diffuseMap = fabric;
        m.diffuseMapTiling = new Vec2(2, 2);
      }
      m.update();
      mi.material = m;
    }
  }

  const find = (s: string) => model.findByName(s)!;
  const bones = ['UpperArm.L', 'LowerArm.L', 'UpperArm.R', 'LowerArm.R', 'Thigh.L', 'Shin.L', 'Thigh.R', 'Shin.R'].map(find);
  const hands = ['L', 'R'].map((s) => find('Hand.' + s));
  const feet = ['L', 'R'].map((s) => find('Foot.' + s));
  const head = find('Head');
  const smile = find('Smile');

  // ---- Twin-Thruster Galaxia Pixel-Voxel Starfighter Hull around Rizzquake pilot! ----
  const ship = node(scene.root);
  ship.name = `jack-starfighter-${p}`;
  const hullWhite = lit('#f1f5f9', { emissive: '#334155', glow: 0.18 });
  const hullDark = lit('#1e293b', { emissive: '#0f172a', glow: 0.15 });
  const wingCrimson = flat(trimHex);
  const neonGlow = flat(accentHex);
  const flameOuter = flat('#f97316', { opacity: 0.92 });
  const flameCore = flat('#fde047', { opacity: 0.96 });

  // Central fuselage spine + crimson Galaga nosecone + glowing cockpit cowl
  const spine = node(ship, shapes.box(0.42, 0.56, 0.3), hullWhite, [0, 0.04, 0.16]);
  spine.name = 'fighter-spine';
  const nose = node(ship, shapes.cone(0.22, 0.54, 4), wingCrimson, [0, 0.54, 0.2]);
  nose.setLocalEulerAngles(0, 45, 0);
  node(ship, shapes.box(0.32, 0.22, 0.08), flat(accentHex, { opacity: 0.52 }), [0, 0.24, 0.38]); // translucent canopy shield
  node(ship, shapes.box(1.42, 0.16, 0.2), hullDark, [0, -0.1, 0.12]); // lower cross spar

  // Left/Right swept delta wings + pixel crimson wingtips
  for (const side of [-1, 1]) {
    const innerWing = node(ship, shapes.box(0.56, 0.36, 0.12), hullWhite, [side * 0.56, -0.1, 0.12]);
    innerWing.setLocalEulerAngles(0, 0, -side * 16);
    node(ship, shapes.box(0.16, 0.52, 0.14), wingCrimson, [side * 0.88, -0.08, 0.16]);
    node(ship, shapes.box(0.1, 0.36, 0.16), neonGlow, [side * 0.72, 0.04, 0.22]);
    // Pod housing
    node(ship, shapes.cylinder(0.12, 0.42, 12), hullDark, [side * 0.46, -0.24, 0.14]);
  }

  // Dual animated orange-gold thruster flames beneath pods
  const thrusters: Entity[] = [-1, 1].map((side, idx) => {
    const jet = node(ship, shapes.cone(0.12, 0.42, 8), flameOuter, [side * 0.46, -0.58, 0.14]);
    jet.name = `fighter-thruster-${p}-${idx}`;
    jet.setLocalEulerAngles(0, 0, 180);
    node(jet, shapes.cone(0.065, 0.28, 8), flameCore, [0, -0.06, 0.04]);
    return jet;
  });

  // Twin Wing Plasma Cannons (retaining exact `jack-gauntlet-${p}-${h}` & `jack-muzzle-${p}-${h}` contract!)
  const alloy = lit('#e2e8f0');
  const ink = lit('#0f172a');
  const muzzleMat = flat(accentHex);
  const gear = hands.map((_, h) => {
    const e = node(scene.root);
    e.name = `jack-gauntlet-${p}-${h}`;
    const shell = node(e, shapes.box(0.32, 0.56, 0.26), alloy);
    shell.setLocalScale(1, 1, 1);
    node(e, shapes.box(0.24, 0.28, 0.28), ink, [0, 0.2, 0.02]);
    const tip = node(e, shapes.cylinder(0.1, 0.08, 16), muzzleMat, [0, 0.54, 0.02]);
    tip.name = `jack-muzzle-${p}-${h}`;
    const core = node(e, shapes.circle(0.14, 24), muzzleMat, [0, 0.04, 0.16]);
    for (const side of [-1, 1]) {
      node(e, shapes.box(0.08, 0.42, 0.14), flat(trimHex), [side * 0.22, 0.05, 0]);
    }
    return { root: e, tip, core, pulse: 0, dx: 0, dy: 1 };
  });

  const shadow = node(scene.root, shapes.circle(1, 48), flat('#38f9ff', { opacity: 0.16 }), [baseX, -3.55, 0.4]);
  shadow.setLocalScale(1.35, 0.12, 1);

  const from = new Vec3();
  const to = new Vec3();
  const q = new Quat();
  let pulse = 0;
  let seen = false;
  let shieldHit = 0;
  let curX = baseX;

  const shield = node(scene.root, shapes.ring(0.86, 0.94, 6), flat(accentHex, { opacity: 0.88 }));
  shield.name = `jack-pilot-shield-${p}`;
  shield.enabled = false;

  let aims: ReturnType<typeof jackAim>[] = [null, null];

  return {
    root,
    model,
    at: { x: baseX, y: -3.55, scale },
    shieldTarget() {
      const at = head.getPosition();
      return { x: curX, y: at.y - 0.42 * scale };
    },
    react(kind: string, _t: number) {
      pulse = 0.24;
      if (kind === 'shield') shieldHit = 1.25;
    },
    fire(h: number) {
      gear[h].pulse = 0.22;
    },
    update(rig: number[][], fresh: boolean, dt: number, t: number, motion: boolean, lift = 0) {
      seen = fresh;
      pulse = Math.max(0, pulse - dt);
      shieldHit = Math.max(0, shieldHit - dt);

      // Lateral body/hand lean steers the starfighter across your lane!
      const leanRaw =
        fresh && rig[0] && rig[11] && rig[12] ? rig[0][0] - (rig[11][0] + rig[12][0]) / 2 : 0;
      const laneHalf = team ? 3.2 : n === 1 ? 2.4 : 1.1;
      const targetX = baseX + (fresh ? Math.max(-laneHalf, Math.min(laneHalf, leanRaw * 3.8)) : 0);
      curX += (targetX - curX) * Math.min(1, dt * 10);
      const bankDeg = Math.max(-18, Math.min(18, (targetX - curX) * -9));

      bones.forEach((bone, i) => {
        const [a, b] = LIMBS[i];
        const A = rig[a];
        const B = rig[b];
        const valid = fresh && A?.[2] > 0.45 && B?.[2] > 0.45 && Number.isFinite(A[0] + A[1] + B[0] + B[1]);
        const segment = valid && i < 4 ? jackArmVector(A, B, i < 2 ? -1 : 1) : null;
        const dx = segment ? segment[0] : valid ? B[0] - A[0] : REST[i][0];
        const dy = segment ? segment[1] : valid ? B[1] - A[1] : REST[i][1];
        from.set(...((i < 4 ? [i < 2 ? -1 : 1, 0, 0] : [0, -1, 0]) as [number, number, number]));
        to.set(dx, dy, 0).normalize();
        bone.setRotation(q.setFromDirections(from, to));
      });

      hands.forEach((h) => h.setRotation(Quat.IDENTITY));
      feet.forEach((f) => f.setRotation(Quat.IDENTITY));
      const hoverY = fresh ? Math.max(0, Math.min(0.32, lift * 0.5)) : 0;
      const bottom = Math.min(...feet.map((f) => f.getPosition().y));

      // Place Rizzquake neatly in the Starfighter cockpit
      root.setLocalPosition(curX, -3.6 + (-3.44 - bottom) + hoverY, 1.0);
      root.setLocalEulerAngles(0, 0, motion ? bankDeg * 0.5 : 0);

      // Place Starfighter hull aligned around cockpit base
      const shipScale = scale * 2.15;
      ship.setLocalScale(shipScale, shipScale, shipScale);
      ship.setLocalPosition(curX, -3.22 + hoverY, 1.2);
      ship.setLocalEulerAngles(0, motion ? bankDeg * 0.4 : 0, motion ? bankDeg : 0);

      // Animate twin thruster jets
      thrusters.forEach((jet, idx) => {
        const flicker = motion ? 0.88 + 0.34 * Math.sin(t * 28 + idx * 1.9) : 1;
        jet.setLocalScale(1, flicker + pulse * 0.9, 1);
      });

      shadow.setLocalPosition(curX, -3.55, 0.4);

      const shieldAt = head.getPosition();
      show(shield, shieldHit > 0);
      if (shieldHit > 0) {
        shield.setLocalPosition(curX, shieldAt.y - 0.42 * scale, 3);
        const k = (n === 1 ? 1.1 : 0.92) * (motion ? 1 + (1.25 - shieldHit) * 0.42 : 1);
        shield.setLocalScale(k, k * 1.25, 1);
        fade(shield, Math.min(0.9, shieldHit));
        if (motion) head.setLocalEulerAngles(0, 0, Math.sin(shieldHit * 32) * 4 * shieldHit);
      }

      head.setLocalEulerAngles(
        0,
        Math.max(-12, Math.min(12, leanRaw * 12)),
        motion ? (shieldHit > 0 ? Math.sin(shieldHit * 32) * 4 : Math.sin(t * 1.8) * 1.2) : 0,
      );
      smile.setLocalScale(1, 1 + pulse * 0.6, 1);

      aims = [0, 1].map((h) => (fresh ? jackAim(rig, h, team ? 0 : curX, team ? 7 : n === 1 ? 7.4 : 3.4) : null));
      gear.forEach((g, h) => {
        g.root.enabled = fresh && !!aims[h];
        g.pulse = Math.max(0, g.pulse - dt);
        const wrist = hands[h].getPosition();
        const target = aims[h];
        const dx = target ? target.x - wrist.x : 0;
        const dy = target ? target.y - wrist.y : 1;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        g.dx = dx / len;
        g.dy = dy / len;
        g.root.setLocalPosition(wrist.x, wrist.y, 2.8);
        g.root.setLocalEulerAngles(0, 0, (Math.atan2(g.dy, g.dx) * 180) / Math.PI - 90);
        const k = 1.15 + g.pulse * 0.48;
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
        shieldTarget: { x: curX, y: head.getPosition().y - 0.42 * scale },
        character: 'rizzquake',
        ship: 'galaxia-twin-wing',
        mesh: 'skinned-3d',
        fresh: seen,
        hands: hands.map((h) => h.getPosition().toArray()),
        bones: bones.map((b) => b.getRotation().toArray()),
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
