import { useEffect, useRef, useState } from 'react';
import { playUiCue } from './audio.ts';
import { grip, players } from './pose.ts';
import { MENU_HOLD_PRESETS, menuSettings, saveMenuSettings, type MenuHoldMs, type MenuReachMode } from './menu-selection.ts';
import './gesture-guide.css';

const HOLD_LABELS: Record<MenuHoldMs, string> = {
  600: '0.6s · Fast',
  900: '0.9s · Quick',
  1200: '1.2s · Balanced',
  1500: '1.5s · Steady',
};

export function GestureGuide({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [cfg, setCfg] = useState(menuSettings);
  const [live, setLive] = useState({ present: false, handSeen: false, fist: false });

  useEffect(() => {
    const d = dialogRef.current!;
    d.showModal();
    const id = window.setInterval(() => {
      const p = players[0];
      const h = p.hands[1];
      setLive({
        present: p.present,
        handSeen: !!h?.seen && performance.now() - h.t < 400,
        fist: grip.closed && performance.now() - grip.seenAt < 1200,
      });
    }, 150);
    return () => {
      clearInterval(id);
      d.close();
    };
  }, []);

  const pickHold = (holdMs: MenuHoldMs) => {
    playUiCue('toggle');
    setCfg(saveMenuSettings({ holdMs }));
  };

  const pickReach = (reach: MenuReachMode) => {
    playUiCue('toggle');
    setCfg(saveMenuSettings({ reach }));
  };

  return (
    <dialog
      ref={dialogRef}
      className="moon-gesture-guide"
      aria-labelledby="gesture-guide-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div>
          <p className="moon-eyebrow">HAND CONTROLS &amp; SETTINGS</p>
          <h2 id="gesture-guide-title">How to move &amp; select</h2>
        </div>
        <div className="moon-gesture-header-right">
          <span className="moon-live-hand-pill" data-on={String(live.handSeen)}>
            <i aria-hidden="true" />
            {!live.handSeen ? 'Raise right hand' : live.fist ? 'Right hand · FIST' : 'Right hand · Open'}
          </span>
          <button type="button" className="ghost" onClick={onClose} aria-label="Close hand guide">Close</button>
        </div>
      </header>

      <div className="moon-gesture-grid">
        <article>
          <span className="moon-g-icon" aria-hidden="true">✋</span>
          <h3>Aim anywhere</h3>
          <p>Use your <strong>right hand</strong> to move the glowing ring across tabs, cards, and edges.</p>
        </article>
        <article>
          <span className="moon-g-icon" aria-hidden="true">◎</span>
          <h3>Hold to click</h3>
          <p>Keep steady on any button or game card until the lime ring fills. Move away to pick the next item.</p>
        </article>
        <article>
          <span className="moon-g-icon" aria-hidden="true">↔</span>
          <h3>Slide the game bar</h3>
          <p>Lower your hand onto the thick bottom bar and glide left or right. Make a <strong>fist</strong> for an even looser grip.</p>
        </article>
        <article>
          <span className="moon-g-icon" aria-hidden="true">🖱️</span>
          <h3>Mouse &amp; touch</h3>
          <p>Moving your mouse or tapping pauses hand hover briefly so both work seamlessly together.</p>
        </article>
      </div>

      <section className="moon-gesture-settings" aria-label="Hand navigation settings">
        <div>
          <strong>Hover select time</strong>
          <small>Choose how quickly holding selects a button or game</small>
          <div className="moon-g-pills" role="group" aria-label="Hover select duration">
            {MENU_HOLD_PRESETS.map((ms) => (
              <button
                key={ms}
                type="button"
                aria-pressed={cfg.holdMs === ms}
                onClick={() => pickHold(ms)}
              >
                {HOLD_LABELS[ms]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <strong>Edge reach mapping</strong>
          <small>Wide makes side buttons, top tabs &amp; the bottom bar easy without stepping off-camera</small>
          <div className="moon-g-pills" role="group" aria-label="Hand edge reach mapping">
            <button type="button" aria-pressed={cfg.reach === 'wide'} onClick={() => pickReach('wide')}>
              Wide · Easy edges
            </button>
            <button type="button" aria-pressed={cfg.reach === 'standard'} onClick={() => pickReach('standard')}>
              Standard · Full frame
            </button>
          </div>
        </div>
      </section>

      <footer>
        <span className="moon-g-note">Changes apply immediately and save automatically.</span>
        <button type="button" className="primary" onClick={() => { playUiCue('confirm'); onClose(); }}>Done</button>
      </footer>
    </dialog>
  );
}
