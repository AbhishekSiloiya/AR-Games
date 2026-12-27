import { racketTracker } from './racket-tracker.ts';
import { racketInput } from './racket-input.ts';
// Table Tennis AR: baked stadium + corner live camera inset + responsive handed paddle.
import { blip, hitSound, hitStop, music, round, sfx, whoosh, type Game, type PauseChange } from '../../kit.ts';
import { effects, pace } from '../../pace.ts';
import { players, poseSamples, sim } from '../../pose.ts';
import { applySportJuice, resolveJuiceCue, type JuiceAction } from '../../sport-juice.ts';
import { tableTennisArena } from './table-tennis-arena.ts';
import { tableTennisHud } from './table-tennis-hud.ts';
import {
  forearmPoseMetrics,
  forearmSmoother,
  offHandTossSample,
  sportAnchor,
  tableTennisMotion,
  type TableTennisSample,
} from './table-tennis-motion.ts';
import { tableTennisOpponent } from './table-tennis-opponent.ts';
import { tableTennisPaddle } from './table-tennis-paddle.ts';
import { activePaddleSkin, recordTableTennisMatch } from './table-tennis-progression.ts';
import { tableTennisRecovery } from './table-tennis-recovery.ts';
import { TABLE, newTableTennis, stepTableTennis } from './table-tennis-rules.ts';
import {
  dominantHandIndex,
  offHandIndex,
  paceFactor,
  tableTennisSettings,
  type Handedness,
} from './table-tennis-settings.ts';
import { tableTennisStage } from './table-tennis-stages.ts';

export const view = {
  position: [0, 0.86, 3.35] as [number, number, number],
  fov: 50,
  near: 0.1,
  far: 100,
  lookAt: [0, -1.35, -5.5] as [number, number, number],
};

export type TableTennisGameOptions = {
  hand?: Handedness;
  onPauseToggle?: () => void;
};

export default async function tableTennis({
  n: _n,
  stage,
  mode,
  onEnd,
  hud: stageHud,
  scene,
  cleanup,
  hand: overrideHand,
  onPauseToggle,
}: Game & TableTennisGameOptions) {
  let disposed = false;
  cleanup(() => {
    disposed = true;
  });

  const settings = tableTennisSettings();
  const hand: Handedness = overrideHand ?? settings.hand ?? 'right';
  const paceScale = mode === 'chill' ? 0.85 : mode === 'pro' ? 1.18 : paceFactor(settings.pace);
  const lesson = tableTennisStage(stage);
  // Skip full-screen 5-pass bloom/vignette on Table Tennis for steady tablet->TV pacing and zero mid-rally brightness pop.
  scene.postFx?.(false);

  const [arena, opponent] = await Promise.all([tableTennisArena(scene, stage, view), tableTennisOpponent(scene, stage)]);
  if (disposed || !arena || !opponent) return () => {};

  const paddle = tableTennisPaddle(scene, hand, activePaddleSkin());
  const stageEl = document.querySelector<HTMLElement>('.stage')!;
  const ui = tableTennisHud(stageEl, stage, hand, onPauseToggle, settings.input === 'racket');
  const matchMode = mode === 'arcade' ? 'arcade' : mode === 'set' ? 'set' : settings.matchMode;
  const durationLimit = matchMode === 'set' ? 300 : 60;
  const state = newTableTennis({
    stage,
    hand,
    pace: paceScale,
    practice: settings.practice,
    serve: settings.practice ? 'feed' : 'toss',
    matchMode,
    targetPoints: 5,
  });
  const motion = tableTennisMotion();
  const objectInput = racketInput();
  const usesRacket = settings.input === 'racket';
  const armFilter = forearmSmoother();
  const anchor = sportAnchor();
  const recovery = tableTennisRecovery();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let practicing = settings.practice;
  let practiceTime = 0;
  let simSequence = 0;
  let manual = false;
  let ended = false;
  let setCelebrate = 0;
  let lastWall = performance.now();
  let lastTossVy = 0;
  let lostSince: number | null = null;
  let recoveryReason = 'Step into view';
  let trackingSource = 'hand';
  let layoutChanging = false;
  let layoutRebase = false;
  let whooshArmed = true;
  let wasPowerReady = false;
  let time = -3;

  const finishPractice = () => {
    if (!practicing) return;
    practicing = false;
    Object.assign(
      state,
      newTableTennis({
        stage,
        hand,
        pace: paceScale,
        practice: false,
        serve: 'toss',
        matchMode,
        targetPoints: 5,
      }),
    );
    paddle.reset();
    motion.reset();
    objectInput.reset();
    armFilter.reset();
    anchor.reset();
    lastTossVy = 0;
  };
  ui.onSkip(finishPractice);

  const layoutStart = () => {
    layoutChanging = true;
    layoutRebase = true;
  };
  const layoutEnd = () => {
    layoutChanging = false;
    layoutRebase = true;
  };
  addEventListener('moon-fullscreen-changing', layoutStart);
  addEventListener('moon-fullscreen-changed', layoutEnd);
  addEventListener('fullscreenchange', layoutEnd);
  addEventListener('resize', layoutEnd);
  cleanup(() => {
    music.stop();
    ui.dispose();
    removeEventListener('moon-fullscreen-changing', layoutStart);
    removeEventListener('moon-fullscreen-changed', layoutEnd);
    removeEventListener('fullscreenchange', layoutEnd);
    removeEventListener('resize', layoutEnd);
    delete (window as Window & { __tabletennis?: unknown }).__tabletennis;
    delete (window as Window & { advanceTime?: unknown }).advanceTime;
  });

  const readSample = (now: number): TableTennisSample => {
    const pl = players[0];
    const idx = dominantHandIndex(hand);
    if (sim && poseSamples[0].sequence === 0) {
      const aspect = 16 / 9;
      if (!pl.body.length) {
        pl.body = Array.from({ length: 33 }, () => [0.5, 0.5, 1]);
        pl.body[11] = [0.42, 0.34, 1];
        pl.body[12] = [0.58, 0.34, 1];
      }
      const handState = pl.hands[idx];
      const wristIdx = hand === 'left' ? 15 : 16;
      pl.body[11] = [0.42, 0.34, 1];
      pl.body[12] = [0.58, 0.34, 1];
      pl.body[wristIdx] = [0.5 + handState.x * 0.25, 0.5 - handState.y * 0.25, handState.seen ? 1 : 0];
      return {
        present: pl.present,
        body: pl.body,
        aspect,
        hand: { ...handState, t: handState.t || now },
        sequence: ++simSequence,
        capturedAt: now,
        receivedAt: now,
      };
    }
    return {
      present: pl.present,
      body: pl.body,
      aspect: pl.frame.aspect || 16 / 9,
      hand: pl.hands[idx],
      ...poseSamples[0],
    };
  };

  const finishMatch = () => {
    if (ended) return;
    ended = true;
    music.stop();
    const won =
      state.matchMode === 'set'
        ? state.matchWinner === 'player' || state.playerPoints > state.opponentPoints
        : state.hits > state.misses && state.score > 0;
    const { newlyUnlocked } = recordTableTennisMatch({
      stage,
      won,
      serves: state.serves,
      slices: state.slices,
      topspins: state.topspins,
      backhands: state.backhands,
      aces: state.aces,
      bestStreak: state.bestStreak,
    });
    const resolved = state.hits + state.misses;
    const rate = resolved ? Math.round((100 * state.hits) / resolved) : null;
    const notes: string[] = [
      state.matchMode === 'set'
        ? `${won ? 'Victory' : lesson.rivalName + ' took the set'} · You ${state.playerPoints} – ${state.opponentPoints} ${lesson.rivalName}`
        : rate === null
          ? 'No returns resolved'
          : `Return rate ${rate}% · ${state.hits}/${resolved}`,
      `${state.serves} serves · ${state.slices} slices · ${state.topspins} topspins`,
      `${state.smashes} smashes · ${state.aces} aces · Best rally ${state.bestStreak}`,
      `${hand === 'left' ? 'Left-handed' : 'Right-handed'} · Stage ${stage}/5 vs ${lesson.rivalName}`,
    ];
    if (newlyUnlocked.length) {
      notes.unshift(`UNLOCKED PADDLE: ${newlyUnlocked.map((s) => s.name).join(', ')}!`);
    }
    onEnd([state.matchMode === 'set' ? state.playerPoints : state.score], [notes]);
  };

  const tick = round(stageHud, durationLimit, finishMatch, 0.8);
  music.start(lesson.music, undefined, lesson.level);

  const advance = (ms: number) => {
    for (let i = 0; i < Math.ceil(ms / (1000 / 60)); i++) update(1 / 60);
  };
  const snapshot = () => ({
    time,
    stage,
    hand,
    input: settings.input,
    racket: usesRacket ? { ...racketTracker.snapshot(), source: trackingSource } : null,
    pace: settings.pace,
    circles: settings.circles,
    practice: practicing,
    practiceLeft: practicing ? Math.max(0, 3 - state.practiceHits) : 0,
    practiceHits: state.practiceHits,
    phase: state.phase,
    matchMode: state.matchMode,
    playerPoints: state.playerPoints,
    opponentPoints: state.opponentPoints,
    matchWinner: state.matchWinner,
    powerCharge: state.powerCharge,
    powerReady: state.powerReady,
    serveMode: state.serveMode,
    serveTurn: state.serveTurn,
    recovering: recovery.active,
    paused: manual,
    score: state.score,
    hits: state.hits,
    serves: state.serves,
    slices: state.slices,
    topspins: state.topspins,
    backhands: state.backhands,
    misses: state.misses,
    smashes: state.smashes,
    aces: state.aces,
    streak: state.streak,
    bestStreak: state.bestStreak,
    lastWing: state.lastWing,
    lastShot: state.lastShot,
    lastOutcome: state.lastOutcome,
    ball: { ...state.ball },
    bounce: { x: state.bounceX, z: state.bounceZ },
    targetZone: state.targetZone,
    opponentX: state.opponentX,
    paddle: { ...paddle.state },
  });
  Object.assign(window, { __tabletennis: { state, paddle, arena, opponent, snapshot, advance }, advanceTime: advance });

  const update = (rawDt: number) => {
    if (disposed || ended) return;
    const now = performance.now();
    const wall = now - lastWall;
    lastWall = now;

    if (layoutChanging || layoutRebase) {
      if (!layoutChanging) layoutRebase = false;
      motion.reset();
      objectInput.reset();
      armFilter.reset();
      anchor.reset();
      lastTossVy = 0;
      paddle.reset();
      return;
    }
    // Transient tablet GC / HDMI hitches (>350ms) rebase velocity deltas without blinking or resetting the paddle rig.
    if (!manual && wall > 350) {
      motion.reset();
      objectInput.reset();
      lastTossVy = 0;
      return;
    }

    const sample = readSample(now);
    const poseRead = motion.read(sample, hand, now);
    const object = racketTracker.snapshot();
    const wristLandmark = sample.body[hand === 'left' ? 15 : 16];
    const wristCam = wristLandmark && wristLandmark[2] >= 0.35 ? { x: 1 - wristLandmark[0], y: wristLandmark[1] } : null;
    const shoulderSpan = Math.abs((sample.body[11]?.[0] ?? 0.42) - (sample.body[12]?.[0] ?? 0.58));
    const objectRead = usesRacket
      ? objectInput.read(object.observation, object.profile, object.ready, now, {
          wrist: wristCam,
          shoulderSpan,
          handTime: sample.capturedAt,
          handValid: poseRead.valid,
          allowHandFallback: true,
        })
      : null;
    const nextSource = usesRacket ? objectRead!.source : poseRead.valid ? 'hand' : 'lost';
    if (nextSource !== trackingSource) paddle.reset();
    trackingSource = nextSource;
    const read = usesRacket
      ? {
          ...poseRead,
          valid: objectRead!.valid,
          fresh: objectRead!.fresh,
          reason: objectRead!.valid ? '' : poseRead.reason || 'Bring your paddle hand into view',
        }
      : poseRead;

    if (!read.valid) {
      lostSince ??= now;
      recoveryReason = read.reason || 'Step into view';
    } else {
      lostSince = null;
    }

    if (!manual && !read.valid && lostSince !== null && now - lostSince >= 1100) {
      if (!recovery.active) {
        recovery.start(now);
        paddle.reset();
        motion.reset();
        objectInput.reset();
        armFilter.reset();
        lastTossVy = 0;
      }
    }

    const dt = Math.min(0.05, Math.max(0, rawDt));
    const motionFx = effects.on && !pace.lean && !reduced;

    if (recovery.active && !manual) {
      if (read.valid) recoveryReason = 'Good view · returning';
      if (recovery.update(read.valid, now)) {
        lostSince = null;
        paddle.reset();
        motion.reset();
        objectInput.reset();
        armFilter.reset();
        lastTossVy = 0;
      }
      paddle.update(dt, false, motionFx);
      arena.update(state, dt, motionFx, settings.circles);
      opponent.update(state, time, motionFx, dt);
      ui.update(state, dt, time, {
        paused: manual,
        recovering: true,
        recoveryReason,
        practiceLeft: practicing ? Math.max(0, 3 - state.practiceHits) : null,
      });
      return;
    }

    if (manual) {
      ui.update(state, 0, time, {
        paused: true,
        recovering: false,
        recoveryReason,
        practiceLeft: practicing ? Math.max(0, 3 - state.practiceHits) : null,
      });
      return;
    }

    let t: number | null;
    if (practicing) {
      if (read.valid) practiceTime += dt;
      if (state.practiceHits >= 3) finishPractice();
      if (practicing) {
        t = -4;
        stageHud('clock', '');
        stageHud('big', '');
      } else {
        t = tick(0);
      }
    } else {
      t = tick(read.valid ? rawDt : 0);
    }
    if (t === null) return;
    time = t;

    if (read.valid && !usesRacket) anchor.observe(sample.hand, dt, practicing || t < 0);
    const anchoredHand = usesRacket
      ? { x: objectRead!.hand.x, y: objectRead!.hand.y }
      : read.valid
        ? anchor.apply(sample.hand.x, sample.hand.y)
        : undefined;
    const rawForearm = read.valid ? forearmPoseMetrics(sample.body, hand, sample.aspect) : { forearmAngle: 0, extension: 0 };
    const forearm = armFilter.update(rawForearm, dt);
    const pState = paddle.update(
      dt,
      read.valid,
      motionFx,
      forearm,
      !practicing && state.powerReady,
      anchoredHand,
      read.fresh,
      usesRacket ? objectRead!.hand : undefined,
      usesRacket ? objectRead!.face : undefined,
    );
    if (pState.on && pState.speed > 7.5 && whooshArmed) {
      whooshArmed = false;
      whoosh(Math.min(1, pState.speed / 16));
    } else if (pState.speed < 3.5) {
      whooshArmed = true;
    }

    if ((practicing || t >= 0) && t < durationLimit && read.valid) {
      const toss = offHandTossSample(players[0].hands[offHandIndex(hand)], hand, lastTossVy);
      lastTossVy = toss.vy;
      const event = stepTableTennis(state, dt, Math.max(0, t), true, pState, toss);
      const triggerJuice = (
        action: JuiceAction,
        pos: { x: number; y: number; z: number },
        extra: { points?: number; label?: string; accentHex?: string } = {},
      ) => {
        const cue = resolveJuiceCue(action, {
          effectsOn: effects.on,
          reducedMotion: reduced,
          streak: state.streak,
          ...extra,
        });
        applySportJuice(cue, {
          hud: stageHud,
          burst: arena.burst,
          hitStop,
          playSound: (s) => {
            sfx(s.family, { vol: s.vol, rate: s.rate }) || blip(s.fallbackFreq, 0.08, 'triangle', undefined, 0.14);
          },
          pos,
        });
      };

      if (state.matchWinner !== null) {
        if (state.matchWinner === 'player') sfx('confirmation', { vol: 0.7 });
      }
      if (!practicing && state.powerReady && !wasPowerReady) {
        triggerJuice('power-arm', { x: pState.x, y: pState.y + 0.35, z: TABLE.strikeZ });
      }
      wasPowerReady = !practicing && state.powerReady;

      if (event) {
        if (event.kind === 'serve-ready') {
          sfx('tick', { vol: 0.25, rate: 1.05 }) || blip(620, 0.05);
        } else if (event.kind === 'toss') {
          whoosh(0.35);
          triggerJuice('toss', { x: state.ball.x, y: state.ball.y, z: state.ball.z });
        } else if (event.kind === 'toss-miss') {
          sfx('tick', { vol: 0.28, rate: 0.85 });
          ui.flashCallout('TOSS AGAIN', `Lift ${hand === 'right' ? 'left' : 'right'} hand cleanly`, 'early', 0.65);
        } else if (event.kind === 'serve') {
          sfx('impactWood_medium', { vol: 0.25, rate: 1.15 });
        } else if (event.kind === 'bounce') {
          arena.triggerBounceRipple(event.x, event.z);
          sfx('impactWood_medium', { vol: 0.32, rate: 1.35 });
        } else if (event.kind === 'opponent-bounce') {
          arena.triggerBounceRipple(event.x, event.z);
          sfx('impactWood_medium', { vol: 0.22, rate: 1.25 });
          if (!practicing && state.matchMode === 'arcade' && event.points) ui.flashCallout('IN!', '+' + event.points + ' skill points', 'hit', 0.55);
        } else if (event.kind === 'hit' || event.kind === 'smash' || event.kind === 'serve-hit') {
          paddle.hit();
          const hitRate = event.shot === 'smash' ? 1.25 : event.shot === 'slice' ? 1.38 : event.shot === 'topspin' ? 1.15 : 1.05;
          sfx('impactWood_heavy', { vol: event.kind === 'smash' || event.kind === 'serve-hit' || event.powered ? 0.65 : 0.45, rate: hitRate });
          hitSound('impactSoft_heavy', state.streak, event.kind === 'smash' || event.powered ? 0.55 : 0.35);
          if (!practicing && state.powerCharge > 0 && state.powerCharge < 3 && !event.powered) {
            blip(640 + state.powerCharge * 110, 0.065, 'sine', undefined, 0.11);
          }
          if (event.powered) {
            triggerJuice('power', { x: event.x, y: event.y, z: state.ball.z }, { label: 'GOLDEN POWER!' });
            ui.flashCallout('GOLDEN POWER!', `${event.shot.toUpperCase()}`, 'smash', 0.9);
          } else if (event.kind === 'smash') {
            triggerJuice('smash', { x: event.x, y: event.y, z: state.ball.z }, { label: 'SMASH!' });
            ui.flashCallout('SMASH!', `${event.wing.toUpperCase()}`, 'smash', 0.9);
          } else if (event.kind === 'serve-hit') {
            triggerJuice('smash', { x: event.x, y: event.y, z: state.ball.z }, { label: state.lastOutcome || 'SERVE!' });
            ui.flashCallout(state.lastOutcome || 'POWER SERVE!', `${event.shot.toUpperCase()}`, 'smash', 0.85);
          } else {
            const burstHex = event.shot === 'slice' ? '#7dd3fc' : event.shot === 'topspin' || event.targetHit ? '#ffda66' : '#7ef7df';
            const title = event.targetHit
              ? 'TARGET HIT!'
              : event.shot === 'slice'
                ? 'SLICE!'
                : event.shot === 'topspin'
                  ? 'TOPSPIN!'
                  : `${event.wing.toUpperCase()}!`;
            const juiceAction: JuiceAction = event.targetHit ? 'target' : event.shot === 'slice' || event.shot === 'topspin' ? 'spin' : 'hit';
            triggerJuice(juiceAction, { x: event.x, y: event.y, z: state.ball.z }, { label: title, accentHex: burstHex });
            const sub = event.shot === 'slice'
              ? 'Floating backspin chop'
              : event.shot === 'topspin'
                ? 'Dipping forward loop'
                : event.timing === 'early'
                  ? 'Quick cross-court'
                  : event.timing === 'late'
                    ? 'Safe clear'
                    : 'Clean return';
            ui.flashCallout(title, sub, 'hit', 0.72);
          }
        } else if (event.kind === 'ace') {
          triggerJuice('ace', { x: event.x, y: TABLE.topY + 0.5, z: event.z }, { points: state.matchMode === 'arcade' ? event.points : 1, label: event.powered ? 'GOLDEN WINNER!' : 'POINT WON!' });
          ui.flashCallout(event.powered ? 'GOLDEN WINNER!' : 'POINT WON!', 'Legal return · You +1 point', 'ace', 1.0);
        } else if (event.kind === 'net') {
          triggerJuice('net', { x: event.x, y: event.y, z: TABLE.netZ });
          ui.flashCallout('NET!', state.matchMode === 'set' ? `${lesson.rivalName} +1 point` : 'Lift just over the net', 'miss', 0.8);
        } else if (event.kind === 'miss') {
          triggerJuice('miss', { x: state.ball.x, y: state.ball.y, z: state.ball.z }, { label: event.reason });
          ui.flashCallout(event.reason, state.matchMode === 'set' ? `${lesson.rivalName} +1 point` : 'Reset toward center', 'miss', 0.85);
        } else if (event.kind === 'early-cue') {
          sfx('tick', { vol: 0.35, rate: 0.85 });
          ui.flashCallout(event.reason, 'Let it bounce on your side first', 'early', 0.65);
        }
      }
    }

    if (!practicing && state.matchWinner !== null) {
      setCelebrate += dt;
      if (setCelebrate >= 0.75) {
        finishMatch();
        return;
      }
    }

    arena.update(state, dt, motionFx, settings.circles);
    opponent.update(state, practicing ? practiceTime : t, motionFx, dt);
    ui.update(state, dt, t, {
      paused: manual,
      recovering: false,
      recoveryReason,
      practiceLeft: practicing ? Math.max(0, 3 - state.practiceHits) : null,
    });
    music.intensity(practicing ? 0.2 : lesson.level + Math.min(0.22, state.streak * 0.025));
  };

  return Object.assign(update, {
    onPauseChange(change: PauseChange) {
      if (manual === change.paused) return;
      manual = change.paused;
      lastWall = performance.now();
      motion.reset();
      objectInput.reset();
      armFilter.reset();
      if (!change.paused && time < 0) anchor.reset();
      lastTossVy = 0;
      paddle.reset();
    },
  });
}
