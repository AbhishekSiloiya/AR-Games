import '../../ui.css';
import '../../moon.css';
import '../../session-screens.css';
import './tennis-proof.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadAudio, setAudioPaused } from '../../audio.ts';
import { toggleFullscreen } from '../../fullscreen.ts';
import { players, setPlayers, sim, startPose } from '../../pose.ts';
import { CameraView } from '../../setup.tsx';
import { Shell, play } from '../../stage.tsx';
import { TENNIS_CAST, assignCastSlot, athleteOf, type CastSlot, type TennisAthleteId } from './tennis-cast.ts';
import { calibrateBodyProportions, detectHandRaise } from './tennis-motion.ts';
import { RACKET_SKINS, selectTennisSkin, tennisProgress, type RacketSkinId } from './tennis-progression.ts';
import {
  saveTennisSettings,
  setSessionTennisSettings,
  tennisSettings,
  type Handedness,
  type TennisMatchFormat,
  type TennisMusicChoice,
  type TennisPace,
  type TennisSettings,
  type TennisTeamMode,
} from './tennis-settings.ts';
import { TENNIS_SURFACE_LIST, TENNIS_SURFACES, type TennisSurfaceId } from './tennis-surfaces.ts';

const LawnTennisPlay = play(() => import('./tennis.ts'));

type Screen =
  | { at: 'lobby' }
  | { at: 'setup' }
  | { at: 'play'; roundId: number }
  | { at: 'results'; score: number; notes: string[] };

function App() {
  const video = useRef<HTMLVideoElement>(null);
  const [settings, setSettings] = useState(tennisSettings);
  const [activeConfig, setActiveConfig] = useState<TennisSettings | null>(null);
  const [activeCastSlot, setActiveCastSlot] = useState<CastSlot>('hero');
  const [progress, setProgress] = useState(tennisProgress);
  const [screen, setScreen] = useState<Screen>({ at: 'lobby' });
  const [paused, setPaused] = useState(false);
  const [cameraReady, setCameraReady] = useState(sim);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState<''|'camera'|'court'>('');
  const [startupElapsed,setStartupElapsed]=useState<number|null>(null);
  const [cameraReadyMs,setCameraReadyMs]=useState<number|null>(null);
  const startAt=useRef(0);
  const cameraStarting=useRef(false);
  const [calibrationPose,setCalibrationPose]=useState({ready:false,handX:0,handY:0});
  const prewarm = (chosen= settings) => {
    void import('../../engine.ts').then(()=>import('./tennis.ts')).then(m=>m.prewarmTennisAssets(chosen)).catch(()=>{});
  };
  const [status, setStatus] = useState('Step into view so your shoulders and hands show clearly.');
  const [legsStatus, setLegsStatus] = useState('Checking full-body framing…');
  const [raisePct, setRaisePct] = useState<{ hand: Handedness | null; pct: number }>({ hand: null, pct: 0 });
  const roundCounter = useRef(1);

  const update = (patch: Parameters<typeof saveTennisSettings>[0]) => setSettings(saveTennisSettings(patch));
  const assignSlot = (slot: CastSlot, id: TennisAthleteId) => {
    const next = assignCastSlot(settings, slot, id);
    update(next);
  };
  const chooseHero = (hero: TennisAthleteId) => assignSlot('hero', hero);
  const equipSkin = (id: RacketSkinId) => setProgress(selectTennisSkin(id));

  useEffect(() => {
    if (sim && video.current) void startPose(video.current);
  }, []);
  // One selected court/cast only; prewarm after the lobby renders, not all models.
  useEffect(()=>{
    const timer=window.setTimeout(()=>prewarm(settings),180);
    return ()=>clearTimeout(timer);
  },[settings.surface,settings.hero,settings.rival,settings.partner,settings.rival2,settings.teamMode]);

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

  const starting = useRef(false);
  const startPlay = async (chosen = activeConfig ? { ...activeConfig, hand: settings.hand, p2Hand: settings.p2Hand } : settings) => {
    if (starting.current || !chosen.hand) return;
    starting.current = true;
    if (activeConfig) {
      setSessionTennisSettings(chosen);
      setActiveConfig(chosen);
    }
    if(!startAt.current)startAt.current=performance.now();
    setLoading('court');prewarm(chosen);
    try {
      await import('../../engine.ts');
      setError('');
      setPaused(false);
      void setAudioPaused(false);
      setPlayers(chosen.teamMode === 'coop-doubles' ? 2 : 1);
      setScreen({ at: 'play', roundId: ++roundCounter.current });
    } catch {
      setError('3D graphics could not start. Enable hardware acceleration in a WebGL2-capable browser and retry.');
      setSessionTennisSettings(null);setActiveConfig(null);
      setScreen({ at: 'lobby' });setLoading('');startAt.current=0;
    } finally { starting.current = false; }
  };

  const openSetup = async (quick = false, selected = false) => {
    if(cameraStarting.current||starting.current)return;
    cameraStarting.current=true;
    startAt.current=performance.now();setStartupElapsed(null);setCameraReadyMs(cameraReady?0:null);
    setLoading(cameraReady?'court':'camera');
    setError('');
    // Quick Play uses a session-only preset so saved preferences (Club/Pro, BO3/BO5, doubles, Body-led) stay intact.
    const chosen = quick
      ? { ...settings, format: 'rally' as const, teamMode: 'singles' as const, pace: 'chill' as const, footwork: 'assisted' as const }
      : settings;
    setSessionTennisSettings(quick ? chosen : null);
    setActiveConfig(quick ? chosen : null);
    prewarm(chosen);
    void setAudioPaused(false);
    void loadAudio();
    if (!cameraReady) {
      try {
        await startPose(video.current!);
        setCameraReady(true);setCameraReadyMs(Math.round(performance.now()-startAt.current));
      } catch (err) {
        setError(`Camera unavailable: ${(err as Error).message}. Allow camera access or open with ?sim.`);
        setLoading('');cameraStarting.current=false;startAt.current=0;return;
      }
    }
    setPlayers(chosen.teamMode === 'coop-doubles' ? 2 : 1);
    cameraStarting.current=false;
    if ((quick||selected)&&chosen.hand) void startPlay(chosen);
    else {setLoading('');setScreen({ at:'setup' });startAt.current=0;}
  };

  useEffect(() => {
    if (screen.at !== 'setup') return;
    let raf = 0;
    let last = 0;
    let raiseHand: Handedness | null = null;
    let raiseMs = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(120, Math.max(0, now - last)) : 0;
      if (last && now - last < 80) return;
      last = now;
      const p = players[0];
      const cal = p.present ? calibrateBodyProportions(p.body) : null;
      if (!cal) {
        setStatus('Step into view — keep shoulders and racket hand visible.');
        setLegsStatus('Waiting for player silhouette…');
        setRaisePct({ hand: null, pct: 0 });setCalibrationPose({ready:false,handX:0,handY:0});
        return;
      }
      const wr=p.body[settings.hand==='left'?15:16];
      const ready=!!wr&&wr[2]>.35;
      setCalibrationPose({ready,handX:ready?Math.max(-1,Math.min(1,(wr[0]-(p.body[11][0]+p.body[12][0])/2)/cal.shoulderSpan)):0,
        handY:ready?Math.max(-1,Math.min(1,((p.body[11][1]+p.body[12][1])/2+cal.torsoHeight*.45-wr[1])/cal.torsoHeight)):0});
      const kidNote = cal.scale >= 1.25 ? 'Kid-size reach boost active' : 'Full-body scale locked';
      setLegsStatus(cal.legsVisible ? `Full body ready · ${kidNote}` : `Upper-body assist ready · ${kidNote}`);
      const raised = detectHandRaise(p.body);
      if (raised && raised === raiseHand) {
        raiseMs += dt;
        if (raiseMs >= 850) {
          update({ hand: raised });
          raiseMs = 0;
          raiseHand = null;
        }
      } else {
        raiseHand = raised;
        raiseMs = raised ? dt : 0;
      }
      setRaisePct({ hand: raiseHand, pct: Math.min(1, raiseMs / 850) });
      setStatus(settings.hand ? 'Looks great — press Start Match!' : 'Tap Left or Right, or raise your racket hand.');
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [screen.at, settings.hand]);

  useEffect(() => {
    Object.assign(window, {
      render_game_to_text: () => {
        const snap = (window as Window & { __tennis?: { snapshot: () => unknown } }).__tennis?.snapshot();
        return JSON.stringify({
          screen: screen.at,
          surface: settings.surface,
          pace: settings.pace,
          format: settings.format,
          teamMode: settings.teamMode,
          footwork:settings.footwork,
          hero: settings.hero,
          rival: settings.rival,
          hand: settings.hand,
          paused,
          startupElapsed,
          cameraReadyMs,
          loading,
          ...(snap ? { play: snap } : {}),
        });
      },
    });
    return () => {
      delete (window as Window & { render_game_to_text?: () => string }).render_game_to_text;
    };
  }, [screen.at, settings, paused, startupElapsed, cameraReadyMs, loading]);

  const shownSettings = activeConfig ? { ...activeConfig, hand: settings.hand, p2Hand: settings.p2Hand } : settings;
  const activeSurface = TENNIS_SURFACES[shownSettings.surface];
  const hero = athleteOf(shownSettings.hero);
  const partner = athleteOf(shownSettings.partner);
  const rival = athleteOf(shownSettings.rival);
  const rival2 = athleteOf(shownSettings.rival2);
  const clearSessionPreset = () => { setSessionTennisSettings(null); setActiveConfig(null); };

  return (
    <Shell.Provider value={shell}>
      <video className="mirror" ref={video} muted playsInline />
      {loading && <div className="lt-loading" role="status" aria-live="polite">
        <div className="lt-loading-card"><span className="lt-loading-spinner"/><small>LAWN TENNIS</small>
          <h2>{loading==='camera'?'Connecting your camera':'Preparing your court'}</h2>
          <p>{loading==='camera'?'Allow camera access if asked. The pose tracker is starting.':'Loading selected court and athletes. Your game starts as soon as they are ready.'}</p>
        </div>
      </div>}

      {screen.at === 'lobby' && (
        <main
          className="screen lt-lobby"
          data-surface={settings.surface}
          style={{ ['--lt-hero-art' as string]: `url(${activeSurface.cardUrl})` }}
        >
          <header className="moon-masthead">
            <a className="logo" href="/">AIR GAMES</a>
            <span className="moon-eyebrow">RACKET CLUB · LAWN TENNIS</span>
          </header>

          <section className="lt-hero">
            <div className="lt-copy">
              <p className="moon-eyebrow">WII-STYLE FULL-BODY ARCADE TENNIS · NO REAL RACKET NEEDED</p>
              <h1>LAWN TENNIS</h1>
              <p className="lt-lead">
                Hands, arms, body, and legs control your 3D athlete across four championship courts — solo or 2v2 doubles, from kids Chill to fast Pro mode.
              </p>

              <div className="lt-quick">
                <button type="button" className="primary giant" onClick={() => void openSetup(true)}>Quick Play ↗</button>
                <span>Singles · Chill · 3 warm-up returns · first to 7</span>
                <button type="button" className="lt-play-selected" onClick={()=>void openSetup(false,true)}>Play selected match</button>
              </div>
              {error && <p className="error" role="alert">{error}</p>}
              <fieldset className="lt-group">
                <legend>Choose your court</legend>
                <div className="lt-court-grid">
                  {TENNIS_SURFACE_LIST.map((surf) => (
                    <button
                      key={surf.id}
                      type="button"
                      className="lt-court-card"
                      data-court={surf.id}
                      aria-pressed={settings.surface === surf.id}
                      onClick={() => update({ surface: surf.id as TennisSurfaceId })}
                    >
                      <img className="lt-court-thumb" src={surf.cardUrl} alt={surf.name} />
                      <span className="lt-court-meta">
                        <strong>{surf.shortName}</strong>
                        <small>{surf.stats.speedLabel} · {surf.stats.bounceLabel}</small>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="dim">{activeSurface.name} — {activeSurface.tagline}</p>
              </fieldset>

              <fieldset className="lt-group">
                <legend>Players &amp; mode</legend>
                <div className="seg">
                  {([
                    ['singles', 'Singles 1v1'],
                    ['solo-doubles', 'Doubles (AI Partner)'],
                    ['coop-doubles', 'Doubles (2 Humans)'],
                  ] as [TennisTeamMode, string][]).map(([m, label]) => (
                    <button key={m} type="button" aria-pressed={settings.teamMode === m} onClick={() => { update({ teamMode: m }); if (m === 'singles' && (activeCastSlot === 'partner' || activeCastSlot === 'rival2')) setActiveCastSlot('hero'); }}>
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {settings.teamMode === 'singles' ? (
                <>
                  <fieldset className="lt-group">
                    <legend>Choose your player ({hero.name})</legend>
                    <div className="lt-cast-grid">
                      {TENNIS_CAST.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          className="lt-cast-btn"
                          data-hero={a.id}
                          aria-pressed={settings.hero === a.id}
                          onClick={() => chooseHero(a.id)}
                        >
                          <img className="lt-avatar-img" src={a.portraitUrl} alt={a.name} style={{ borderColor: a.trimHex }} />
                          <div>
                            <strong>{a.name}</strong>
                            <small>{a.gender === 'boy' ? 'Boy' : 'Girl'} · {a.styleTag}</small>
                          </div>
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="lt-group">
                    <legend>Choose rival ({rival.name})</legend>
                    <div className="seg">
                      {TENNIS_CAST.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          data-rival={a.id}
                          aria-pressed={settings.rival === a.id}
                          onClick={() => assignSlot('rival', a.id)}
                        >
                          {a.name}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : (
                <fieldset className="lt-group lt-doubles-picker">
                  <legend>
                    Doubles teams · tap a slot, then pick a character
                  </legend>
                  <div className="lt-teams-row">
                    <div className="lt-team-box lt-team-you">
                      <span className="lt-team-title">YOUR TEAM</span>
                      <div className="lt-team-slots">
                        <button type="button" className="lt-slot-chip" data-slot="hero" data-color="gold" aria-pressed={activeCastSlot === 'hero'} onClick={() => setActiveCastSlot('hero')}>
                          <img src={athleteOf(settings.hero).portraitUrl} alt={athleteOf(settings.hero).name} />
                          <span><strong>{athleteOf(settings.hero).name}</strong><small>{settings.teamMode === 'coop-doubles' ? 'P1 · Left lane' : 'You · Back'}</small></span>
                        </button>
                        <button type="button" className="lt-slot-chip" data-slot="partner" data-color="cyan" aria-pressed={activeCastSlot === 'partner'} onClick={() => setActiveCastSlot('partner')}>
                          <img src={athleteOf(settings.partner).portraitUrl} alt={athleteOf(settings.partner).name} />
                          <span><strong>{athleteOf(settings.partner).name}</strong><small>{settings.teamMode === 'coop-doubles' ? 'P2 · Right lane' : 'AI · Net'}</small></span>
                        </button>
                      </div>
                    </div>
                    <span className="lt-vs-badge">VS</span>
                    <div className="lt-team-box lt-team-opp">
                      <span className="lt-team-title">RIVAL TEAM</span>
                      <div className="lt-team-slots">
                        <button type="button" className="lt-slot-chip" data-slot="rival" data-color="coral" aria-pressed={activeCastSlot === 'rival'} onClick={() => setActiveCastSlot('rival')}>
                          <img src={athleteOf(settings.rival).portraitUrl} alt={athleteOf(settings.rival).name} />
                          <span><strong>{athleteOf(settings.rival).name}</strong><small>Left lane</small></span>
                        </button>
                        <button type="button" className="lt-slot-chip" data-slot="rival2" data-color="orange" aria-pressed={activeCastSlot === 'rival2'} onClick={() => setActiveCastSlot('rival2')}>
                          <img src={athleteOf(settings.rival2).portraitUrl} alt={athleteOf(settings.rival2).name} />
                          <span><strong>{athleteOf(settings.rival2).name}</strong><small>Net lane</small></span>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="lt-cast-grid">
                    {TENNIS_CAST.map((a) => {
                      const roleLabel =
                        settings.hero === a.id ? (settings.teamMode === 'coop-doubles' ? 'P1 · Left' : 'You')
                          : settings.partner === a.id ? (settings.teamMode === 'coop-doubles' ? 'P2 · Right' : 'AI Partner')
                            : settings.rival === a.id ? 'Rival 1' : 'Rival 2';
                      return (
                        <button
                          key={a.id}
                          type="button"
                          className="lt-cast-btn"
                          data-hero={a.id}
                          aria-pressed={settings[activeCastSlot] === a.id}
                          onClick={() => assignSlot(activeCastSlot, a.id)}
                        >
                          <img className="lt-avatar-img" src={a.portraitUrl} alt={a.name} style={{ borderColor: a.trimHex }} />
                          <div>
                            <strong>{a.name}</strong>
                            <small>{roleLabel} · swaps if taken</small>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {settings.teamMode === 'coop-doubles' && (
                    <div className="lt-coop-note">
                      <small>Experimental 2-player camera mode: stand side-by-side (P1 Left half, P2 Right half).</small>
                      <div className="seg">
                        <button type="button" aria-pressed={settings.p2Hand === 'left'} onClick={() => update({ p2Hand: 'left' })}>P2 Left hand</button>
                        <button type="button" aria-pressed={settings.p2Hand === 'right'} onClick={() => update({ p2Hand: 'right' })}>P2 Right hand</button>
                      </div>
                    </div>
                  )}
                </fieldset>
              )}

              <div className="lt-actions">
                <button type="button" className="primary giant" onClick={() => void openSetup()}>
                  Step on Court ↗
                </button>
                {sim && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = settings.hand ? settings : saveTennisSettings({hand:'right'});
                      setSettings(chosen);
                      void startPlay(chosen);
                    }}
                  >
                    Play in Simulator
                  </button>
                )}
              </div>

            </div>

            <aside className="panel lt-options">
              <h2>Match settings</h2>

              <fieldset>
                <legend>Speed &amp; skill</legend>
                <div className="seg">
                  {([
                    ['chill', 'Chill (Kids)'],
                    ['club', 'Club'],
                    ['pro', 'Pro ⚡'],
                  ] as [TennisPace, string][]).map(([p, label]) => (
                    <button key={p} type="button" aria-pressed={settings.pace === p} onClick={() => update({ pace: p })}>
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Footwork</legend>
                <div className="seg">
                  <button type="button" aria-pressed={settings.footwork==='assisted'} onClick={()=>update({footwork:'assisted'})}>Assisted</button>
                  <button type="button" aria-pressed={settings.footwork==='body-led'} onClick={()=>update({footwork:'body-led'})}>Body-led</button>
                </div>
                <p className="dim">{settings.footwork==='assisted'?'Helps position your feet for each return.':'More lateral control from your lean and sidesteps.'}</p>
              </fieldset>
              <fieldset>
                <legend>Match format</legend>
                <div className="seg">
                  {([
                    ['practice', 'Practice'],
                    ['rally', 'Quick 7'],
                    ['quick', '1 Set (4g)'],
                    ['bo3', 'Best of 3'],
                    ['bo5', 'Best of 5'],
                  ] as [TennisMatchFormat, string][]).map(([f, label]) => (
                    <button key={f} type="button" aria-pressed={settings.format === f} onClick={() => update({ format: f })}>
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Racket hand</legend>
                <div className="seg">
                  <button type="button" data-hand="left" aria-pressed={settings.hand === 'left'} onClick={() => update({ hand: 'left' })}>Left</button>
                  <button type="button" data-hand="right" aria-pressed={settings.hand === 'right'} onClick={() => update({ hand: 'right' })}>Right</button>
                </div>
              </fieldset>

              <fieldset>
                <legend>Stadium music</legend>
                <div className="seg">
                  {([
                    ['auto', 'Court Mix'],
                    ['funky-disco', 'Disco'],
                    ['city-loop', 'City'],
                    ['ascend-loop', 'Finals'],
                    ['off', 'Off'],
                  ] as [TennisMusicChoice, string][]).map(([m, label]) => (
                    <button key={m} type="button" aria-pressed={settings.music === m} onClick={() => update({ music: m })}>
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend>Racket locker</legend>
                <div className="lt-skins">
                  {RACKET_SKINS.map((sk) => {
                    const unlocked = progress.unlocked.includes(sk.id);
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        disabled={!unlocked}
                        aria-pressed={progress.selectedSkin === sk.id}
                        title={unlocked ? sk.name : sk.unlockHint}
                        onClick={() => equipSkin(sk.id)}
                      >
                        <i style={{ background: sk.frameHex }} />
                        <span>{sk.name}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <label className="lt-check">
                <input type="checkbox" checked={settings.targetGuides} onChange={(e) => update({ targetGuides: e.target.checked })} />
                Show landing ring &amp; service box target
              </label>
            </aside>
          </section>
        </main>
      )}

      {screen.at === 'setup' && (
        <main className="screen lt-setup">
          <header className="moon-masthead">
            <a className="logo" href="/">AIR GAMES</a>
            <span className="moon-eyebrow">BODY SETUP · {activeSurface.shortName.toUpperCase()}</span>
            <button type="button" className="ghost" onClick={() => { clearSessionPreset(); setScreen({ at: 'lobby' }); }}>← Back</button>
          </header>

          <div className="setup-workspace">
            <div className="setup-camera">
              <CameraView game="tennis" n={shownSettings.teamMode === 'coop-doubles' ? 2 : 1} guide />
              <span className="camera-label">{sim ? 'SIMULATOR' : 'LIVE CAMERA · stays on your device'}</span>
              <div className="setup-prompt" role="status" aria-live="polite">
                <strong>{status}</strong>
                <small>{legsStatus}</small>
              </div>
            </div>

            <aside className="setup-instructions">
              <h2>Ready check</h2>
              <p>Leave arm’s-length space. Hold your racket hand out, then bring it across your chest. The marker should move with you.</p>
              <div className="lt-hand-check" aria-label="Live racket hand calibration">
                <div className="lt-hand-track"><span>LEFT</span><i style={{left:`${50+calibrationPose.handX*42}%`,top:`${50-calibrationPose.handY*36}%`,opacity:calibrationPose.ready?1:.25}}/><span>RIGHT</span></div>
                <small>{calibrationPose.ready?'Racket hand detected · try both sides':'Show shoulders and racket hand'}</small>
              </div>

              <div className="lt-hand-grid">
                <button type="button" data-hand="left" aria-pressed={settings.hand === 'left'} onClick={() => update({ hand: 'left' })}>
                  <strong>Left-handed</strong>
                  {raisePct.hand === 'left' && <small>Holding… {Math.round(raisePct.pct * 100)}%</small>}
                </button>
                <button type="button" data-hand="right" aria-pressed={settings.hand === 'right'} onClick={() => update({ hand: 'right' })}>
                  <strong>Right-handed</strong>
                  {raisePct.hand === 'right' && <small>Holding… {Math.round(raisePct.pct * 100)}%</small>}
                </button>
              </div>

              <button type="button" className="primary" disabled={!settings.hand} onClick={() => void startPlay(activeConfig ? { ...activeConfig, hand: settings.hand } : settings)}>
                Start {activeSurface.shortName} Match
              </button>
            </aside>
          </div>
        </main>
      )}

      {screen.at === 'play' && shownSettings.hand && (
        <>
          {!sim ? <div className="player-inset">
            <CameraView game="tennis" n={shownSettings.teamMode === 'coop-doubles' ? 2 : 1} guide compact />
            <span>{shownSettings.teamMode === 'singles' ? `${hero.name} vs ${rival.name}` : `${hero.name} & ${partner.name} vs ${rival.name} & ${rival2.name}`} · {shownSettings.pace.toUpperCase()}</span>
          </div> : <div className="lt-simulator-guide">SIMULATOR · Mouse to swing · A to toss</div>}
          <div className="moon-game" data-game="tennis">
            <LawnTennisPlay
              key={screen.roundId}
              onStartup={(phase)=>{
                if(phase==='ready'){setStartupElapsed(startAt.current?Math.round(performance.now()-startAt.current):null);startAt.current=0;setLoading('');}
                else if(phase==='error'){startAt.current=0;setLoading('');clearSessionPreset();setError('Court failed to load. Check your connection or reload and try again.');setScreen({at:'lobby'});}
              }}
              n={shownSettings.teamMode === 'coop-doubles' ? 2 : 1}
              stage={1}
              mode={shownSettings.pace}
              team={shownSettings.teamMode !== 'singles'}
              best={progress.bestRally}
              onEnd={(scores, notes) => {
                setPaused(false);
                setProgress(tennisProgress());
                setScreen({ at: 'results', score: scores[0] ?? 0, notes: notes?.[0] ?? [] });
              }}
            />
          </div>
          {paused && (
            <div className="pause">
              <div className="panel">
                <h1>Match Paused</h1>
                <p className="muted">{activeSurface.name} · {shownSettings.teamMode.replace('-', ' ')}</p>
                <div className="row" style={{ justifyContent: 'center' }}>
                  <button type="button" className="primary" onClick={resume}>Resume match</button>
                  <button type="button" onClick={() => { resume(); clearSessionPreset(); setScreen({ at: 'setup' }); }}>Setup / hand</button>
                  <button type="button" onClick={() => { resume(); clearSessionPreset(); setScreen({ at: 'lobby' }); }}>Change court</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {screen.at === 'results' && (
        <main className="screen lt-results" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <p className="moon-eyebrow">{activeSurface.name.toUpperCase()} · MATCH COMPLETE</p>
          <h1>{hero.name} vs {rival.name}</h1>
          <div className="panel result" style={{ textAlign: 'center', minWidth: 'min(480px, 92vw)' }}>
            <p className="score num">{shownSettings.format === 'rally' ? (screen.notes.find(line=>line.startsWith('Score: '))?.slice(7) ?? screen.score) : screen.score}</p>
            <ul className="lt-result-notes">
              {screen.notes.filter(line=>shownSettings.format!=='rally'||!line.startsWith('Score: ')).map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button type="button" className="primary" onClick={() => void startPlay(shownSettings)}>↻ Rematch</button>
            <button type="button" onClick={() => { clearSessionPreset(); setScreen({ at: 'lobby' }); }}>Switch court / cast</button>
          </div>
        </main>
      )}
    </Shell.Provider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
