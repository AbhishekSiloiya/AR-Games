import { sfx, whoosh, type Game, type PauseChange } from '../../kit.ts';
import { effects } from '../../pace.ts';
import { players, poseSamples, setPlayers, sim } from '../../pose.ts';
import { createTennisArena, preloadTennisCourt } from './tennis-arena.ts';
import { createTennisAthlete, preloadTennisAthlete } from './tennis-athlete.ts';
import { callUmpire, playCourtBounce, playTennisHit, setTennisMusicIntensity, startTennisMusic, stopTennisMusic } from './tennis-audio.ts';
import { athleteOf } from './tennis-cast.ts';
import { createTennisHud } from './tennis-hud.ts';
import { calibrateBodyProportions, sortDoublesPlayers, tennisMotionTracker, type BodyCalibration } from './tennis-motion.ts';
import { activeTennisSkin, recordTennisMatch } from './tennis-progression.ts';
import {
  createTennisController,
  createMatchScore,
  type CourtPoint,
  newTennisState,
  racketContactRadius,
  type PlayerSwingInput,
} from './tennis-rules.ts';
import { activeTennisSettings, dominantHandIndex, type TennisSettings } from './tennis-settings.ts';
import { TENNIS_SURFACES } from './tennis-surfaces.ts';

export const view = {
  position: [0, 3.8, 18.8] as [number, number, number],
  fov: 46,
  near: 0.2,
  far: 160,
  lookAt: [0, 0.9, -2.5] as [number, number, number],
};

/** Warm only the selected venue and cast while the camera opens / player calibrates. */
export async function prewarmTennisAssets(cfg:TennisSettings) {
  const ids=cfg.teamMode==='singles'?[cfg.hero,cfg.rival]:[cfg.hero,cfg.rival,cfg.partner,cfg.rival2];
  await Promise.all([preloadTennisCourt(cfg.surface),...Array.from(new Set(ids),id=>preloadTennisAthlete(athleteOf(id)))]);
}
export type TennisGameOptions = {
  onPauseToggle?: () => void;
};

export default async function lawnTennis({
  onEnd,
  scene,
  cleanup,
  onPauseToggle,
}: Game & TennisGameOptions) {
  let disposed = false;
  cleanup(() => {
    disposed = true;
    stopTennisMusic();
    setPlayers(1);
  });

  const cfg = activeTennisSettings();
  const hand = cfg.hand ?? 'right';
  const surface = TENNIS_SURFACES[cfg.surface];
  const doubles = cfg.teamMode !== 'singles';
  const coop = cfg.teamMode === 'coop-doubles';
  const heroProfile = athleteOf(cfg.hero);
  const partnerProfile = athleteOf(cfg.partner);
  const rivalProfile = athleteOf(cfg.rival);
  const rival2Profile = athleteOf(cfg.rival2);
  const skin = activeTennisSkin();

  if (coop) setPlayers(2);
  else setPlayers(1);

  const [arena, heroRig, rivalRig, partnerRig, rival2Rig] = await Promise.all([
    createTennisArena(scene, cfg.surface, doubles, view),
    createTennisAthlete(scene, heroProfile, skin, hand, true, surface.racketTrailHex, doubles ? '#fde047' : undefined),
    createTennisAthlete(scene, rivalProfile, skin, rivalProfile.handDefault, false, surface.racketTrailHex, doubles ? '#fb7185' : undefined),
    doubles ? createTennisAthlete(scene, partnerProfile, skin, cfg.p2Hand, true, surface.racketTrailHex, '#38bdf8') : Promise.resolve(null),
    doubles ? createTennisAthlete(scene, rival2Profile, skin, rival2Profile.handDefault, false, surface.racketTrailHex, '#f97316') : Promise.resolve(null),
  ]);
  if (disposed || !arena || !heroRig || !rivalRig) return () => {};

  const stageEl = document.querySelector<HTMLElement>('.stage')!;
  const hud = createTennisHud(
    stageEl,
    doubles ? (coop ? `${heroProfile.name} (P1) & ${partnerProfile.name} (P2)` : `${heroProfile.name} & ${partnerProfile.name}`) : heroProfile.name,
    doubles ? `${rivalProfile.name} & ${rival2Profile.name}` : rivalProfile.name,
    onPauseToggle,
  );

  const state = newTennisState({
    surface: cfg.surface,
    pace: cfg.pace,
    hand,
    format: cfg.format === 'rally' ? 'practice' : cfg.format,
    teamMode: cfg.teamMode,
    footwork: cfg.footwork,
    finalSetSuperTiebreak: cfg.finalSetSuperTiebreak,
  });
  const ctrl = createTennisController(state);
  let warmingUp = cfg.format === 'rally';
  const beginMatch = () => {
    if (!warmingUp) return;
    warmingUp = false;
    state.match = createMatchScore('rally');
    state.practiceHits = 0; state.bestRally = 0; state.powerReady = false; state.powerCharge = 0;
    ctrl.positionForServe(state);
    ctrl.clearSwings();
    arena.resetTrail();
    hud.flash('READY TO PLAY','First to 7 · win by 2','point',1.1);
  };
  hud.setWarmupSkip(beginMatch);
  const contactHeads: Array<CourtPoint | null> = [null,null];
  const aiPrevious: Array<CourtPoint | null> = [null,null,null];
  const resetInput = () => { trackers.forEach(tr => tr.reset()); contactHeads.fill(null); aiPrevious.fill(null); ctrl.clearSwings(); };
  const trackers = [tennisMotionTracker(), tennisMotionTracker()];
  const calibrations: Array<BodyCalibration | null> = [null, null];
  const slotSources = [-1,-1];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let manual = false;
  let ended = false;
  let celebrateTimer = 0;
  let jumpAirSec = 0;
  let lostSince: number | null = null;
  const RECOVERY_BANNER_MS = 300;
  let recovering = false;
  let recoveryReason = 'Step into view';
  let simSeq = 0;
  let lastWall = performance.now();

  startTennisMusic(cfg.surface, cfg.music);

  const finishMatch = () => {
    if (ended) return;
    ended = true;
    stopTennisMusic();
    const won = state.match.winner === 'player' || (state.match.format === 'practice' && state.practiceHits > 0);
    const { newlyUnlocked } = recordTennisMatch({
      won,
      pro: cfg.pace === 'pro',
      surface: cfg.surface,
      aces: state.aces,
      bestRally: state.bestRally,
    });
    const setText = state.match.format === 'rally' ? `${state.match.points[0]}–${state.match.points[1]}` : state.match.sets.length
      ? state.match.sets.map((st) => `${st.player}-${st.opponent}`).join('  ')
      : `${state.match.games[0]}-${state.match.games[1]}`;
    const notes = [
      `${surface.name} · ${cfg.pace.toUpperCase()} · ${cfg.teamMode.replace('-', ' ').toUpperCase()}`,
      `${state.match.format === 'rally' ? 'Score' : 'Sets'}: ${setText}`,
      `Aces: ${state.aces} · Winners: ${state.winners} · Best rally: ${state.bestRally}`,
    ];
    if (newlyUnlocked.length) notes.unshift(`UNLOCKED RACKET: ${newlyUnlocked.map((s) => s.name).join(', ')}!`);
    onEnd([state.match.setsWon[0] || state.practiceHits], [notes]);
  };

  cleanup(() => {
    hud.dispose();
    delete (window as Window & { __tennis?: unknown }).__tennis;
    delete (window as Window & { advanceTime?: unknown }).advanceTime;
  });

  const buildInputs = (
    now: number,
  ): {
    inputs: PlayerSwingInput[];
    livePose: Array<{ hx: number; hy: number; offHy: number; offHx: number; depth: number }>;
    anyValid: boolean;
    upperBodyOnly: boolean;
    reason: string;
  } => {
    if (sim && poseSamples[0].sequence === 0) {
      const offIdx = 0;
      const h = players[0].hands[1];
      const offH = players[0].hands[offIdx];
      simSeq++;
      const spd = Math.hypot(h.vx, h.vy);
      return {
        anyValid: true,
        upperBodyOnly: false,
        reason: '',
        livePose: [{ hx: h.x, hy: h.y, offHy: offH.y, offHx: offH.x, depth: 0 }],
        inputs: [
          {
            slot: 0,
            hand,
            x: players[0].steer * 3.2,
            hx: h.x,
            hy: h.y,
            vx: Math.max(-14,Math.min(14,h.vx)),
            vy: Math.max(-14,Math.min(14,h.vy)),
            speed: h.seen ? Math.min(spd,14) : 0,
            jumping: false,
            tossUp: offH.y > 0.65,
            aimBias: Math.max(-1, Math.min(1, h.vx / 4.0 * 0.7 + h.x * 0.3)),
            on: true,
          },
        ],
      };
    }

    const sorted = coop ? sortDoublesPlayers(players.slice(0, 2)) : [players[0], null];
    const inputs: PlayerSwingInput[] = [];
    const livePose: Array<{ hx: number; hy: number; offHy: number; offHx: number; depth: number }> = [
      { hx: hand === 'left' ? -0.35 : 0.35, hy: 0.05, offHy: -0.35, offHx: -.35, depth:0 },
      { hx: cfg.p2Hand === 'left' ? -0.35 : 0.35, hy: 0.05, offHy: -0.35, offHx: -.35, depth:0 },
    ];
    let anyValid = false;
    let upperBodyOnly = false;
    let reason = 'Step into view';

    for (let slot = 0; slot < (coop ? 2 : 1); slot++) {
      const pl = sorted[slot];
      const sourceSlot = pl ? players.indexOf(pl) : -1;
      const ps = poseSamples[sourceSlot] ?? poseSamples[slot];
      if (!pl || !pl.present || !ps) { trackers[slot].reset(); contactHeads[slot] = null; slotSources[slot]=-1; continue; }
      if (slotSources[slot] !== sourceSlot) {
        trackers[slot].reset(); contactHeads[slot]=null; calibrations[slot]=null; slotSources[slot]=sourceSlot;
      }
      if (!calibrations[slot]) calibrations[slot] = calibrateBodyProportions(pl.body);
      const pHand = slot === 1 ? cfg.p2Hand : hand;
      const domIdx = dominantHandIndex(pHand);
      const offIdx = domIdx === 0 ? 1 : 0;
      const reading = trackers[slot].read(
        {
          present: pl.present,
          body: pl.body,
          aspect: pl.frame.aspect || 16 / 9,
          sequence: ps.sequence,
          capturedAt: ps.capturedAt,
          receivedAt: ps.receivedAt,
          hand: pl.hands[domIdx],
          offHand: pl.hands[offIdx],
          steer: pl.steer,
          lean: pl.lean,
        },
        pHand,
        calibrations[slot],
        now,
      );
      if (reading.valid) {
        anyValid = true;
        if (reading.upperBodyOnly) upperBodyOnly = true;
        // Gently re-center only when standing relaxed before a serve (never fight an active lean!).
        if (state.phase === 'serveHold' && Math.abs(reading.moveX) < 0.15 && Math.abs(pl.lean) < 0.12) {
          trackers[slot].driftCenter(pl.body, 0.015);
        }
        livePose[slot] = { hx: reading.hx, hy: reading.hy, offHy: reading.offHy, offHx: reading.offHx, depth:reading.handDepth };
        inputs.push({
          slot: slot as 0 | 1,
          hand: pHand,
          fresh: reading.fresh,
          x: reading.moveX * 3.8,
          hx: reading.hx,
          hy: reading.hy,
          vx: reading.swingVx,
          vy: reading.swingVy,
          vz: reading.swingVz,
          speed: reading.speed,
          jumping: reading.jumping,
          tossUp: reading.tossUp,
          tossLift: reading.tossLift,
          aimBias: reading.aimBias,
          on: true,
        });
      } else {
        contactHeads[slot] = null;
        reason = reading.reason;
      }
    }
    if (coop && (inputs.length !== 2 || sorted.some((p,i)=>!p || ((p.body[11][0]+p.body[12][0])/2 < .5) !== (i===0)))) {
      anyValid = false; reason = 'Both players must be visible in their lanes';
    }
    return { inputs, livePose, anyValid, upperBodyOnly, reason };
  };

  const advance = (ms: number) => {
    for (let i = 0; i < Math.ceil(ms / (1000 / 60)); i++) update(1 / 60);
  };

  const snapshot = () => ({
    surface: state.surface,
    pace: state.pace,
    teamMode: state.teamMode,
    footwork: state.footwork,
    format: state.match.format,
    phase: state.phase,
    paused: manual,
    recovering,
    warmingUp,
    practiceHits: state.practiceHits,
    racketHeads: contactHeads,
    avatarMotion: heroRig.motionSnapshot(),
    receiveMark: state.receiveMark,
    receiveWing: state.receiveWing,
    contactSoon: state.contactSoon,
    serveInFlight: state.serveInFlight,
    contactReady: state.contactReady,
    legalLanding: state.legalLanding,
    setsWon: [...state.match.setsWon],
    games: [...state.match.games],
    points: [...state.match.points],
    lastCall: state.match.lastCall,
    rallyHits: state.rallyHits,
    bestRally: state.bestRally,
    aces: state.aces,
    winners: state.winners,
    winner: state.match.winner,
    lastShot: state.lastShot,
    lastWing: state.lastWing,
    lastShotKmh: state.lastShotKmh,
    lastShotPower: state.lastShotPower,
    lastShotAim: state.lastShotAim,
    lastShotDirLabel: state.lastShotDirLabel,
    targetX: state.targetX,
    targetZ: state.targetZ,
    ball: { x: state.ball.x, y: state.ball.y, z: state.ball.z },
    hero: { x: state.nearPlayers[0].x, z: state.nearPlayers[0].z, swing: state.nearPlayers[0].swing, id: cfg.hero },
    partner: doubles ? { x: state.nearPlayers[1].x, z: state.nearPlayers[1].z, id: cfg.partner } : null,
    rival: { x: state.farPlayers[0].x, z: state.farPlayers[0].z, swing: state.farPlayers[0].swing, id: cfg.rival },
    rival2: doubles ? { x: state.farPlayers[1].x, z: state.farPlayers[1].z, id: cfg.rival2 } : null,
    activeReceiverSlot: state.activeReceiverSlot,
    activeRivalSlot: state.activeRivalSlot,
    serverSlot: state.match.serverSlot,
  });
  Object.assign(window, { __tennis: { state, snapshot, advance }, advanceTime: advance });

  const update = (rawDt: number) => {
    if (disposed || ended) return;
    const now = performance.now();
    const wall = now - lastWall;
    lastWall = now;
    if (!manual && wall > 350) {
      resetInput();
      return;
    }
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const motionFx = effects.on && !reduced;

    if (manual) {
      hud.update(state, 0, { paused: true, recovering: false, reason: '', upperBodyOnly: false });
      return;
    }

    const { inputs, livePose, anyValid, upperBodyOnly, reason } = buildInputs(now);
    if (!anyValid) {
      // Freeze physics & rebase contact heads immediately so a dropped frame can never invent a swing or score.
      // Debounce only the visible pause banner + rig trail reset so a single slow frame doesn't flicker.
      lostSince ??= now;
      recoveryReason = reason;
      recovering = now - lostSince >= RECOVERY_BANNER_MS;
      resetInput();
      hud.update(state, 0, { paused: false, recovering, reason: recoveryReason, upperBodyOnly });
      return;
    } else {
      if (recovering) { heroRig.reset(); partnerRig?.reset(); }
      lostSince = null;
      recovering = false;
    }

    const playerWon = state.match.winner === 'player' || (state.phase === 'pointEnd' && state.lastPointWinner==='player');
    const rivalWon = state.match.winner === 'opponent' || (state.phase==='pointEnd'&&state.lastPointWinner==='opponent');
    const playerServingToss = state.phase === 'tossFlight' && (state.match.server === 'player' && state.match.format !== 'practice');
    // Hard max jump hang-time guard so a camera glitch can never leave the athlete hovering in the air!
    if (inputs.find(i=>i.slot===0)?.jumping) {
      jumpAirSec = Math.min(1.0, jumpAirSec + dt);
    } else {
      jumpAirSec = 0;
    }
    const groundedJump = !!inputs.find(i=>i.slot===0)?.jumping && jumpAirSec <= 0.55;
    heroRig.update(
      dt,
      {
        ...state.nearPlayers[0],
        liveHx: livePose[0]?.hx,
        liveHy: livePose[0]?.hy,
        liveOffHy: livePose[0]?.offHy,
        liveOffHx: livePose[0]?.offHx,
        liveDepth:livePose[0]?.depth,
        liveControlled: !recovering && !!inputs.find(i=>i.slot===0),
        liveSpeed: inputs.find(i=>i.slot===0)?.speed,
        serveTossActive: playerServingToss,
        celebrating: playerWon,
        jumping: groundedJump,
      },
      motionFx,
    );
    partnerRig?.update(
      dt,
      {
        ...state.nearPlayers[1],
        liveHx: coop ? livePose[1]?.hx : (state.ball.x-state.nearPlayers[1].x)*0.8,
        liveHy: coop ? livePose[1]?.hy : Math.max(-1,Math.min(1,(state.ball.y-1.45)*1.3)),
        liveOffHy: coop ? livePose[1]?.offHy : undefined,
        liveOffHx: coop ? livePose[1]?.offHx : undefined,
        liveDepth:coop?livePose[1]?.depth:undefined,
        liveControlled:coop&&!recovering&&!!inputs.find(i=>i.slot===1),
        liveSpeed:inputs.find(i=>i.slot===1)?.speed,
        celebrating: playerWon,
      },
      motionFx,
    );
    rivalRig.update(dt, { ...state.farPlayers[0], celebrating: rivalWon,
      liveHx: state.phase === 'toOpponent' ? -(state.ball.x-state.farPlayers[0].x)*0.8 : undefined,
      liveHy: state.phase === 'toOpponent' ? Math.max(-1, Math.min(1,(state.ball.y-1.45)*1.3)) : undefined }, motionFx);
    rival2Rig?.update(dt, { ...state.farPlayers[1], celebrating: rivalWon,
      liveHx: state.phase === 'toOpponent' ? -(state.ball.x-state.farPlayers[1].x)*0.8 : undefined,
      liveHy: state.phase === 'toOpponent' ? Math.max(-1, Math.min(1,(state.ball.y-1.45)*1.3)) : undefined }, motionFx);
    for (const inp of inputs) {
      const head = (inp.slot === 0 ? heroRig : partnerRig)?.racketHead();
      if (!head || recovering) continue;
      // Do not sweep on reacquisition or duplicate camera frames.
      inp.racket = head;
      inp.previousRacket = inp.fresh === false ? head : contactHeads[inp.slot] ?? head;
      contactHeads[inp.slot] = head;
    }



    if (!recovering) {
      const ai = [rivalRig.racketHead(), rival2Rig?.racketHead(), partnerRig?.racketHead()].map((head,i) => {
        if (!head) return null;
        const previous = aiPrevious[i] ?? head;
        aiPrevious[i] = head;
        return { previous, current: head };
      });
      const ev = ctrl.step(state, dt, inputs, {far:ai.slice(0,2),partner:ai[2]??undefined});
      if (ev) {
        if (ev.kind === 'toss') {
          whoosh(0.4);
          hud.flash('TOSS!', 'Swing at the peak', 'hit', 0.55);
        } else if (ev.kind === 'serve') {
          playTennisHit('serve');
        } else if (ev.kind === 'bounce') {
          arena.triggerBounce(ev.x, ev.z);
          playCourtBounce(cfg.surface);
        } else if (ev.kind === 'hit') {
          playTennisHit(ev.shot, ev.powered);
          arena.triggerHit(ev.x, ev.y, ev.z, ev.power);
          if (ev.side === 'opponent') {
            hud.flash('RIVAL RETURN','Read the ball','hit',0.25);
          } else {
          const dirTag = ev.dirLabel === 'CENTER' ? 'DEEP' : ev.dirLabel;
          const speedNote = `${ev.kmh} KM/H · ${dirTag}`;
          if (ev.powered || ev.shot === 'smash') {
            // Keep camera-driven hand response live during a power shot; visual feedback only.
            hud.flash(ev.powered ? 'POWER SHOT!' : 'SMASH!', `${ev.wing.toUpperCase()} · ${speedNote}`, 'power', 0.95);
          } else if (ev.shot === 'serve') {
            hud.flash(ev.power > 0.65 ? 'BIG SERVE!' : 'SERVE!', speedNote, ev.power > 0.65 ? 'power' : 'hit', 0.85);
          } else if (ev.shot === 'drop' || ev.shot === 'slice' || ev.shot === 'topspin' || ev.shot === 'lob') {
            hud.flash(`${ev.shot.toUpperCase()}!`, `${ev.wing.toUpperCase()} · ${speedNote}`, 'hit', 0.85);
          } else {
            hud.flash(ev.power > 0.68 ? `${ev.wing.toUpperCase()} DRIVE!` : ev.wing.toUpperCase(), speedNote, ev.power > 0.68 ? 'power' : 'hit', 0.78);
          }
          setTennisMusicIntensity(Math.min(1, 0.35 + state.rallyHits * 0.06 + ev.power * 0.2));
          }
        } else if (ev.kind === 'net') {
          sfx('impactWood_light', { vol: 0.38, rate: 0.72 });
          hud.flash('NET!', 'Clipped the tape', 'fault', 0.85);
        } else if (ev.kind === 'fault') {
          hud.flash(ev.doubleFault ? 'DOUBLE FAULT' : 'FAULT!', ev.doubleFault ? 'Point awarded' : 'Second serve', 'fault', 1.0);
          callUmpire(ev.doubleFault ? 'Double fault' : 'Fault');
        } else if (ev.kind === 'point') {
          if (ev.winner === 'player') {
            arena.triggerCheer(ev.setWon ? 2.2 : 1.2);
            sfx('confirmation', { vol: 0.65 });
          }
          const pointLabel=ev.matchWon?ev.call:ev.ace&&ev.winner==='opponent'?'RIVAL ACE!':ev.reason.startsWith('OUT')&&ev.winner==='player'?'RIVAL '+ev.reason:ev.reason;
          hud.flash(pointLabel, ev.call, ev.winner === 'player' ? 'point' : 'fault', 1.35);
          callUmpire(ev.call);
          setTennisMusicIntensity(ev.setWon ? 0.95 : 0.4);
          arena.resetTrail();
        }
      }
    }

    const canReceive = !recovering && !state.serveInFlight && (state.phase==='toStrike' || state.phase==='toBounce');
    const hitRadius = racketContactRadius(state.pace);
    state.contactReady = canReceive && inputs.some(i => i.racket && Math.hypot(i.racket.x-state.ball.x,i.racket.y-state.ball.y,i.racket.z-state.ball.z)<=hitRadius);
    state.contactSoon = canReceive && inputs.some(i=>i.racket && Math.hypot(i.racket.x-state.ball.x-state.ball.vx*.15,
      i.racket.y-state.ball.y-state.ball.vy*.15+.11,i.racket.z-state.ball.z-state.ball.vz*.15)<=hitRadius+0.3);
    if (warmingUp && state.practiceHits >= 3) beginMatch();
    hud.setWarmup(warmingUp, state.practiceHits);
    if (state.match.winner) {
      celebrateTimer += dt;
      if (celebrateTimer >= 1.5) {
        finishMatch();
        return;
      }
    }

    arena.update(state, dt, motionFx, cfg.targetGuides);
    hud.update(state, dt, { paused: manual, recovering, reason: recoveryReason, upperBodyOnly });
  };

  return Object.assign(update, {
    onPauseChange(change: PauseChange) {
      manual = change.paused;
      if (change.paused) { lostSince = null; recovering = false; arena.resetTrail(); }
      resetInput();
    },
  });
}
