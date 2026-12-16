// Tracked Twin-Thruster Galaxia Starfighters, voxel alien squadrons, spread lasers & Overdrive beams.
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
import { jackHud } from '../jack-hud.ts';
import { effects, pace } from '../pace.ts';
import { flat, lit, node, shapes, show, fade } from '../engine.ts';
import { bestLine, bursts as makeBursts, hitSound, hitStop, music, round, sfx, zoneHalf, zoneX, type Game } from '../kit.ts';

const ROUND = 70,
  REST = 2.6,
  POOL = 64;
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
type Pickup = { on: boolean; x: number; y: number; vy: number; spin: number; zone: number; p: number; kind: 'coin' | 'heart'; e: Entity };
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

  // Crisp saturated Galaga/Pixel-Voxel alien palette (Lime Scout, Magenta Hornet, Crimson Viper, Holo UFO)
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

  const boxBody = shapes.box(0.56, 0.34, 0.26);
  const wingBox = shapes.box(0.24, 0.32, 0.14);
  const clawBox = shapes.box(0.14, 0.22, 0.16);
  const eyeDot = shapes.box(0.08, 0.08, 0.04);

  const invaders: Drone[] = Array.from({ length: POOL }, (_, i) => {
    const kind = (['scout', 'dart', 'orb'] as const)[i % 3];
    const e = node(scene.root);
    e.name = `jack-drone-${i}`;

    const mainMat = kind === 'scout' ? limeHull : kind === 'dart' ? magHull : crimHull;
    const subMat = kind === 'scout' ? limeWing : kind === 'dart' ? magWing : crimWing;
    const eyeMat = kind === 'dart' ? eyeGold : eyeCyan;

    // Central pixel alien thorax
    const body = node(e, boxBody, mainMat);
    if (kind === 'dart') body.setLocalScale(1.05, 0.85, 0.9);
    else if (kind === 'orb') body.setLocalScale(0.95, 1.0, 0.95);
    const skin: Entity[] = [body];
    const wings: Entity[] = [];

    // Pixel visor + dual glowing eyes + crest
    skin.push(node(e, shapes.box(0.38, 0.12, 0.08), visorDark, [0, 0.03, 0.14]));
    skin.push(node(e, eyeDot, eyeMat, [-0.11, 0.04, 0.18]), node(e, eyeDot, eyeMat, [0.11, 0.04, 0.18]));
    skin.push(node(e, shapes.box(kind === 'orb' ? 0.32 : 0.18, 0.16, 0.16), mainMat, [0, 0.24, 0]));

    // Flapping Galaga wings & bottom pincers
    for (const side of [-1, 1]) {
      const wing = node(e, wingBox, subMat, [side * 0.36, 0.06, -0.02]);
      wing.setLocalEulerAngles(0, 0, side * (kind === 'dart' ? 28 : 14));
      wings.push(wing);
      skin.push(wing);
      skin.push(node(e, clawBox, subMat, [side * 0.18, -0.25, 0]));
    }

    // Power UFO rotating halo badge (lightning pickup indicator)
    const badge = node(e, shapes.ring(0.52, 0.59, 28), bonusGold, [0, 0, 0.45]);
    badge.name = `jack-power-halo-${i}`;
    badge.enabled = false;
    const bolt = node(badge, shapes.box(0.075, 0.26, 0.02), bonusGold, [0, 0, 0.03]);
    bolt.setLocalEulerAngles(0, 0, -24);
    node(badge, shapes.box(0.18, 0.06, 0.02), bonusGold, [0, 0, 0.04]);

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

  // Glowing vertical arcade laser bolts (cyan P1, hot magenta P2, solar gold Starfall, electric violet Rapid)
  const boltGeo = shapes.box(0.085, 0.42, 0.08);
  const pulseLooks = [flat('#38f9ff'), flat('#ff2e93'), flat('#fde047'), flat('#c084fc')];
  const trailLooks = [
    flat('#7dd3fc', { opacity: 0.6 }),
    flat('#f472b6', { opacity: 0.6 }),
    flat('#f59e0b', { opacity: 0.72 }),
    flat('#a855f7', { opacity: 0.68 }),
  ];
  const pulses = Array.from({ length: 128 }, (_, i) => {
    const root = node(scene.root),
      e = node(root, boltGeo, pulseLooks[0]),
      trail = node(root, shapes.quad(1, 1), trailLooks[0]);
    root.name = `jack-pulse-${i}`;
    root.enabled = false;
    return { on: false, root, e, trail, x: 0, y: 0, dx: 0, dy: 1, life: 0, p: 0, zone: 0, power: false };
  });

  // Falling pixel coins / heart pickups from defeated aliens
  const coinMat = flat('#fde047');
  const heartMat = flat('#ff2e93');
  const pickups: Pickup[] = Array.from({ length: 12 }, (_, i) => {
    const e = node(scene.root, shapes.cylinder(0.18, 0.06, 16), coinMat);
    e.name = `jack-pickup-${i}`;
    e.setLocalEulerAngles(90, 0, 0);
    e.enabled = false;
    return { on: false, x: 0, y: 0, vy: -2.6, spin: 0, zone: 0, p: 0, kind: 'coin', e };
  });

  // Incoming alien plasma bolts that players dodge by strafing or Duck Barrel-Roll!
  const enemyOrbMat = flat('#ff4d4d');
  const enemyCoreMat = flat('#fde047');
  const enemyShots: EnemyShot[] = Array.from({ length: 18 }, (_, i) => {
    const e = node(scene.root, shapes.sphere(0.14, 10), enemyOrbMat);
    e.name = `jack-enemy-shot-${i}`;
    node(e, shapes.sphere(0.07, 8), enemyCoreMat);
    e.enabled = false;
    return { on: false, x: 0, y: 0, vx: 0, vy: -3.6, zone: 0, e };
  });
  let fireClock = 1.8;

  const markers = Array.from({ length: n * 2 }, (_, i) => {
    const root = node(scene.root);
    root.name = `jack-aim-${i}`;
    const look = flat(i >> 1 ? '#ff2e93' : '#38f9ff');
    node(root, shapes.ring(0.12, 0.16, 24), look);
    node(root, shapes.box(0.09, 0.022, 0.01), look, [-0.21, 0, 0]);
    node(root, shapes.box(0.09, 0.022, 0.01), look, [0.21, 0, 0]);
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
    shields: 3,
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
      .map((p) => ({ x: p.x, y: p.y, dx: p.dx, dy: p.dy, player: p.p, zone: p.zone, power: p.power })),
    motion: effects.on && !pace.lean && !reduced,
  });

  const advance = (ms: number) => {
    for (let i = 0; i < Math.ceil(ms / (1000 / 60)); i++) {
      forced++;
      update(1 / 60);
    }
  };
  Object.assign(window, { __jacks: { crews, me, invaders, bodies, pulses, snapshot, advance }, advanceTime: advance });

  const tick = round(hud, ROUND, () => {
    music.stop();
    onEnd(
      team ? Array(n).fill(crews[0].score) : crews.map((c) => c.score),
      me.map((m, p) =>
        [
          `${m.reps} laser blasts`,
          m.reps ? `${Math.round((100 * m.hits) / m.reps)}% accuracy` : '',
          `${m.power.serial} Overdrive Starfalls`,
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
    formation.forEach((f, idx) => {
      const v = invaders.find((q) => !q.on && q.dead <= 0 && q.kind === f.kind) ?? invaders.find((q) => !q.on && q.dead <= 0);
      if (!v) return;
      const col = idx % (team ? 8 : n === 2 ? 4 : stage >= 4 ? 7 : 6);
      const row = Math.floor(idx / (team ? 8 : n === 2 ? 4 : stage >= 4 ? 7 : 6));
      Object.assign(v, {
        diving: false,
        diveAge: 0,
        targetP: c.who[idx % c.who.length],
        on: true,
        zone: k,
        x: f.entryX,
        y: f.entryY,
        row,
        col,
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

  const spawnBolt = (p: number, muzzle: { x: number; y: number }, dx: number, dy: number, power: boolean, rapid: boolean) => {
    const pulse = pulses.find((q) => !q.on);
    if (!pulse) return;
    const len = Math.max(0.01, Math.hypot(dx, dy));
    const look = power ? 2 : rapid ? 3 : p;
    Object.assign(pulse, { on: true, x: muzzle.x, y: muzzle.y, dx: dx / len, dy: dy / len, life: 1.8, p, zone: team ? 0 : p, power });
    pulse.e.render!.meshInstances[0].material = pulseLooks[look];
    pulse.trail.render!.meshInstances[0].material = trailLooks[look];
    pulse.root.enabled = true;
  };

  const launch = (p: number, hand: number, dx: number, dy: number, power = false, rapid = false) => {
    const muzzle = bodies[p].muzzle(hand);
    spawnBolt(p, muzzle, dx, dy, power, rapid);
    // Triple-Spread fan volley during Rapid UFO Power-up!
    if (rapid && !power) {
      const ang = Math.atan2(dy, dx);
      for (const offset of [-0.19, 0.19]) {
        spawnBolt(p, muzzle, Math.cos(ang + offset), Math.sin(ang + offset), false, true);
      }
    }
    bodies[p].fire(hand);
    if (power) me[p].powerShots++;
  };

  const awardBounty = (p: number, c: (typeof crews)[number], x: number, y: number, reason: string, amount: number, motion: boolean) => {
    if (!(n === 2 && !team && settings.bountyDuel)) return;
    me[p].bountyBonus += amount;
    c.score += amount;
    bountyBanner = `⚡ P${p + 1} +${amount} BOUNTY · ${reason}`;
    fireJuice('pickup', { motion, label: '', accentHex: '#fde047', x, y, stopMs: 0, sound: true });
  };

  const dropCoin = (x: number, y: number, zone: number, p: number, c: (typeof crews)[number]) => {
    const pk = pickups.find((q) => !q.on);
    if (!pk) return;
    const isHeart = c.shields < 3 && Math.random() < 0.35;
    pk.kind = isHeart ? 'heart' : 'coin';
    pk.e.render!.meshInstances[0].material = isHeart ? heartMat : coinMat;
    Object.assign(pk, { on: true, x, y, vy: -2.4, spin: 0, zone, p });
    pk.e.enabled = true;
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

    destroy(v);
    c.kills++;
    m.streak++;
    m.bestStreak = Math.max(m.bestStreak, m.streak);

    if (v.bonus) {
      grantRapid(m.rapid);
      overlay.cue('⚡ TRIPLE SPREAD · 5s', t, 1.8);
      sfx('powerUp', { vol: 0.45 });
      fireJuice('power', { motion, points: damage.points, label: 'TRIPLE 5s!', accentHex: '#c084fc', x: v.x, y: v.y, stopMs: 0, sound: false });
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
      if (c.kills % 4 === 0) dropCoin(v.x, v.y, v.zone, p, c);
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
    const warp = me.some((m) => m.power.active > 0) ? 2.8 : me.some((m) => m.rapid.remaining > 0) ? 1.7 : 1;
    arena.update(dt, t, warp, motion);
    bodies.forEach((b, p) => {
      b.setOverdrive(me[p].power.active > 0);
      b.update(players[p].rig, fresh[p], dt, t, motion, players[p].lift);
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
          c.shields = 3;
          c.invulnerable = 1.2;
          c.rest = 1;
          overlay.cue('SHIELDS ONLINE · BACK IN', t);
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
          const swerve = v.row % 2 ? 1.2 : -1.2;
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
              pilot.react('shield', t);
              if (c.invulnerable <= 0) {
                me[v.targetP].streak = 0;
                c.shields = Math.max(0, c.shields - 1);
                c.hits++;
                c.lastHit = t;
                c.hitPlayer = v.targetP;
                c.invulnerable = 1.25;
                overlay.hit(v.targetP, t, c.shields);
                overlay.cue(c.shields ? `HULL HIT · ${c.shields} HEARTS LEFT` : 'SHIELDS BROKEN · REBOOTING', t, 1.5);
                sfx('impactMetal_heavy', { vol: 0.3 });
                fireJuice('miss', { motion, stopMs: 0, sound: false });
                if (motion) bursts.burst(target.x, target.y, 1.6, '#ff2e93', 14, 3.2);
                if (c.shields <= 0) {
                  mine.forEach(destroy);
                  c.inWave = false;
                  c.score = Math.max(0, c.score - 5);
                  c.rest = 2.5;
                  break;
                }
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
          // Living dynamic Galaga formation choreography + steady vertical pressure!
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
        if (fresh[p]) stepRapid(m.rapid, dt);
        const shots = m.input.sample(pl.rig, t, fresh[p] && t >= 0, m.rapid.remaining > 0),
          high = jackHandsHigh(pl.rig);
        for (const shot of shots) {
          const muzzle = bodies[p].muzzle(shot.hand);
          m.reps++;
          m.last = t;
          launch(p, shot.hand, muzzle.dx, Math.max(0.01, muzzle.dy), false, m.rapid.remaining > 0);
          hitSound('laser', Math.min(12, (m.reps + m.streak) % 12), 0.22);
        }
        const started = stepJackPower(m.power, dt, { t, fresh: fresh[p] && t >= 0, lift: pl.lift, liftV: pl.liftV, high });
        if (started) {
          m.volley = 0;
          overlay.cue('⚡ OVERDRIVE BARRAGE!', t, 2.4);
          sfx('powerUp', { vol: 0.5 });
          fireJuice('power', { motion, accentHex: '#fde047', stopMs: 0, sound: false });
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

    // Periodic alien counter-fire orbs (Crimson Aces & Bosses fire readable red plasma down into lanes!)
    if (t > 1.5 && (fireClock -= dt) <= 0) {
      fireClock = Math.max(0.85, (2.2 - stage * 0.22) / tune.descentScale);
      crews.forEach((c, k) => {
        if (c.shields <= 0) return;
        const shooters = invaders.filter((v) => v.on && v.zone === k && !v.diving && v.age >= 1 + v.delay && (v.boss || v.kind === 'orb' || v.kind === 'dart'));
        if (!shooters.length) return;
        const s = shooters[Math.floor(Math.random() * shooters.length)];
        const shot = enemyShots.find((q) => !q.on);
        if (!shot) return;
        const ready = c.who.filter((p) => fresh[p]);
        const target = ready.length ? bodies[ready[0]].shieldTarget() : { x: c.x, y: -3 };
        const dx = target.x - s.x;
        const vx = Math.max(-1.2, Math.min(1.2, dx * 0.28));
        Object.assign(shot, { on: true, x: s.x, y: s.y - 0.3, vx, vy: -3.4 * tune.descentScale, zone: k });
        shot.e.enabled = true;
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
      const victim = ownerC.who.find((p) => fresh[p] && Math.hypot(bodies[p].shieldTarget().x - shot.x, shot.y - bodies[p].shieldTarget().y) < 0.72);
      if (victim !== undefined) {
        shot.on = false;
        const pilot = bodies[victim];
        if (pilot.isDodging()) {
          ownerC.score += 2;
          hud.pop(shot.x, shot.y + 0.3, 'DODGED! +2', '#38f9ff');
          fireJuice('pickup', { motion, accentHex: '#38f9ff', x: shot.x, y: shot.y, stopMs: 0, sound: true });
        } else if (ownerC.invulnerable <= 0) {
          pilot.react('shield', t);
          me[victim].streak = 0;
          ownerC.shields = Math.max(0, ownerC.shields - 1);
          ownerC.hits++;
          ownerC.lastHit = t;
          ownerC.hitPlayer = victim;
          ownerC.invulnerable = 1.25;
          overlay.hit(victim, t, ownerC.shields);
          overlay.cue(ownerC.shields ? '⚠️ PLASMA HIT · STRAFE OR DUCK!' : 'SHIELDS BROKEN · REBOOTING', t, 1.5);
          sfx('impactMetal_heavy', { vol: 0.28 });
          fireJuice('miss', { motion, stopMs: 0, sound: false });
          if (motion) bursts.burst(shot.x, shot.y, 1.5, '#ff4d4d', 12, 3);
        }
      } else if (shot.y < -4.8) {
        shot.on = false;
      }
    }

    // Update falling coins / hearts
    for (const pk of pickups) {
      if (!show(pk.e, pk.on)) continue;
      pk.y += pk.vy * dt;
      pk.spin += dt * 360;
      pk.e.setLocalPosition(pk.x, pk.y, 1.3);
      pk.e.setLocalEulerAngles(90, pk.spin, 0);
      const ownerC = crews[team ? 0 : pk.zone];
      const catcher = ownerC.who.find((p) => fresh[p] && Math.hypot(bodies[p].shieldTarget().x - pk.x, pk.y - -2.8) < 1.35);
      if (catcher !== undefined) {
        pk.on = false;
        if (pk.kind === 'heart') {
          ownerC.shields = Math.min(3, ownerC.shields + 1);
          hud.pop(pk.x, pk.y + 0.3, '+1UP ♥', '#ff2e93');
        } else {
          me[catcher].coins++;
          ownerC.score += 3;
          hud.pop(pk.x, pk.y + 0.3, '🪙 +3', '#fde047');
        }
        fireJuice('pickup', { motion, accentHex: pk.kind === 'heart' ? '#ff2e93' : '#fde047', x: pk.x, y: pk.y, stopMs: 0, sound: true });
      } else if (pk.y < -4.6) {
        pk.on = false;
      }
    }

    for (const pulse of pulses) {
      if (!pulse.on) continue;
      const x = pulse.x,
        y = pulse.y,
        speed = pulse.power ? 19 : tune.pulseSpeed;
      pulse.x += pulse.dx * speed * dt;
      pulse.y += pulse.dy * speed * dt;
      pulse.life -= dt;
      const hit = pulseContact(
        invaders
          .filter((v) => v.on && v.zone === pulse.zone && v.age >= 1 + v.delay)
          .map((v) => ({ x: v.x, y: v.y, r: v.boss ? 1.05 : v.kind === 'orb' ? 0.48 : 0.58, v })),
        x,
        y,
        pulse.x,
        pulse.y,
      );
      if (hit) {
        impact(hit.v, pulse.p, pulse.power, t, motion);
        pulse.on = false;
      }
      if (pulse.life <= 0 || Math.abs(pulse.x) > 9 || pulse.y > 6 || pulse.y < -5) pulse.on = false;
      show(pulse.root, pulse.on);
      if (pulse.on) {
        pulse.root.setLocalPosition(pulse.x, pulse.y, 1.5);
        pulse.e.setLocalScale(pulse.power ? 1.45 : 1, pulse.power ? 1.3 : 1, 1);
        pulse.e.setLocalEulerAngles(0, 0, (Math.atan2(pulse.dy, pulse.dx) * 180) / Math.PI - 90);
        pulse.trail.setLocalPosition(-pulse.dx * 0.25, -pulse.dy * 0.25, -0.01);
        pulse.trail.setLocalEulerAngles(0, 0, (Math.atan2(pulse.dy, pulse.dx) * 180) / Math.PI);
        pulse.trail.setLocalScale(0.65, 0.045, 1);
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
      const s = (v.boss ? 1.85 : 1) * (1 + v.hurt * 0.42);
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
    );
    bursts.update(dt);
    passed(Math.max(...crews.map((c) => c.score)));
    music.intensity(me.some((m) => m.power.active > 0) ? 0.85 : 0.35 + Math.min(0.45, invaders.filter((v) => v.on && v.y < 2).length / 8));
  };

  return update;
}
