import { racketTracker } from './racket-tracker.ts';
import { RacketPreview } from './racket-preview.tsx';
import '../../moon.css';
import '../../session-screens.css';
import './table-tennis-proof.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadAudio, setAudioPaused } from '../../audio.ts';
import { assessPose, quickReadiness, standingPose, type QuickReadiness } from '../../calibration.ts';
import { toggleFullscreen } from '../../fullscreen.ts';
import { players, poseSamples, sim, startPose } from '../../pose.ts';
import { CameraView, samplePlayer } from '../../setup.tsx';
import { Shell, play } from '../../stage.tsx';
import { detectHandRaise, tableTennisSampleStatus } from './table-tennis-motion.ts';
import {
  PADDLE_SKINS,
  selectPaddleSkin,
  tableTennisProgress,
  tableTennisQuests,
  type PaddleSkinId,
} from './table-tennis-progression.ts';
import {
  dominantHandIndex,
  saveTableTennisSettings,
  tableTennisSettings,
  type Handedness,
  type TableTennisMatchMode,
  type TableTennisPace,
} from './table-tennis-settings.ts';
import { TABLE_TENNIS_STAGES, tableTennisStage } from './table-tennis-stages.ts';

const TableTennisPlay = play(() => import('./tabletennis.ts'));

type Screen =
  | { at: 'lobby' }
  | { at: 'setup' }
  | { at: 'play'; roundId: number }
  | { at: 'results'; score: number; notes: string[] };

function App() {
  const video = useRef<HTMLVideoElement>(null);
  const [settings, setSettings] = useState(tableTennisSettings);
  const [progress, setProgress] = useState(tableTennisProgress);
  const [stage, setStage] = useState(1);
  const [screen, setScreen] = useState<Screen>({ at: 'lobby' });
  const [paused, setPaused] = useState(false);
  const [cameraReady, setCameraReady] = useState(sim);
  const [error, setError] = useState('');
  const [raiseProgress, setRaiseProgress] = useState<{ hand: Handedness | null; pct: number }>({ hand: null, pct: 0 });
  const [framing, setFraming] = useState({ ok: false, progress: 0, message: 'Step into view of the camera' });
  const roundCounter = useRef(1);
  const [racket, setRacket] = useState(racketTracker.snapshot);
  const trackingRacket = settings.input === 'racket' && cameraReady && (screen.at === 'setup' || screen.at === 'play');
  useEffect(() => {
    if (!trackingRacket || !settings.hand || !video.current) return;
    return racketTracker.start(video.current, settings.hand);
  }, [trackingRacket, settings.hand]);
  useEffect(() => {
    if (!trackingRacket) return;
    const timer = setInterval(() => setRacket(racketTracker.snapshot()), 100);
    return () => clearInterval(timer);
  }, [trackingRacket]);

  const chooseHand = (hand: Handedness) => setSettings(saveTableTennisSettings({ hand }));
  const updateSettings = (patch: Parameters<typeof saveTableTennisSettings>[0]) =>
    setSettings(saveTableTennisSettings(patch));
  const equipSkin = (id: PaddleSkinId) => setProgress(selectPaddleSkin(id));

  useEffect(() => {
    // Preload only after successful renderer import, and handle unavailable WebGL.
    void import('../../engine.ts').then(() => import('./tabletennis.ts')).catch(() => {});
    // Simulator readiness skips camera setup, but still needs the input listeners.
    if (sim && video.current) void startPose(video.current);
  }, []);

  const shell = useMemo(
    () => ({
      paused,
      reason: paused ? ('manual' as const) : null,
      pause: () => {
        setPaused(true);
        void setAudioPaused(true);
      },
    }),
    [paused],
  );
  const resume = () => {
    setPaused(false);
    void setAudioPaused(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && screen.at === 'play') shell.pause();
      if (e.key.toLowerCase() === 'f' && screen.at === 'play' && !e.repeat) {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [screen.at, shell]);

  // In ?sim mode, mirror mouse pointer updates to the chosen dominant hand so left-handed mouse testing works cleanly.
  useEffect(() => {
    if (!sim || settings.hand !== 'left') return;
    const mirrorMouse = () => {
      players[0].hands[0] = { ...players[0].hands[1] };
    };
    addEventListener('pointermove', mirrorMouse);
    return () => removeEventListener('pointermove', mirrorMouse);
  }, [settings.hand]);

  const starting = useRef(false);
  const startPlay = async () => {
    if (starting.current) return;
    if (!settings.hand) return;
    if (settings.input === 'racket' && !racketTracker.snapshot().ready) { setScreen({ at: 'setup' }); return; }
    starting.current = true;
    try {
      await import('../../engine.ts');
      setError('');
      setPaused(false);
      void setAudioPaused(false);
      setScreen({ at: 'play', roundId: ++roundCounter.current });
    } catch {
      setError('3D graphics could not start. Enable hardware acceleration and use a WebGL2-capable browser, then reload and try again.');
      setScreen({ at: 'lobby' });
    } finally { starting.current = false; }
  };
  const startPlayRef = useRef(startPlay);
  startPlayRef.current = startPlay;

  const chooseHandRef = useRef(chooseHand);
  chooseHandRef.current = chooseHand;

  const startCameraAndSetup = async (skipToPlay = false) => {
    setError('');
    try {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } catch {
      // Windowed mode fallback
    }
    void setAudioPaused(false);
    void loadAudio();
    if (!cameraReady) {
      try {
        await startPose(video.current!);
        setCameraReady(true);
      } catch (err) {
        setError(`Camera failed: ${(err as Error).message}. Allow camera access or use simulator mode (?sim).`);
        return;
      }
    }
    if (skipToPlay && settings.hand && settings.input !== 'racket') startPlay();
    else setScreen({ at: 'setup' });
  };

  // Setup loop: supports hands-free raise-hand handedness selection AND quick framing auto-start.
  useEffect(() => {
    if (screen.at !== 'setup') return;
    let raf = 0;
    let last = 0;
    let gate: QuickReadiness | null = null;
    let raiseHand: Handedness | null = null;
    let raiseMs = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(120, Math.max(0, now - last)) : 0;
      if (last && now - last < 70) return;
      last = now;

      const player = players[0];
      const physical = settings.input === 'racket';
      const racket = physical ? racketTracker.snapshot() : null;
      const check = assessPose('tabletennis', samplePlayer(0), now, true, 0, 1);
      const poseIssue = physical && settings.hand ? tableTennisSampleStatus({
        present: player.present,
        body: player.body,
        aspect: player.frame.aspect || 16 / 9,
        hand: player.hands[dominantHandIndex(settings.hand)],
        ...poseSamples[0],
      }, settings.hand, now) : '';
      const usable = physical
        ? !!settings.hand && !!racket?.ready && !poseIssue
        : check.ok && standingPose('tabletennis', player.body);

      const raised = player.present && (!physical || !settings.hand) ? detectHandRaise(player.body) : null;
      if (raised && raised === raiseHand) {
        raiseMs += dt;
        if (raiseMs >= 900) {
          chooseHandRef.current(raised);
          raiseMs = 0;
          raiseHand = null;
        }
      } else {
        raiseHand = raised;
        raiseMs = raised ? dt : 0;
      }
      setRaiseProgress({ hand: raiseHand, pct: Math.min(1, raiseMs / 900) });

      gate = quickReadiness(gate, usable && !!settings.hand, now);
      setFraming({
        ok: usable,
        progress: Math.min(1, gate.goodMs / 900),
        message: physical
          ? !settings.hand ? 'Choose the hand holding your racket'
            : racket?.ready ? poseIssue || 'Press Start Table Tennis'
            : racket?.message ?? ''
          : !check.ok ? check.message
            : !settings.hand ? 'Choose Left or Right hand — tap or raise your paddle hand'
            : 'Looking good — starting match…',
      });

      if (gate.ready && settings.hand && settings.input !== 'racket') {
        startPlayRef.current();
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen.at, settings.hand, settings.input]);

  // Expose standard automated inspection hook on window.
  useEffect(() => {
    const render = () => {
      const playSnapshot = (window as Window & { __tabletennis?: { snapshot: () => unknown } }).__tabletennis?.snapshot();
      return JSON.stringify({
        screen: screen.at,
        input: settings.input,
        racket: settings.input === 'racket' ? racketTracker.snapshot() : null,
        hand: settings.hand,
        stage,
        pace: settings.pace,
        matchMode: settings.matchMode,
        skin: progress.selectedSkin,
        unlockedSkins: progress.unlocked,
        circles: settings.circles,
        practice: settings.practice,
        paused,
        ...(playSnapshot ? { play: playSnapshot } : {}),
      });
    };
    Object.assign(window, { render_game_to_text: render });
    return () => {
      delete (window as Window & { render_game_to_text?: () => string }).render_game_to_text;
    };
  }, [screen.at, settings, progress, stage, paused]);

  const lesson = tableTennisStage(stage);

  return (
    <Shell.Provider value={shell}>
      <video className="mirror" ref={video} muted playsInline />

      {screen.at === 'lobby' && (
        <main className="screen tt-lobby">
          <header className="moon-masthead">
            <a className="logo" href="/">AIR GAMES</a>
            <span className="moon-eyebrow">RACKET GAMES · TABLE TENNIS V2</span>
          </header>

          <section className="tt-hero">
            <div className="tt-copy">
              <p className="moon-eyebrow">YOUR NEXT RALLY STARTS HERE</p>
              <h1>TABLE TENNIS</h1>
              <p className="tt-lead">
                Choose your paddle hand and step onto the court. Choose hand controls or try tracking the colored face of your real racket.
              </p>

              <div className="tt-actions">
                <button
                  type="button"
                  className="primary giant"
                  onClick={() => void startCameraAndSetup(false)}
                >
                  {settings.hand ? `Quick Play · Ready with ${settings.hand} hand` : 'Quick Play · Open Camera'}
                </button>
                {sim && settings.hand && settings.input === 'hand' && (
                  <button type="button" onClick={startPlay}>
                    Play in Simulator
                  </button>
                )}
              </div>
              <p className="tt-quick-note">Frame your shoulders and paddle hand. Complete 3 practice returns, then play.</p>
              <fieldset className="tt-input-picker">
                <legend>Controller</legend>
                <div className="seg">
                  <button type="button" aria-pressed={settings.input === 'hand'} onClick={() => updateSettings({ input: 'hand' })}>Hand controls</button>
                  <button type="button" aria-pressed={settings.input === 'racket'} disabled={sim} onClick={() => updateSettings({ input: 'racket' })}>Physical racket · experimental</button>
                </div>
                {settings.input === 'racket' && <p className="dim">Calibrate your front face (e.g. red or blue) and optionally your back face (black or colored). When tilted or edge-on, tracking stays locked to your hand automatically. No marker or camera upload.</p>}
              </fieldset>
              <fieldset className="tt-hand-picker">
                <legend>Which hand holds your paddle?</legend>
                <div className="tt-hand-grid">
                  <button
                    type="button"
                    data-hand="left"
                    aria-pressed={settings.hand === 'left'}
                    onClick={() => chooseHand('left')}
                  >
                    <strong>Left-handed</strong>
                    <small>{settings.input === 'racket' ? 'Racket in left hand · left-side forehand' : 'Left wrist controls paddle · left-side forehand'}</small>
                  </button>
                  <button
                    type="button"
                    data-hand="right"
                    aria-pressed={settings.hand === 'right'}
                    onClick={() => chooseHand('right')}
                  >
                    <strong>Right-handed</strong>
                    <small>{settings.input === 'racket' ? 'Racket in right hand · right-side forehand' : 'Right wrist controls paddle · right-side forehand'}</small>
                  </button>
                </div>
                {!settings.hand && (
                  <p className="tt-ask-note">Pick your paddle hand now, or raise it in camera setup.</p>
                )}
              </fieldset>

              {error && <p className="error">{error}</p>}
            </div>

            <aside className="panel tt-options-panel">
              <div className="tt-ladder-head">
                <h2>Match setup</h2>
                <span className="tt-ladder-badge">{progress.stagesWon.length}/5 Rivals cleared</span>
              </div>
              <fieldset>
                <legend>Rival ladder</legend>
                <div className="seg tt-rival-seg">
                  {TABLE_TENNIS_STAGES.map((st) => {
                    const beaten = progress.stagesWon.includes(st.stage);
                    return (
                      <button
                        key={st.stage}
                        type="button"
                        data-stage={st.stage}
                        data-beaten={String(beaten)}
                        aria-pressed={stage === st.stage}
                        onClick={() => setStage(st.stage)}
                      >
                        <span>{st.stage} · {st.rivalName}</span>
                        {beaten && <b>★</b>}
                      </button>
                    );
                  })}
                </div>
                <p className="dim">
                  <b>vs {lesson.rivalName}</b> ({lesson.title}) — {lesson.instruction}
                </p>
              </fieldset>

              <fieldset>
                <legend>Match format</legend>
                <div className="seg">
                  {([
                    ['set', 'First to 5'],
                    ['arcade', '60s Rally'],
                  ] as [TableTennisMatchMode, string][]).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={settings.matchMode === mode}
                      onClick={() => updateSettings({ matchMode: mode })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Ball speed</legend>
                <div className="seg">
                  {(['chill', 'sport', 'pro'] as TableTennisPace[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={settings.pace === p}
                      onClick={() => updateSettings({ pace: p })}
                    >
                      {p[0].toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Paddle locker</legend>
                <div className="tt-locker">
                  {PADDLE_SKINS.map((skin) => {
                    const unlocked = progress.unlocked.includes(skin.id);
                    const equipped = progress.selectedSkin === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        data-skin={skin.id}
                        aria-pressed={equipped}
                        disabled={!unlocked}
                        title={unlocked ? `Equip ${skin.name}` : `Locked: ${skin.unlockHint}`}
                        onClick={() => equipSkin(skin.id)}
                      >
                        <i style={{ background: skin.frontHex, borderColor: skin.edgeHex }} />
                        <span>{skin.name}</span>
                        {!unlocked && <small>{skin.unlockHint}</small>}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="tt-quests">
                {tableTennisQuests(progress)
                  .slice(0, 2)
                  .map((q) => (
                    <div key={q.id} className="tt-quest" data-done={String(q.done)}>
                      <span>
                        {q.done ? '✓ ' : ''}
                        {q.label} → <b>{q.reward}</b>
                      </span>
                      <small>
                        {q.current}/{q.target}
                      </small>
                    </div>
                  ))}
              </div>

              <div className="tt-check-row">
                <label className="tt-check">
                  <input
                    type="checkbox"
                    checked={settings.circles}
                    onChange={(e) => updateSettings({ circles: e.target.checked })}
                  />
                  Target rings
                </label>

                <label className="tt-check">
                  <input
                    type="checkbox"
                    checked={settings.practice}
                    onChange={(e) => updateSettings({ practice: e.target.checked })}
                  />
                  Practice warm-up first <small className="dim">(3 legal returns)</small>
                </label>
              </div>
            </aside>
          </section>
        </main>
      )}

      {screen.at === 'setup' && (
        <main className="screen tt-setup">
          <header className="moon-masthead">
            <a className="logo" href="/">AIR GAMES</a>
            <span className="moon-eyebrow">GET READY · TABLE TENNIS · STAGE {stage}</span>
            <button type="button" className="ghost" onClick={() => setScreen({ at: 'lobby' })}>
              ← Back
            </button>
          </header>

          <div className="setup-workspace">
            <div className="setup-camera">
              {settings.input === 'racket' ? <RacketPreview video={video} target /> : <CameraView game="tabletennis" n={1} guide />}
              <span className="camera-label">
                {sim ? 'SIMULATOR · synthetic pose' : 'LIVE CAMERA · stays on your device'}
              </span>
              <div className="setup-prompt" role="status" aria-live="polite">
                <strong>{framing.message}</strong>
                <div className="setup-progress">
                  <i style={{ width: `${framing.progress * 100}%` }} />
                </div>
              </div>
            </div>

            <aside className="setup-instructions">
              <h2>Which hand holds your paddle?</h2>
              <p>{settings.input === 'racket'
                ? 'Select the hand holding the racket.'
                : 'Tap a button below or raise your paddle hand above your shoulder for 1 second.'}</p>

              <div className="tt-hand-grid">
                <button
                  type="button"
                  data-hand="left"
                  aria-pressed={settings.hand === 'left'}
                  onClick={() => chooseHand('left')}
                >
                  <strong>Left-handed</strong>
                  {raiseProgress.hand === 'left' && (
                    <small>Holding left hand… {Math.round(raiseProgress.pct * 100)}%</small>
                  )}
                </button>
                <button
                  type="button"
                  data-hand="right"
                  aria-pressed={settings.hand === 'right'}
                  onClick={() => chooseHand('right')}
                >
                  <strong>Right-handed</strong>
                  {raiseProgress.hand === 'right' && (
                    <small>Holding right hand… {Math.round(raiseProgress.pct * 100)}%</small>
                  )}
                </button>
              </div>

              {settings.input === 'racket' && <section className="racket-calibration">
                <h3>Calibrate your racket &amp; hand</h3>
                <p>1. Center the front face (red/blue) in the yellow oval with wrist &amp; shoulders visible. 2. Optionally flip for the back face (black or colored).</p>
                <div className="racket-cal-actions">
                  <button
                    type="button"
                    disabled={!settings.hand || racket.calibrating || !racket.active}
                    onClick={() => racketTracker.calibrate('front')}
                  >
                    {racket.hasFront ? 'Recalibrate front face' : 'Calibrate front face'}
                  </button>
                  <button
                    type="button"
                    disabled={!settings.hand || !racket.hasFront || racket.calibrating || !racket.active}
                    onClick={() => racketTracker.calibrate('back')}
                  >
                    {racket.hasBack ? 'Recalibrate back face' : 'Calibrate back face (optional)'}
                  </button>
                </div>
                <p role="status" aria-live="polite">{racket.message}</p>
                {racket.profile && (
                  <small>
                    Front: {racket.hasFront ? '✓ locked' : 'pending'} · Back: {racket.hasBack ? '✓ locked' : 'optional'} · Hand continuity: active
                  </small>
                )}
              </section>}
              <button
                type="button"
                className="primary"
                disabled={!settings.hand || (!framing.ok && !sim) || (settings.input === 'racket' && (!racket.ready || racket.calibrating))}
                onClick={startPlay}
              >
                Start Table Tennis
              </button>
              {sim && settings.hand && settings.input === 'hand' && (
                <button type="button" onClick={startPlay}>
                  Continue in simulator
                </button>
              )}
            </aside>
          </div>
        </main>
      )}

      {screen.at === 'play' && settings.hand && (
        <>
          <div className="player-inset">
            {settings.input === 'racket' ? <RacketPreview video={video} /> : <CameraView game="tabletennis" n={1} guide compact />}
            <span>
              {settings.input === 'racket'
                ? `${racket.faceVisible ? (racket.observation?.face === 'back' ? 'Back' : 'Front') : racket.ready ? 'Hand+Racket' : 'Show face'} · ${settings.hand === 'left' ? 'Left' : 'Right'}`
                : `You · ${settings.hand === 'left' ? 'Left' : 'Right'} hand`}
            </span>
          </div>
          <div className="moon-game" data-game="tabletennis">
            <TableTennisPlay
              key={screen.roundId}
              n={1}
              stage={stage}
              mode={settings.pace}
              team={false}
              best={0}
              onEnd={(scores, notes) => {
                setPaused(false);
                setProgress(tableTennisProgress());
                setScreen({ at: 'results', score: scores[0] ?? 0, notes: notes?.[0] ?? [] });
              }}
            />
          </div>
          {paused && (
            <div className="pause">
              <div className="panel">
                <h1>Paused</h1>
                <p className="muted">
                  Playing {settings.hand}-handed · Stage {stage}. Keep playing or adjust your hand.
                </p>
                <div className="row" style={{ justifyContent: 'center' }}>
                  <button type="button" className="primary" onClick={resume}>
                    Keep playing
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void toggleFullscreen(true);
                      resume();
                    }}
                  >
                    Fullscreen &amp; resume
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resume();
                      setScreen({ at: 'setup' });
                    }}
                  >
                    Change hand / setup
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {screen.at === 'results' && (
        <main className="screen tt-results" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <p className="moon-eyebrow">
            TABLE TENNIS AR · STAGE {stage} VS {lesson.rivalName.toUpperCase()} COMPLETE
          </p>
          <h1>Match Complete!</h1>
          <div className="panel result" style={{ textAlign: 'center', minWidth: 'min(480px, 92vw)' }}>
            <h2>
              {settings.hand === 'left' ? 'Left-handed' : 'Right-handed'} ·{' '}
              {settings.matchMode === 'set' ? 'First to 5' : '60s Rally'}
            </h2>
            <p className="score num">{screen.score}</p>
            <ul className="tt-result-notes">
              {screen.notes.map((line) => (
                <li key={line} className={line.startsWith('UNLOCKED') ? 'tt-unlock-banner' : undefined}>
                  {line}
                </li>
              ))}
            </ul>
            <div className="tt-quests" style={{ marginTop: 12, textAlign: 'left' }}>
              {tableTennisQuests(progress).map((q) => (
                <div key={q.id} className="tt-quest" data-done={String(q.done)}>
                  <span>
                    {q.done ? '✓ ' : ''}
                    {q.label} → <b>{q.reward}</b>
                  </span>
                  <small>
                    {q.current}/{q.target}
                  </small>
                </div>
              ))}
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button type="button" className="primary" onClick={startPlay}>
              ↻ Play again
            </button>
            {stage < 5 && (
              <button
                type="button"
                onClick={() => {
                  setStage((s) => Math.min(5, s + 1));
                  startPlay();
                }}
              >
                Next stage →
              </button>
            )}
            <button type="button" onClick={() => setScreen({ at: 'lobby' })}>
              Paddle locker
            </button>
            <button type="button" onClick={() => setScreen({ at: 'setup' })}>
              Change hand / setup
            </button>
          </div>
        </main>
      )}
    </Shell.Provider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
