import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { grip, players } from './pose.ts';
import { playUiCue } from './audio.ts';
import {
  menuHandPoint,
  menuScrollVelocity,
  menuSettings,
  newMenuHold,
  railRatioFromX,
  stepMenuHold,
  MENU_HOLD_MS,
} from './menu-selection.ts';
import './hand-cursor.css';

type Control = HTMLButtonElement | HTMLInputElement;
export const menuSelectionView = {
  visible: false,
  hand: 'right',
  holdMs: MENU_HOLD_MS,
  progress: 0,
  locked: false,
  target: '',
  scrolling: false,
  sliding: false,
  canScrollUp: false,
  canScrollDown: false,
};

const enabled = (el: Control) =>
  el.isConnected && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[inert]') && el.getClientRects().length > 0;
const area = (el: Control) => (el instanceof HTMLInputElement ? el.labels?.[0] ?? el : el);
const label = (el: Control | null) =>
  el ? (el.getAttribute('aria-label') ?? area(el).textContent ?? 'Option').replace(/\s+/g, ' ').trim().slice(0, 70) : '';

function controlAt(x: number, y: number, host: HTMLElement) {
  const hit = document.elementFromPoint(x, y)?.closest('button,input[type="checkbox"],input[type="radio"],label');
  const el = hit instanceof HTMLLabelElement ? hit.control : hit;
  return (el instanceof HTMLButtonElement || (el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type))) &&
    enabled(el) &&
    (host === document.body || host.contains(el))
    ? el
    : null;
}

function sliderIn(host: HTMLElement): HTMLElement | null {
  const scope = host === document.body ? document : host;
  const el = scope.querySelector<HTMLElement>('[data-hand-slider="true"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

function scrollableIn(host: HTMLElement): HTMLElement | null {
  if (host !== document.body) return host.scrollHeight > host.clientHeight + 4 ? host : null;
  const screen = document.querySelector<HTMLElement>('.screen');
  return screen && screen.scrollHeight > screen.clientHeight + 4 ? screen : null;
}

export function HandCursor() {
  const root = useRef<HTMLDivElement>(null),
    upRail = useRef<HTMLDivElement>(null),
    downRail = useRef<HTMLDivElement>(null),
    hold = useRef(newMenuHold<Control>());
  const [host, setHost] = useState<HTMLElement>(document.body);

  // A native modal lives above the document. Keep the pointer in that same top layer.
  useEffect(() => {
    const refresh = () => setHost(document.querySelector<HTMLDialogElement>('dialog[open]') ?? document.body);
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const cursor = root.current!,
      upEl = upRail.current!,
      downEl = downRail.current!,
      caption = cursor.querySelector('span')!,
      ring = cursor.querySelector<SVGCircleElement>('.menu-cursor-progress')!;
    let raf = 0,
      last = performance.now(),
      x = NaN,
      y = NaN,
      hot: Element | null = null,
      activeSlider: HTMLElement | null = null,
      selectedAt = -Infinity,
      manualUntil = 0,
      scrollTickDist = 0,
      lastRatio = -1,
      gripOwned = false;

    const clearHot = () => {
      hot?.classList.remove('hot', 'menu-option-hot');
      hot = null;
    };
    const clearSlider = () => {
      if (activeSlider) {
        activeSlider.dataset.handActive = 'false';
        activeSlider.dispatchEvent(new CustomEvent('moon-hand-scrub-end'));
        activeSlider = null;
        lastRatio = -1;
      }
    };
    const hideRails = () => {
      upEl.hidden = true;
      downEl.hidden = true;
      upEl.dataset.active = 'false';
      downEl.dataset.active = 'false';
    };
    const manual = () => {
      manualUntil = performance.now() + 750;
      stepMenuHold(hold.current, null, null, 0);
      clearHot();
      clearSlider();
      hideRails();
    };
    document.addEventListener('pointerdown', manual);
    document.addEventListener('keydown', manual, true);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const ms = now - last;
      last = now;
      const cfg = menuSettings();
      menuSelectionView.holdMs = cfg.holdMs;

      const point = now < manualUntil ? null : menuHandPoint(players[0], performance.now(), innerWidth, innerHeight, cfg.reach);
      cursor.hidden = !point;
      menuSelectionView.visible = !!point;
      if (!point) {
        x = y = NaN;
        stepMenuHold(hold.current, null, null, ms, cfg.holdMs);
        clearHot();
        clearSlider();
        hideRails();
        Object.assign(menuSelectionView, {
          progress: 0,
          target: '',
          locked: hold.current.fired,
          scrolling: false,
          sliding: false,
          canScrollUp: false,
          canScrollDown: false,
        });
        return;
      }

      // Small dead-zone + responsive glide so edges and bottom slider feel immediate and steady.
      if (!Number.isFinite(x)) {
        x = point.x;
        y = point.y;
      } else if (Math.hypot(point.x - x, point.y - y) > 3) {
        const k = 1 - Math.exp(-(Math.min(ms, 50) / 1000) * 12);
        x += (point.x - x) * k;
        y += (point.y - y) * k;
      }

      cursor.style.transform = `translate(${x}px, ${y}px)`;
      cursor.dataset.captionTop = String(y > innerHeight - 115);
      caption.style.left = `${Math.max(85, Math.min(innerWidth - 85, x)) - x + 36}px`;

      // Direct horizontal grab-rail control (open-hand hover inside bar OR wider fist lock!).
      const slider = sliderIn(host);
      const wantGrip = !!slider || host.classList.contains('moon-gesture-guide');
      if (wantGrip) {
        grip.hand = 1;
        grip.want = true;
        gripOwned = true;
      } else if (gripOwned) {
        grip.want = false;
        gripOwned = false;
      }
      const fistFresh = grip.closed && now - grip.seenAt < 1200;
      if (slider) {
        const r = slider.getBoundingClientRect();
        const padY = activeSlider === slider ? (fistFresh ? 82 : 44) : 26;
        const padX = 36;
        const insideSlider = x >= r.left - padX && x <= r.right + padX && y >= r.top - padY && y <= r.bottom + padY;
        if (insideSlider) {
          if (activeSlider !== slider) {
            clearHot();
            activeSlider = slider;
            slider.dataset.handActive = 'true';
            playUiCue('toggle', 1);
          }
          const ratio = railRatioFromX(x, r.left, r.width, 0.05);
          if (Math.abs(ratio - lastRatio) > 0.004) {
            lastRatio = ratio;
            slider.dispatchEvent(new CustomEvent('moon-hand-scrub', { detail: { ratio } }));
          }
          stepMenuHold(hold.current, null, null, ms, cfg.holdMs);
          hideRails();
          cursor.dataset.state = 'sliding';
          ring.style.strokeDashoffset = '0';
          caption.textContent = fistFresh ? 'Fist grip · sliding ↔' : 'Sliding games ↔';
          Object.assign(menuSelectionView, {
            progress: 1,
            locked: false,
            target: 'Game bar',
            scrolling: false,
            sliding: true,
            canScrollUp: false,
            canScrollDown: false,
          });
          return;
        }
      }
      clearSlider();

      const scroller = scrollableIn(host);
      const bounds = scroller && host !== document.body ? scroller.getBoundingClientRect() : { top: 0, bottom: innerHeight };
      const canUp = !!scroller && scroller.scrollTop > 2;
      const canDown = !!scroller && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2;
      const scrollVy = menuScrollVelocity({ x, y }, bounds, canUp, canDown);
      upEl.hidden = !canUp;
      downEl.hidden = !canDown;
      upEl.dataset.active = String(scrollVy < 0);
      downEl.dataset.active = String(scrollVy > 0);
      if (scrollVy !== 0 && scroller) {
        const delta = scrollVy * (Math.min(ms, 50) / 1000);
        scroller.scrollTop += delta;
        scrollTickDist += Math.abs(delta);
        if (scrollTickDist >= 180) {
          scrollTickDist = 0;
          playUiCue('toggle', scrollVy < 0 ? 1 : -1);
        }
        clearHot();
        stepMenuHold(hold.current, null, null, ms, cfg.holdMs);
        cursor.dataset.state = scrollVy < 0 ? 'scroll-up' : 'scroll-down';
        ring.style.strokeDashoffset = '100';
        caption.textContent = scrollVy < 0 ? 'Scrolling up ▲' : 'Scrolling down ▼';
        Object.assign(menuSelectionView, {
          progress: 0,
          locked: false,
          target: '',
          scrolling: true,
          sliding: false,
          canScrollUp: canUp,
          canScrollDown: canDown,
        });
        return;
      }
      scrollTickDist = 0;

      let over = controlAt(x, y, host);
      const previous = hold.current.target;
      if (!over && previous && enabled(previous) && (host === document.body || host.contains(previous))) {
        const r = area(previous).getBoundingClientRect();
        if (x > r.left - 22 && x < r.right + 22 && y > r.top - 22 && y < r.bottom + 22) over = previous;
      }
      const highlight = over ? area(over) : null;
      if (highlight !== hot) {
        clearHot();
        hot = highlight;
        hot?.classList.add(hot instanceof HTMLButtonElement ? 'hot' : 'menu-option-hot');
        if (hot) playUiCue('hover');
      }
      const result = stepMenuHold(hold.current, over, { x, y }, ms, cfg.holdMs);
      if (result.activate) selectedAt = now;
      const confirmed = hold.current.fired && now - selectedAt < 500;
      cursor.dataset.state = confirmed ? 'selected' : result.locked ? 'locked' : over ? 'holding' : 'aiming';
      ring.style.strokeDashoffset = String(confirmed ? 0 : 100 * (1 - result.progress));
      caption.textContent = confirmed
        ? 'Selected'
        : result.locked
          ? 'Move to continue'
          : over
            ? `Hold ${Math.max(0.1, Math.ceil(((1 - result.progress) * cfg.holdMs) / 100) / 10).toFixed(1)}s to choose`
            : `Right hand · ${cfg.reach === 'wide' ? 'Wide' : 'Std'}`;
      Object.assign(menuSelectionView, {
        progress: result.progress,
        locked: result.locked,
        target: label(over),
        scrolling: false,
        sliding: false,
        canScrollUp: canUp,
        canScrollDown: canDown,
      });
      if (result.activate && enabled(result.activate)) {
        playUiCue('confirm');
        result.activate.click();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearHot();
      clearSlider();
      hideRails();
      if (gripOwned) {
        grip.want = false;
        gripOwned = false;
      }
      document.removeEventListener('pointerdown', manual);
      document.removeEventListener('keydown', manual, true);
      Object.assign(menuSelectionView, {
        visible: false,
        progress: 0,
        target: '',
        scrolling: false,
        sliding: false,
        canScrollUp: false,
        canScrollDown: false,
      });
    };
  }, [host]);

  return createPortal(
    <>
      <div ref={upRail} className="menu-scroll-rail up" hidden aria-hidden="true">▲ Hold hand high to scroll up</div>
      <div ref={downRail} className="menu-scroll-rail down" hidden aria-hidden="true">▼ Hold hand low to scroll down</div>
      <div ref={root} className="menu-cursor" hidden aria-hidden="true">
        <svg viewBox="0 0 72 72">
          <circle className="menu-cursor-disc" cx="36" cy="36" r="25" />
          <circle className="menu-cursor-track" cx="36" cy="36" r="30" />
          <circle className="menu-cursor-progress" cx="36" cy="36" r="30" pathLength="100" />
          <g className="menu-cursor-hand" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M27 38V27a2 2 0 0 1 4 0v8-13a2 2 0 0 1 4 0v13-15a2 2 0 0 1 4 0v15-11a2 2 0 0 1 4 0v16l3-4a2 2 0 0 1 3 3l-7 12H31l-7-10a2 2 0 0 1 3-3l3 4" />
          </g>
          <path className="menu-cursor-check" d="m25 36 8 8 15-16" />
        </svg>
        <span>Right hand</span>
      </div>
    </>,
    host,
  );
}
