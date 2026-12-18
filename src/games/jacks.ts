// Tracked Transformer Cyber-Mech Fighters, dynamic Galaga waves, 5-Heart Survival & Multi-Weapon Capsules.
import type { Entity, Vec3 } from 'playcanvas';
import { players, sim, trackingSeen } from '../pose.ts';
import { hardness } from '../meta.ts';
import { damageDrone } from '../galaxy-rules.ts';
import { newRapid, grantRapid, stepRapid } from '../jack-rapid.ts';
import { jackInput } from '../jack-input.ts';
import { newJackPower, earnJackPower, resetJackGesture, stepJackPower, jackHandsHigh } from '../jack-power.ts';
import {
  jackFormation,
  pulseContact,
  jackDivePoint,
  jackWaveOffset,
  pilotContact,
  JACK_DIVE_LINE,
  jackDescentSpeed,
  jackAttackIn,
  type DroneKind,
} from '../jack-combat.ts';
import { JACK_TUNING, jackSettings } from '../jack-settings.ts';
import { applySportJuice, resolveJuiceCue, type JuiceAction } from '../sport-juice.ts';
import { jackPilot } from '../jack-pilot.ts';
import { jackArena } from '../jack-arena.ts';
import { jackHud, type GunKind } from '../jack-hud.ts';
import { effects, pace } from '../pace.ts';
import { fade, flat, lit, node, shapes, show } from '../engine.ts';
import { bestLine, bursts as makeBursts, hitSound, hitStop, music, round, sfx, zoneHalf, zoneX, type Game } from '../kit.ts';

const ROUND = 70,
  REST = 2.4,
  POOL = 64,
  MAX_LIVES = 5;

type Home = { position: Vec3; scale: Vec3; rotation: Vec3 };
type Drone = {
  diving: boolean;
  diveAge: number;
  diveX: number;
  diveY: number;
  targetP: number;
  on: boolean;
  zone: number;
  x: number;
  y: number;
  hp: number;
  row: number;
  col: number;
  boss: boolean;
  kind: DroneKind;
  bonus: boolean;
  hurt: number;
  dead: number;
  age: number;
  delay: number;
  entryX: number;
  entryY: number;
  toX: number;
  toY: number;
  baseY: number;
  e: Entity;
  body: Entity;
  badge: Entity;
  wings: Entity[];
  skin: Entity[];
  home: Home[];
};
type PickupKind = 'coin' | 'heart' | 'cell' | 'spread' | 'laser' | 'nova';
type Pickup = {
  on: boolean;
  x: number;
  y: number;
  vy: number;
  spin: number;
  zone: number;
  kind: PickupKind;
  e: Entity;
  halo: Entity;
  icons: Record<PickupKind, Entity>;
};
type EnemyShot = { on: boolean; x: number; y: number; vx: number; vy: number; zone: number; e: Entity };

export default async function jacks({ n, stage, team, best, onEnd, hud, scene }: Game) {
  let disposed = false;
  scene.cleanup(() => {
    disposed = true;
  });
  const settings = jackSettings(),
    tune = JACK_TUNING[settings.difficulty];
  const [arena, ...loaded] = await Promise.all([
    jackArena(scene),
    ...Array.from({ length: n }, (_, p) => jackPilot(scene, p, n, team)),
  ]);
  if (disposed || !arena || loaded.some((p) => !p)) return () => {};
  const bodies = loaded as NonNullable<Awaited<ReturnType<typeof jackPilot>>>[];
  const overlay = jackHud(n, team, stage, settings.difficulty, settings.bountyDuel);
  const hard = hardness(stage),
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Compact voxel-pixel alien silhouettes (`scale 0.72` base, `1.38` Boss) so full arena stays spacious!
  const limeHull = lit('#a3ff12', { emissive: '#3f6212', glow: 0.25 });
  const limeWing = lit('#38bdf8', { emissive: '#0369a1', glow: 0.2 });
  const magHull = lit('#ff2e93', { emissive: '#831843', glow: 0.28 });
  const magWing = lit('#c084fc', { emissive: '#581c87', glow: 0.2 });
  const crimHull = lit('#ff3b3b', { emissive: '#7f1d1d', glow: 0.28 });
  const crimWing = lit('#38f9ff', { emissive: '#164e63', glow: 0.22 });
  const bonusHull = lit('#a855f7', { emissive: '#6b21a8', glow: 0.4 });
  const bonusGold = flat('#fde047');
  const visorDark = lit('#090d16');
  const eyeCyan = flat('#38f9ff');
  const eyeGold = flat('#fde047');

  const boxBody = shapes.box(0.46, 0.28, 0.22);
  const wingBox = shapes.box(0.2, 0.26, 0.12);
  const clawBox = shapes.box(0.11, 0.18, 0.14);
  const eyeDot = shapes.box(0.07, 0.07, 0.04);

  const invaders: Drone[] = Array.from({ length: POOL }, (_, i) => {
    const kind = (['scout', 'dart', 'orb'] as const)[i % 3];
    const e = node(scene.root);
    e.name = `jack-drone-${i}`;

    const mainMat = kind === 'scout' ? limeHull : kind === 'dart' ? magHull : crimHull;
    const subMat = kind === 'scout' ? limeWing : kind === 'dart' ? magWing : crimWing;
    const eyeMat = kind === 'dart' ? eyeGold : eyeCyan;

    const body = node(e, boxBody, mainMat);
    if (kind === 'dart') body.setLocalScale(1.05, 0.85, 0.9);
    else if (kind === 'orb') body.setLocalScale(0.95, 1.0, 0.95);
    const skin: Entity[] = [body];
    const wings: Entity[] = [];

    skin.push(node(e, shapes.box(0.32, 0.1, 0.07), visorDark, [0, 0.025, 0.12]));
    skin.push(node(e, eyeDot, eyeMat, [-0.09, 0.03, 0.15]), node(e, eyeDot, eyeMat, [0.09, 0.03, 0.15]));
    skin.push(node(e, shapes.box(kind === 'orb' ? 0.26 : 0.15, 0.13, 0.14), mainMat, [0, 0.19, 0]));

    for (const side of [-1, 1]) {
      const wing = node(e, wingBox, subMat, [side * 0.3, 0.05, -0.02]);
      wing.setLocalEulerAngles(0, 0, side * (kind === 'dart' ? 28 : 14));
      wings.push(wing);
      skin.push(wing);
      skin.push(node(e, clawBox, subMat, [side * 0.15, -0.2, 0]));
    }

    const badge = node(e, shapes.ring(0.44, 0.5, 24), bonusGold, [0, 0, 0.42]);
    badge.name = `jack-power-halo-${i}`;
    badge.enabled = false;
    const bolt = node(badge, shapes.box(0.06, 0.22, 0.02), bonusGold, [0, 0, 0.03]);
    bolt.setLocalEulerAngles(0, 0, -24);
    node(badge, shapes.box(0.15, 0.05, 0.02), bonusGold, [0, 0, 0.04]);

    const home = skin.map((part) => ({
      position: part.getLocalPosition().clone(),
      scale: part.getLocalScale().clone(),
      rotation: part.getLocalEulerAngles().clone(),
    }));
    e.enabled = false;
    return {
      bonus: false,
      body,
      badge,
      wings,
      diving: false,
      diveAge: 0,
      diveX: 0,
      diveY: 0,
      targetP: 0,
      on: false,
      zone: 0,
      x: 0,
      y: 0,
      hp: 1,
      row: 0,
      col: 0,
      boss: false,
      kind,
      hurt: 0,
      dead: 0,
      age: 0,
      delay: 0,
      entryX: 0,
      entryY: 0,
      toX: 0,
      toY: 0,
      baseY: 0,
      e,
      skin,
      home,
    };
  });

  // Glowing weapon projectiles: 0: P1 Cyan, 1: P2 Pink, 2: Gold Overdrive/Homing, 3: Violet Spread, 4: Bright Piercing Rail Laser
  const boltGeo = shapes.box(0.08, 0.38, 0.08);
  const pulseLooks = [flat('#38f9ff'), flat('#ff2e93'), flat('#fde047'), flat('#c084fc'), flat('#ffffff')];
  const trailLooks = [
    flat('#7dd3fc', { opacity: 0.6 }),
    flat('#f472b6', { opacity: 0.6 }),
    flat('#f59e0b', { opacity: 0.72 }),
    flat('#a855f7', { opacity: 0.68 }),
    flat('#38f9ff', { opacity: 0.88 }),
  ];
  const pulses = Array.from({ length: 140 }, (_, i) => {
    const root = node(scene.root),
      e = node(root, boltGeo, pulseLooks[0]),
      trail = node(root, shapes.quad(1, 1), trailLooks[0]);
    root.name = `jack-pulse-${i}`;
    root.enabled = false;
    return {
      on: false,
      root,
      e,
      trail,
      x: 0,
      y: 0,
      dx: 0,
      dy: 1,
      life: 0,
      p: 0,
      zone: 0,
      power: false,
      pierce: 0,
      homing: false,
      weapon: 'pulse' as GunKind,
    };
  });

  // High-contrast Composite 3D Power Capsules, Coins, Hearts & Reactor Cells!
  const pickupMats: Record<PickupKind, ReturnType<typeof flat>> = {
    coin: flat('#fde047'),
    heart: flat('#ff2e93'),
    cell: flat('#38f9ff'),
    spread: flat('#c084fc'),
    laser: flat('#38f9ff'),
    nova: flat('#fde047'),
  };
  const whiteMat = flat('#ffffff');
  const pickups: Pickup[] = Array.from({ length: 16 }, (_, i) => {
    const e = node(scene.root);
    e.name = `jack-pickup-${i}`;
    const halo = node(e, shapes.ring(0.32, 0.4, 20), flat('#fde047', { opacity: 0.85 }));

    const coinIcon = node(e, shapes.cylinder(0.22, 0.08, 16), pickupMats.coin);
    coinIcon.setLocalEulerAngles(90, 0, 0);
    node(coinIcon, shapes.box(0.14, 0.14, 0.14), whiteMat, [0, 0.03, 0]);

    const heartIcon = node(e);
    node(heartIcon, shapes.box(0.15, 0.15, 0.12), pickupMats.heart, [-0.08, 0.05, 0]);
    node(heartIcon, shapes.box(0.15, 0.15, 0.12), pickupMats.heart, [0.08, 0.05, 0]);
    node(heartIcon, shapes.box(0.18, 0.18, 0.12), pickupMats.heart, [0, -0.05, 0]).setLocalEulerAngles(0, 0, 45);
    node(heartIcon, shapes.box(0.06, 0.06, 0.06), whiteMat, [-0.08, 0.08, 0.07]);

    const cellIcon = node(e, shapes.box(0.2, 0.3, 0.18), pickupMats.cell);
    node(cellIcon, shapes.box(0.1, 0.07, 0.1), whiteMat, [0, 0.18, 0]);
    node(cellIcon, shapes.box(0.22, 0.08, 0.2), whiteMat);

    const spreadIcon = node(e);
    for (const ang of [-28, 0, 28]) {
      node(spreadIcon, shapes.box(0.07, 0.28, 0.1), pickupMats.spread, [Math.sin((ang * Math.PI) / 180) * 0.12, 0, 0]).setLocalEulerAngles(0, 0, -ang);
    }

    const laserIcon = node(e, shapes.box(0.1, 0.38, 0.1), whiteMat);
    node(laserIcon, shapes.box(0.18, 0.16, 0.14), pickupMats.laser);

    const novaIcon = node(e, shapes.box(0.22, 0.22, 0.22), whiteMat);
    novaIcon.setLocalEulerAngles(45, 45, 0);
    node(novaIcon, shapes.ring(0.22, 0.28, 16), pickupMats.nova);

    const icons: Record<PickupKind, Entity> = {
      coin: coinIcon,
      heart: heartIcon,
      cell: cellIcon,
      spread: spreadIcon,
      laser: laserIcon,
      nova: novaIcon,
    };
    Object.values(icons).forEach((ic) => (ic.enabled = false));
    e.enabled = false;
    return { on: false, x: 0, y: 0, vy: -2.05, spin: 0, zone: 0, kind: 'coin', e, halo, icons };
  });

  // High-visibility blazing Crimson-Gold Enemy Plasma Darts (sphere head + bright gold core + warning streak tail!)
  const enemyOrbMat = flat('#ff1e42');
  const enemyCoreMat = flat('#ffffff');
  const enemyTailMat = flat('#fb7185', { opacity: 0.85 });
  const enemyShots: EnemyShot[] = Array.from({ length: 24 }, (_, i) => {
    const e = node(scene.root);
    e.name = `jack-enemy-shot-${i}`;
    node(e, shapes.sphere(0.16, 10), enemyOrbMat);
    node(e, shapes.sphere(0.085, 8), enemyCoreMat);
    node(e, shapes.box(0.08, 0.44, 0.08), enemyTailMat, [0, 0.24, 0]);
    e.enabled = false;
    return { on: false, x: 0, y: 0, vx: 0, vy: -3.2, zone: 0, e };
  });
  let fireClock = 1.1;
  let diveClock = 3.8;

  const markers = Array.from({ length: n * 2 }, (_, i) => {
    const root = node(scene.root);
    root.name = `jack-aim-${i}`;
    const look = flat(i >> 1 ? '#ff2e93' : '#38f9ff');
    node(root, shapes.ring(0.11, 0.14, 24), look);
    node(root, shapes.box(0.08, 0.02, 0.01), look, [-0.19, 0, 0]);
    node(root, shapes.box(0.08, 0.02, 0.01), look, [0.19, 0, 0]);
    root.enabled = false;
    return root;
  });

  const rays = Array.from({ length: n * 2 }, () => {
    const e = node(scene.root, shapes.quad(2, 2), flat('#38f9ff', { opacity: 0.22 }));
    e.enabled = false;
    return e;
  });

  const bursts = makeBursts(scene.root),
    passed = bestLine(hud, best);
  const fireJuice = (
    action: JuiceAction,
    opts: {
      motion: boolean;
      streak?: number;
      points?: number;
      label?: string;
      accentHex?: string;
      x?: number;
      y?: number;
      sound?: boolean;
      stopMs?: number;
    },
  ) => {
    const cue = resolveJuiceCue(action, {
      effectsOn: opts.motion,
      reducedMotion: !opts.motion,
      streak: opts.streak,
      points: opts.points,
      label: opts.label,
      accentHex: opts.accentHex,
    });
    if (opts.stopMs !== undefined) cue.hitStopMs = opts.motion ? opts.stopMs : 0;
    if (!opts.label && !opts.points) cue.pop = null;
    applySportJuice(cue, {
      hud,
      burst: opts.motion ? bursts.burst : undefined,
      hitStop: hitStop,
      playSound: opts.sound ? (s) => sfx(s.family, { vol: s.vol, rate: s.rate }) : undefined,
      pos: opts.x !== undefined && opts.y !== undefined ? { x: opts.x, y: opts.y, z: 1.4 } : undefined,
    });
  };

  const crews = (team ? [[0, 1].slice(0, n)] : Array.from({ length: n }, (_, p) => [p])).map((who, k) => ({
    who,
    x: team ? 0 : zoneX(n, k),
    half: team ? 7 : zoneHalf(n) - 0.6,
    wave: 0,
    shields: MAX_LIVES,
    rest: 1.2,
    score: 0,
    cleared: 0,
    inWave: false,
    kills: 0,
    size: 0,
    invulnerable: 0,
    hits: 0,
    lastHit: -Infinity,
    hitPlayer: -1,
  }));

  const me = Array.from({ length: n }, () => ({
    input: jackInput(),
    rapid: newRapid(),
    power: newJackPower(),
    weapon: 'pulse' as GunKind,
    weaponTimer: 0,
    energy: 100,
    refillUntil: -9,
    lowPowerCue: -9,
    reps: 0,
    hits: 0,
    powerShots: 0,
    powerHits: 0,
    volley: 0,
    last: -9,
    streak: 0,
    bestStreak: 0,
    bountyBonus: 0,
    coins: 0,
  }));

  let time = -3,
    forced = 0,
    guard = 0,
    lastWall = performance.now(),
    bountyBanner = '';

  const reset = () => {
    me.forEach((m) => {
      m.input.reset();
      resetJackGesture(m.power);
    });
    guard = performance.now() + 150;
    lastWall = performance.now();
  };
  const keyReset = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'Space') reset();
  };
  window.addEventListener('keydown', keyReset, true);
  window.addEventListener('click', reset, true);
  scene.cleanup(() => {
    overlay.dispose();
    music.stop();
    window.removeEventListener('keydown', keyReset, true);
    window.removeEventListener('click', reset, true);
    delete (window as Window & { __jacks?: unknown }).__jacks;
    delete (window as Window & { advanceTime?: unknown }).advanceTime;
  });

  const snapshot = () => ({
    coordinates: 'world units; centre origin, x right, y up',
    time,
    stage,
    difficulty: settings.difficulty,
    bountyDuel: settings.bountyDuel,
    arena: { art: arena.art, name: arena.name },
    players: bodies.map((b, p) => ({
      ...b.state(),
      shots: me[p].reps,
      hits: me[p].hits,
      streak: me[p].streak,
      bestStreak: me[p].bestStreak,
      bountyBonus: me[p].bountyBonus,
      coins: me[p].coins,
      weapon: me[p].weapon,
      weaponTimer: me[p].weaponTimer,
      energy: me[p].energy,
      power: { ...me[p].power },
      powerShots: me[p].powerShots,
      powerHits: me[p].powerHits,
      rapid: { ...me[p].rapid },
    })),
    crews: crews.map((c, k) => ({
      ...c,
      attackIn: jackAttackIn(
        invaders.filter((v) => v.zone === k),
        c.wave,
        hard,
      ),
    })),
    drones: invaders
      .filter((v) => v.on || v.dead > 0)
      .map((v) => ({
        x: v.x,
        y: v.y,
        hp: v.hp,
        boss: v.boss,
        bonus: v.bonus,
        kind: v.kind,
        zone: v.zone,
        state: !v.on ? 'breaking' : v.diving ? 'diving' : v.age < 1 + v.delay ? 'arriving' : 'active',
        diveAge: v.diveAge,
        targetPlayer: v.diving ? v.targetP : null,
        parts: v.skin.length,
      })),
    projectiles: pulses
      .filter((p) => p.on)
      .map((p) => ({ x: p.x, y: p.y, dx: p.dx, dy: p.dy, player: p.p, zone: p.zone, power: p.power, weapon: p.weapon })),
    motion: effects.on && !pace.lean && !reduced,
  });

  const advance = (ms: number) => {
    for (let i = 0; i < Math.ceil(ms / (1000 / 60)); i++) {
      forced++;
      update(1 / 60);
    }
  };
  Object.assign(window, { __jacks: { crews, me, invaders, bodies, pulses, pickups, snapshot, advance }, advanceTime: advance });

  const tick = round(hud, ROUND, () => {
    music.stop();
    onEnd(
      team ? Array(n).fill(crews[0].score) : crews.map((c) => c.score),
      me.map((m, p) =>
        [
          `${m.reps} laser blasts`,
          m.reps ? `${Math.round((100 * m.hits) / m.reps)}% accuracy` : '',
          `${m.power.serial} Hyper-Jet Overdrives`,
          `${crews[team ? 0 : p].cleared} perfect waves`,
          m.bestStreak >= 5 ? `Best streak ${m.bestStreak}×` : '',
          m.bountyBonus > 0 ? `+${m.bountyBonus} Sector Bounty` : '',
        ].filter(Boolean),
      ),
    );
  });
  music.start('cosmic', undefined, 0.45);

  const spawnWave = (c: (typeof crews)[number], k: number, t: number) => {
    const formation = jackFormation(c.wave, n, team, c.x, c.half, stage);
    c.inWave = true;
    c.kills = 0;
    c.size = formation.length;
    overlay.cue(formation.some((v) => v.boss) ? '⚠️ MOTHERSHIP APPROACHING' : `WAVE ${c.wave + 1} · READY`, t);
    const cols = team ? 8 : n === 2 ? 4 : stage >= 4 ? 7 : 6;
    formation.forEach((f, idx) => {
      const v = invaders.find((q) => !q.on && q.dead <= 0 && q.kind === f.kind) ?? invaders.find((q) => !q.on && q.dead <= 0);
      if (!v) return;
      Object.assign(v, {
        diving: false,
        diveAge: 0,
        targetP: c.who[idx % c.who.length],
        on: true,
        zone: k,
        x: f.entryX,
        y: f.entryY,
        row: Math.floor(idx / cols),
        col: idx % cols,
        boss: f.boss,
        bonus: f.bonus,
        hp: f.boss ? 8 : 1,
        hurt: 0,
        dead: 0,
        age: 0,
        delay: f.delay,
        entryX: f.entryX,
        entryY: f.entryY,
        toX: f.x,
        toY: f.y,
        baseY: f.y,
      });
    });
  };

  const destroy = (v: Drone) => {
    v.on = false;
    v.dead = 0.72;
  };

  const spawnBolt = (
    p: number,
    muzzle: { x: number; y: number },
    dx: number,
    dy: number,
    power: boolean,
    weapon: GunKind,
  ) => {
    const pulse = pulses.find((q) => !q.on);
    if (!pulse) return;
    const len = Math.max(0.01, Math.hypot(dx, dy));
    const look = power ? 2 : weapon === 'laser' ? 4 : weapon === 'spread' ? 3 : p;
    Object.assign(pulse, {
      on: true,
      x: muzzle.x,
      y: muzzle.y,
      dx: dx / len,
      dy: dy / len,
      life: 1.85,
      p,
      zone: team ? 0 : p,
      power,
      pierce: weapon === 'laser' ? 2 : 1,
      homing: power,
      weapon,
    });
    pulse.e.render!.meshInstances[0].material = pulseLooks[look];
    pulse.trail.render!.meshInstances[0].material = trailLooks[look];
    pulse.root.enabled = true;
  };

  const launch = (p: number, hand: number, dx: number, dy: number, power = false) => {
    const m = me[p];
    const activeWeapon: GunKind = m.weaponTimer > 0 ? m.weapon : 'pulse';
    const muzzle = bodies[p].muzzle(hand);
    spawnBolt(p, muzzle, dx, dy, power, activeWeapon);
    if (!power && activeWeapon === 'spread') {
      const ang = Math.atan2(dy, dx);
      for (const offset of [-0.22, 0.22]) {
        spawnBolt(p, muzzle, Math.cos(ang + offset), Math.sin(ang + offset), false, activeWeapon);
      }
    }
    bodies[p].fire(hand);
    if (power) m.powerShots++;
  };

  const awardBounty = (p: number, c: (typeof crews)[number], x: number, y: number, reason: string, amount: number, motion: boolean) => {
    if (!(n === 2 && !team && settings.bountyDuel)) return;
    me[p].bountyBonus += amount;
    c.score += amount;
    bountyBanner = `⚡ P${p + 1} +${amount} BOUNTY · ${reason}`;
    fireJuice('pickup', { motion, label: '', accentHex: '#fde047', x, y, stopMs: 0, sound: true });
  };

  const dropCapsule = (x: number, y: number, zone: number, c: (typeof crews)[number], forceWeapon = false) => {
    if (pickups.filter((q) => q.on && q.zone === zone).length >= 2) return;
    const pk = pickups.find((q) => !q.on);
    if (!pk) return;
    const pool: PickupKind[] = forceWeapon
      ? ['laser', 'spread', 'nova']
      : c.shields < MAX_LIVES && Math.random() < 0.25
        ? ['heart']
        : ['coin', 'cell', 'spread', 'laser', 'nova'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    pk.kind = kind;
    pk.halo.render!.meshInstances[0].material = pickupMats[kind];
    (Object.keys(pk.icons) as PickupKind[]).forEach((k) => {
      pk.icons[k].enabled = k === kind;
    });
    Object.assign(pk, { on: true, x, y, vy: -2.0, spin: 0, zone });
    pk.e.enabled = true;
  };

  // Taking damage applies full arcade juice (65ms hit-stop, screen shake, red vignette flash, recoil & 22 sparks!)
  // plus drops 1 Heart, drains 28% Reactor Power, halves hot-streak, and drains 3s weapon time!
  const takeHit = (p: number, c: (typeof crews)[number], t: number, hitX: number, hitY: number, motion: boolean) => {
    if (c.invulnerable > 0) return;
    const m = me[p];
    m.streak = Math.floor(m.streak / 2);
    m.energy = Math.max(0, m.energy - 28);
    if (m.weaponTimer > 0) {
      m.weaponTimer = Math.max(0, m.weaponTimer - 3);
      if (m.weaponTimer <= 0) m.weapon = 'pulse';
    }
    m.rapid.remaining = Math.max(0, m.rapid.remaining - 2.5);
    c.shields = Math.max(0, c.shields - 1);
    c.hits++;
    c.lastHit = t;
    c.hitPlayer = p;
    c.invulnerable = 1.5;
    overlay.hit(p, t, c.shields);
    overlay.cue(c.shields ? `💔 HULL HIT · ${c.shields} / 5 HEARTS · POWER DRAINED!` : '💥 SHIELDS BROKEN · REBOOTING 5 ♥', t, 1.7);
    hud.flash('#ff2244');
    hud.shake(1.35);
    hud.pop(hitX, hitY + 0.45, c.shields ? '-1 ♥ · -28 PWR' : 'REBOOT!', '#ff2e4c');
    sfx('impactMetal_heavy', { vol: 0.42 });
    hitSound('laser', 0, 0.28);
    fireJuice('miss', { motion, stopMs: 65, sound: false });
    if (motion) {
      bursts.burst(hitX, hitY, 1.6, '#ff2e4c', 22, 4.4);
      bursts.burst(hitX, hitY, 1.6, '#fde047', 10, 3.2);
    }
  };

  const impact = (v: Drone, p: number, power: boolean, t: number, motion: boolean) => {
    const m = me[p],
      c = crews[team ? 0 : p],
      damage = damageDrone(v.hp, v.boss);
    v.hp = damage.hp;
    v.hurt = 0.18;
    if (power) m.powerHits++;
    else {
      m.hits++;
      earnJackPower(m.power);
    }

    if (motion) {
      bursts.burst(v.x, v.y, 1.4, damage.destroyed ? '#fde047' : power ? '#ffe096' : '#38f9ff', damage.destroyed ? 15 : 5, damage.destroyed ? 4.2 : 1.6);
      if (damage.destroyed) bursts.burst(v.x, v.y, 1.4, '#ff2e93', 7, 3.0);
    }
    if (!damage.destroyed) {
      sfx('impactMetal_light', { vol: 0.14 });
      return;
    }

    if (m.energy < 100) {
      m.energy = Math.min(100, m.energy + 9);
      m.refillUntil = t + 0.35;
    }
    destroy(v);
    c.kills++;
    m.streak++;
    m.bestStreak = Math.max(m.bestStreak, m.streak);

    if (v.bonus) {
      c.score += 3;
      overlay.cue('🛸 UFO DOWN · CATCH DROP!', t, 1.5);
      sfx('powerUp', { vol: 0.42 });
      fireJuice('power', { motion, points: damage.points + 3, label: '+4 DROP!', accentHex: '#c084fc', x: v.x, y: v.y, stopMs: 0, sound: false });
      dropCapsule(v.x, v.y, v.zone, c, true);
    } else if (v.boss) {
      fireJuice('ace', { motion, points: damage.points, label: 'BOSS KO!', accentHex: '#fde047', x: v.x, y: v.y, sound: false });
      awardBounty(p, c, v.x, v.y, 'MOTHERSHIP', 15, motion);
    } else {
      fireJuice(m.streak >= 5 ? 'spin' : 'hit', {
        motion,
        streak: m.streak,
        accentHex: v.kind === 'scout' ? '#a3ff12' : v.kind === 'dart' ? '#ff2e93' : '#fde047',
        stopMs: 0,
        sound: false,
      });
      if (c.kills % 7 === 0) dropCapsule(v.x, v.y, v.zone, c, false);
    }

    const other = c.who.find((q) => q !== p),
      sync = !power && team && other !== undefined && t - me[other].last < 0.33,
      points = damage.points + (sync ? 2 : 0);
    c.score += points;
    if (!v.bonus && !v.boss) {
      hud.pop(v.x, v.y + 0.3, sync ? `DUO +${points}` : `+${points}`, power ? '#fde047' : v.kind === 'dart' ? '#ff85d8' : '#a3ff12');
    }
    sfx(v.boss ? 'impactPlate_heavy' : 'impactMetal_light', { vol: v.boss ? 0.5 : 0.22 });
  };

  const update = (rawDt: number) => {
    if (disposed) return;
    const dt = Math.min(rawDt, 0.05),
      t = tick(rawDt);
    if (t === null) return;
    time = t;
    const now = performance.now();
    if (now - lastWall > 180 && forced === 0) reset();
    lastWall = now;
    forced = 0;

    const fresh = players.slice(0, n).map((pl, p) => pl.present && (sim || (trackingSeen[p] > 0 && now - trackingSeen[p] <= 180)) && now >= guard);
    const motion = effects.on && !pace.lean && !reduced;
    const warp = me.some((m) => m.power.active > 0) ? 2.8 : me.some((m) => m.rapid.remaining > 0 || m.weaponTimer > 0) ? 1.75 : 1;
    arena.update(dt, t, warp, motion);
    bodies.forEach((b, p) => {
      b.setOverdrive(me[p].power.active > 0);
      b.setEnergy(me[p].energy / 100);
      b.update(players[p].rig, fresh[p], dt, t, motion, players[p].lift, players[p].steer);
    });

    crews.forEach((c, k) => {
      const mine = invaders.filter((v) => v.on && v.zone === k);
      if (!c.who.some((p) => fresh[p])) {
        c.who.forEach((p) => {
          me[p].input.reset();
          resetJackGesture(me[p].power);
        });
        return;
      }
      c.invulnerable = Math.max(0, c.invulnerable - dt);
      if (c.shields <= 0) {
        c.who.forEach((p) => me[p].input.reset());
        c.rest -= dt;
        if (c.rest <= 0) {
          c.shields = MAX_LIVES;
          c.who.forEach((p) => (me[p].energy = 100));
          c.invulnerable = 1.4;
          c.rest = 1;
          overlay.cue('5 ♥ SHIELDS ONLINE · BACK IN!', t);
        }
        return;
      }
      if (t >= 0 && !mine.length && !c.inWave && (c.rest -= dt) <= 0) {
        spawnWave(c, k, t);
        c.rest = REST;
      }

      for (const v of mine) {
        if (v.diving) {
          if (!fresh[v.targetP]) continue;
          const pilot = bodies[v.targetP];
          const target = pilot.shieldTarget(),
            before = { x: v.x, y: v.y };
          v.diveAge += dt;
          const swerve = v.row % 2 ? 1.15 : -1.15;
          const next = jackDivePoint({ x: v.diveX, y: v.diveY }, target, v.diveAge / tune.diveDuration, swerve);
          v.x = next.x;
          v.y = next.y;
          if (pilotContact(before, next, target)) {
            destroy(v);
            if (pilot.isDodging()) {
              c.score += 2;
              hud.pop(target.x, target.y + 0.5, 'BARREL DODGE! +2', '#38f9ff');
              fireJuice('pickup', { motion, accentHex: '#38f9ff', x: target.x, y: target.y, stopMs: 0, sound: true });
            } else {
              pilot.react('hit', t);
              takeHit(v.targetP, c, t, target.x, target.y, motion);
              if (c.shields <= 0) {
                mine.forEach(destroy);
                c.inWave = false;
                c.score = Math.max(0, c.score - 5);
                c.rest = 2.2;
                break;
              }
            }
          }
          continue;
        }
        v.age += dt;
        const entry = Math.max(0, Math.min(1, (v.age - v.delay) / 1));
        if (entry < 1) {
          const u = 1 - (1 - entry) ** 3;
          v.x = v.entryX + (v.toX - v.entryX) * u;
          v.y = v.entryY + (v.toY - v.entryY) * u;
          v.baseY = v.toY;
        } else {
          v.baseY -= jackDescentSpeed(c.wave, hard, v.boss) * tune.descentScale * dt;
          const weave = jackWaveOffset(t, c.wave, v.row, v.col, v.boss);
          const rawX = v.toX + weave.dx;
          v.x = Math.max(c.x - c.half + 0.4, Math.min(c.x + c.half - 0.4, rawX));
          v.y = v.baseY + weave.dy;
        }
        if (v.age >= 1 + v.delay && v.y < JACK_DIVE_LINE) {
          const ready = c.who.filter((p) => fresh[p]);
          v.targetP = ready[(v.row + c.wave) % ready.length];
          v.diving = true;
          v.diveAge = 0;
          v.diveX = v.x;
          v.diveY = v.y;
          overlay.cue('⚠️ DIVER SWOOP · STRAFE OR DUCK!', t, 1.1);
        }
      }

      c.who.forEach((p) => {
        const m = me[p],
          pl = players[p];
        if (fresh[p]) {
          stepRapid(m.rapid, dt);
          if (m.weaponTimer > 0) {
            m.weaponTimer = Math.max(0, m.weaponTimer - dt);
            if (m.weaponTimer <= 0) m.weapon = 'pulse';
          }
          // Steady passive Reactor Power recovery (+12%/s; firing drains energy and pickups refill fast!)
          const regenRate = m.rapid.remaining > 0 || m.power.active > 0 ? 28 : 12;
          m.energy = Math.min(100, m.energy + regenRate * dt);
        }
        const rapidBoostOn = m.rapid.remaining > 0;
        const shots = m.input.sample(pl.rig, t, fresh[p] && t >= 0, rapidBoostOn),
          high = jackHandsHigh(pl.rig);
        for (const shot of shots) {
          const activeGun: GunKind = m.weaponTimer > 0 ? m.weapon : 'pulse';
          const cost = rapidBoostOn || m.power.active > 0 ? 0 : activeGun === 'laser' ? 9 : activeGun === 'spread' ? 8 : 4.5;
          if (m.energy < cost) {
            if (t - m.lowPowerCue > 1.0) {
              m.lowPowerCue = t;
              hud.pop(bodies[p].at.x, -2.1, '⚡ LOW POWER', '#f97316');
            }
            continue;
          }
          m.energy = Math.max(0, m.energy - cost);
          const muzzle = bodies[p].muzzle(shot.hand);
          m.reps++;
          m.last = t;
          launch(p, shot.hand, muzzle.dx, Math.max(0.01, muzzle.dy), false);
          hitSound('laser', Math.min(12, (m.reps + m.streak) % 12), 0.22);
        }
        const started = stepJackPower(m.power, dt, { t, fresh: fresh[p] && t >= 0, lift: pl.lift, liftV: pl.liftV, high });
        if (started) {
          m.volley = 0;
          overlay.cue('⚡ OVERDRIVE BARRAGE!', t, 2.4);
          sfx('powerUp', { vol: 0.5 });
          fireJuice('power', { motion, accentHex: '#fde047', stopMs: 0, sound: false });
          enemyShots.forEach((es) => {
            if (es.zone === k) es.on = false;
          });
        }
        m.volley -= dt;
        if (m.power.active > 0 && fresh[p] && m.volley <= 0) {
          m.volley = 0.2;
          const targets = invaders.filter((v) => v.on && v.zone === k && v.age >= 1 + v.delay);
          for (const hand of [0, 1]) {
            const target = targets[(m.powerShots + hand) % Math.max(1, targets.length)],
              muzzle = bodies[p].muzzle(hand);
            if (target) launch(p, hand, target.x - muzzle.x, target.y - muzzle.y, true);
            else launch(p, hand, (hand ? 1 : -1) * 0.3, 1, true);
          }
        }
        hud.p('h', p, '');
      });
      hud.p('s', team ? 0 : k, String(c.score));
    });

    // Multi-pattern readable enemy counter-fire (Single Orbs, Hornet V-Twins, Boss 3-Spread!)
    if (t > 1.2 && (fireClock -= dt) <= 0) {
      fireClock = Math.max(0.68, (1.45 - stage * 0.14) / tune.descentScale);
      crews.forEach((c, k) => {
        if (c.shields <= 0) return;
        const shooters = invaders.filter((v) => v.on && v.zone === k && !v.diving && v.age >= 1 + v.delay && (v.boss || v.kind === 'orb' || v.kind === 'dart'));
        if (!shooters.length) return;
        const s = shooters[Math.floor(Math.random() * shooters.length)];
        const ready = c.who.filter((p) => fresh[p]);
        const target = ready.length ? bodies[ready[0]].shieldTarget() : { x: c.x, y: -3 };
        const dx = target.x - s.x;
        const baseVx = Math.max(-1.3, Math.min(1.3, dx * 0.25));
        const offsets = s.boss ? [-0.9, 0, 0.9] : s.kind === 'dart' ? [-0.45, 0.45] : [0];
        for (const off of offsets) {
          const shot = enemyShots.find((q) => !q.on);
          if (!shot) break;
          Object.assign(shot, { on: true, x: s.x, y: s.y - 0.28, vx: baseVx + off, vy: -3.9 * tune.descentScale, zone: k });
          shot.e.enabled = true;
        }
      });
    }

    // Periodic escort dive sweeps so waves keep high-adrenaline movement pressure!
    if (t > 2.2 && (diveClock -= dt) <= 0) {
      diveClock = Math.max(3.2, 5.2 - stage * 0.35);
      crews.forEach((c, k) => {
        if (c.shields <= 0) return;
        const divingNow = invaders.filter((v) => v.on && v.zone === k && v.diving).length;
        if (divingNow >= (stage >= 2 ? 2 : 1)) return;
        const divers = invaders.filter((v) => v.on && v.zone === k && !v.diving && !v.boss && v.age >= 1 + v.delay);
        if (!divers.length) return;
        const d = divers[Math.floor(Math.random() * divers.length)];
        d.targetP = c.who[Math.floor(Math.random() * c.who.length)];
        d.diving = true;
        d.diveAge = 0;
        d.diveX = d.x;
        d.diveY = d.y;
        overlay.cue('⚠️ DIVER SWOOP · STRAFE OR DUCK!', t, 1.1);
      });
    }

    for (const shot of enemyShots) {
      if (!show(shot.e, shot.on)) continue;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.e.setLocalPosition(shot.x, shot.y, 1.4);
      const scalePulse = 1 + 0.18 * Math.sin(t * 20);
      shot.e.setLocalScale(scalePulse, scalePulse, scalePulse);
      const ownerC = crews[team ? 0 : shot.zone];
      const victim = ownerC.who.find((p) => fresh[p] && Math.hypot(bodies[p].shieldTarget().x - shot.x, shot.y - bodies[p].shieldTarget().y) < 0.62);
      if (victim !== undefined) {
        shot.on = false;
        const pilot = bodies[victim];
        if (pilot.isDodging()) {
          ownerC.score += 2;
          hud.pop(shot.x, shot.y + 0.3, 'DODGED! +2', '#38f9ff');
          fireJuice('pickup', { motion, accentHex: '#38f9ff', x: shot.x, y: shot.y, stopMs: 0, sound: true });
        } else if (ownerC.invulnerable <= 0) {
          pilot.react('hit', t);
          takeHit(victim, ownerC, t, shot.x, shot.y, motion);
          if (ownerC.shields <= 0) {
            invaders.forEach((v) => { if (v.on && v.zone === shot.zone) destroy(v); });
            ownerC.inWave = false;
            ownerC.score = Math.max(0, ownerC.score - 5);
            ownerC.rest = 2.2;
          }
        }
      } else if (shot.y < -4.8 || Math.abs(shot.x) > 9) {
        shot.on = false;
      }
    }

    // Distinct 3D Power Capsules, Coins, Hearts & Reactor Cells (`cell`, `coin`, `heart`, `spread`, `laser`, `nova`)
    for (const pk of pickups) {
      if (!show(pk.e, pk.on)) continue;
      pk.y += pk.vy * dt;
      pk.spin += dt * 190;
      const ownerC = crews[team ? 0 : pk.zone];
      const activePid = ownerC.who.find((p) => fresh[p]);
      if (activePid !== undefined && pk.y < -0.4 && Math.abs(bodies[activePid].shieldTarget().x - pk.x) < 1.9) {
        pk.x += (bodies[activePid].shieldTarget().x - pk.x) * Math.min(1, dt * 4.8);
      }
      pk.e.setLocalPosition(pk.x, pk.y, 1.35);
      pk.e.setLocalEulerAngles(0, pk.spin, 0);
      pk.halo.setLocalEulerAngles(0, -pk.spin * 1.4, 0);
      const pulseHalo = 1 + 0.16 * Math.sin(t * 9 + pk.x);
      pk.halo.setLocalScale(pulseHalo, pulseHalo, 1);

      const catcher = ownerC.who.find((p) => fresh[p] && Math.hypot(bodies[p].shieldTarget().x - pk.x, pk.y - -2.8) < 1.5);
      if (catcher !== undefined) {
        pk.on = false;
        const m = me[catcher];
        if (pk.kind === 'heart') {
          m.energy = Math.min(100, m.energy + 30);
          m.refillUntil = t + 0.7;
          if (ownerC.shields < MAX_LIVES) {
            ownerC.shields++;
            hud.pop(pk.x, pk.y + 0.35, '+1 ♥ · +30 PWR', '#ff2e93');
          } else {
            ownerC.score += 10;
            hud.pop(pk.x, pk.y + 0.35, 'MAX ♥ +10', '#fde047');
          }
          if (motion) bursts.burst(pk.x, pk.y, 1.4, '#ff2e93', 14, 3.4);
        } else if (pk.kind === 'coin') {
          m.coins++;
          m.energy = Math.min(100, m.energy + 30);
          m.refillUntil = t + 0.7;
          ownerC.score += 5;
          hud.pop(pk.x, pk.y + 0.35, '🪙 +5 · +30 PWR', '#fde047');
          if (motion) bursts.burst(pk.x, pk.y, 1.4, '#fde047', 12, 3.0);
        } else if (pk.kind === 'cell') {
          m.energy = Math.min(100, m.energy + 55);
          m.refillUntil = t + 0.85;
          hud.pop(pk.x, pk.y + 0.35, '🔋 +55% POWER!', '#38f9ff');
          overlay.cue('🔋 REACTOR RECHARGED +55%!', t, 1.2);
          if (motion) bursts.burst(pk.x, pk.y, 1.4, '#38f9ff', 14, 3.2);
        } else if (pk.kind === 'nova') {
          m.energy = 100;
          m.refillUntil = t + 1.0;
          grantRapid(m.rapid);
          enemyShots.forEach((es) => { if (es.zone === pk.zone) es.on = false; });
          const bombed = invaders.filter((v) => v.on && v.zone === pk.zone && !v.boss);
          bombed.slice(0, 3).forEach((v) => impact(v, catcher, true, t, motion));
          hud.flash('#ffffff');
          hud.shake(1.1);
          hud.pop(pk.x, pk.y + 0.4, '⚡ NOVA FULL POWER!', '#fde047');
        } else {
          m.weapon = pk.kind;
          m.weaponTimer = 6;
          m.energy = Math.min(100, m.energy + 35);
          m.refillUntil = t + 0.75;
          const tag = pk.kind === 'laser' ? '💠 RAIL LASER 6s!' : '🔱 3-WAY SPREAD 6s!';
          hud.pop(pk.x, pk.y + 0.4, tag, '#38f9ff');
          overlay.cue(tag, t, 1.5);
          if (motion) bursts.burst(pk.x, pk.y, 1.4, pk.kind === 'laser' ? '#38f9ff' : '#c084fc', 14, 3.4);
        }
        fireJuice('pickup', { motion, accentHex: '#fde047', x: pk.x, y: pk.y, stopMs: 0, sound: true });
      } else if (pk.y < -4.6) {
        pk.on = false;
      }
    }

    for (const pulse of pulses) {
      if (!pulse.on) continue;
      const x = pulse.x,
        y = pulse.y,
        speed = pulse.power ? 20 : pulse.weapon === 'laser' ? 24 : tune.pulseSpeed;

      // Golden Homing Seeker guidance curves gently mid-flight toward nearest enemy!
      if (pulse.homing && !pulse.power) {
        const prey = invaders.find((v) => v.on && v.zone === pulse.zone && v.age >= 1 + v.delay);
        if (prey) {
          const tx = prey.x - pulse.x, ty = prey.y - pulse.y, tl = Math.hypot(tx, ty) || 1;
          pulse.dx += ((tx / tl) - pulse.dx) * Math.min(1, dt * 6);
          pulse.dy += ((ty / tl) - pulse.dy) * Math.min(1, dt * 6);
          const nrm = Math.hypot(pulse.dx, pulse.dy) || 1;
          pulse.dx /= nrm;
          pulse.dy /= nrm;
        }
      }

      pulse.x += pulse.dx * speed * dt;
      pulse.y += pulse.dy * speed * dt;
      pulse.life -= dt;
      const hit = pulseContact(
        invaders
          .filter((v) => v.on && v.zone === pulse.zone && v.age >= 1 + v.delay)
          .map((v) => ({ x: v.x, y: v.y, r: v.boss ? 0.85 : 0.46, v })),
        x,
        y,
        pulse.x,
        pulse.y,
      );
      if (hit) {
        impact(hit.v, pulse.p, pulse.power, t, motion);
        pulse.pierce--;
        if (pulse.pierce <= 0) pulse.on = false;
      }
      if (pulse.life <= 0 || Math.abs(pulse.x) > 9 || pulse.y > 6 || pulse.y < -5) pulse.on = false;
      show(pulse.root, pulse.on);
      if (pulse.on) {
        pulse.root.setLocalPosition(pulse.x, pulse.y, 1.5);
        const yLen = pulse.weapon === 'laser' ? 1.85 : pulse.power ? 1.35 : 1;
        pulse.e.setLocalScale(pulse.power ? 1.4 : 1, yLen, 1);
        pulse.e.setLocalEulerAngles(0, 0, (Math.atan2(pulse.dy, pulse.dx) * 180) / Math.PI - 90);
        pulse.trail.setLocalPosition(-pulse.dx * 0.25, -pulse.dy * 0.25, -0.01);
        pulse.trail.setLocalEulerAngles(0, 0, (Math.atan2(pulse.dy, pulse.dx) * 180) / Math.PI);
        pulse.trail.setLocalScale(0.65 * yLen, 0.045, 1);
      }
    }

    crews.forEach((c, k) => {
      if (c.shields <= 0 || !c.inWave || invaders.some((v) => v.on && v.zone === k)) return;
      c.inWave = false;
      const perfect = c.kills === c.size;
      if (perfect) {
        c.score += 10;
        c.cleared++;
        sfx('confirmation', { vol: 0.45 });
        if (n === 2 && !team && settings.bountyDuel) {
          awardBounty(k, c, c.x, 1.5, 'WAVE CLEAR', 5, motion);
        }
      }
      c.wave++;
      c.rest = REST;
      overlay.cue(perfect ? '🏆 SECTOR CLEAR · +10' : 'NEXT WAVE · LOCK & LOAD', t, 2.5);
    });

    for (const v of invaders) {
      if (!show(v.e, v.on || v.dead > 0)) continue;
      if (v.bonus) {
        v.body.render!.meshInstances[0].material = bonusHull;
      } else if (v.boss) {
        v.body.render!.meshInstances[0].material = crimHull;
      } else {
        v.body.render!.meshInstances[0].material =
          v.kind === 'scout' ? limeHull : v.kind === 'dart' ? magHull : crimHull;
      }
      v.badge.enabled = v.on && (v.bonus || v.boss);
      if (v.badge.enabled && motion) v.badge.setLocalEulerAngles(0, 0, t * 140);
      v.hurt = Math.max(0, v.hurt - dt);
      // Compact enemy scale (`0.72` base, `1.38` Boss) opens massive arena space for flying & dodging!
      const s = (v.boss ? 1.38 : 0.72) * (1 + v.hurt * 0.4);
      v.e.setLocalPosition(v.x, v.y, 0.9);
      v.e.setLocalScale(s, s, s);
      v.e.setLocalEulerAngles(
        v.diving ? Math.min(35, v.diveAge * 30) : 0,
        motion ? Math.sin(t * 2.1 + v.row) * 14 : 0,
        v.diving
          ? (Math.atan2(bodies[v.targetP].shieldTarget().y - v.y, bodies[v.targetP].shieldTarget().x - v.x) * 180) / Math.PI + 90
          : motion
            ? Math.sin(t * 2.4 + v.x) * 5
            : 0,
      );
      if (v.on && motion) {
        const flap = Math.sin(t * 9 + v.row) * 14;
        v.wings.forEach((w, side) => w.setLocalEulerAngles(0, 0, (side ? 1 : -1) * (16 + flap)));
      }
      if (v.dead > 0) v.dead = Math.max(0, v.dead - dt);
      v.skin.forEach((part, j) => {
        const home = v.home[j];
        if (v.on) {
          part.setLocalPosition(home.position);
          part.setLocalScale(home.scale);
          part.setLocalEulerAngles(home.rotation);
        } else {
          const a = 1 - v.dead / 0.72,
            side = j % 2 ? -1 : 1;
          part.setLocalPosition(
            home.position.x + (motion ? side * a * (0.6 + j * 0.08) : 0),
            home.position.y + (motion ? a * 0.85 - a * a * 2.2 : 0),
            home.position.z,
          );
          part.setLocalEulerAngles(home.rotation.x, home.rotation.y, motion ? home.rotation.z + side * a * 180 : home.rotation.z);
          const sc = Math.max(0, 1 - a * a);
          part.setLocalScale(home.scale.x * sc, home.scale.y * sc, home.scale.z * sc);
        }
      });
    }

    rays.forEach((ray, i) => {
      const p = i >> 1,
        h = i % 2,
        target = bodies[p].aim(h),
        on = fresh[p] && !!target?.ready;
      show(markers[i], on);
      if (on) {
        markers[i].setLocalPosition(target!.x, target!.y, 2.9);
        const mk = 1 + me[p].input.progress(h) * 0.55;
        markers[i].setLocalScale(mk, mk, 1);
      }
      if (!show(ray, on)) return;
      const m = bodies[p].muzzle(h),
        len = Math.min(1.8, Math.hypot(target!.x - m.x, target!.y - m.y));
      ray.setLocalPosition(m.x + (m.dx * len) / 2, m.y + (m.dy * len) / 2, 2.8);
      ray.setLocalEulerAngles(0, 0, (Math.atan2(m.dy, m.dx) * 180) / Math.PI);
      ray.setLocalScale(len / 2, 0.008, 1);
      fade(ray, 0.25);
    });

    overlay.update(
      t,
      crews.map((c, k) => ({
        ...c,
        attackIn: jackAttackIn(
          invaders.filter((v) => v.zone === k),
          c.wave,
          hard,
        ),
        bossHp: invaders.find((v) => v.on && v.boss && v.zone === k)?.hp ?? 0,
      })),
      fresh,
      bodies.map((b) => [0, 1].map((h) => !!b.aim(h)?.ready)),
      invaders.filter((v) => v.on).length,
      me.map((m) => m.power),
      me.map((m) => m.rapid),
      me.map((m) => m.streak),
      bountyBanner,
      me.map((m) => ({ kind: m.weapon, remaining: m.weaponTimer })),
      me.map((m) => ({ pct: m.energy, refill: t < m.refillUntil })),
    );
    bursts.update(dt);
    passed(Math.max(...crews.map((c) => c.score)));
    music.intensity(me.some((m) => m.power.active > 0) ? 0.85 : 0.35 + Math.min(0.45, invaders.filter((v) => v.on && v.y < 2).length / 8));
  };

  return update;
}
