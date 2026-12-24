import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { MOON_CATALOG, MOON_CATEGORIES, moonCardArt, type MoonGameCategory } from './moon-catalog.ts';
import { playUiCue } from './audio.ts';

export type DeckGame = {
  id: string;
  name: string;
  tone: [string, string];
};

type GameDeckProps = {
  games: DeckGame[];
  clash: boolean;
  swayInFreeze: boolean;
  crewName: string;
  crewTag: string;
  stages: number;
  openStage: (g: DeckGame) => number;
  toneOf: (g: DeckGame) => CSSProperties;
  onSelect: (g: DeckGame, idx: number, el: HTMLElement) => void;
};

const swayFreezePoster = '/assets/moon/cards/freeze-sway-pilot.webp';

export function GameDeck({ games, clash, swayInFreeze, crewName, crewTag, stages, openStage, toneOf, onSelect }: GameDeckProps) {
  const [category, setCategory] = useState<'all' | MoonGameCategory>('all');
  const [pct, setPct] = useState(0);
  const [thumbPct, setThumbPct] = useState(32);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [rangeLabel, setRangeLabel] = useState('');
  const [dragging, setDragging] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ down: false, startX: 0, startLeft: 0, moved: false });
  const scrubRef = useRef({ down: false });

  const filtered = category === 'all' ? games : games.filter((g) => MOON_CATALOG[g.id]?.category === category);

  const syncControls = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = el.scrollLeft;
    setPct(maxScroll > 0 ? Math.max(0, Math.min(1, left / maxScroll)) : 0);
    setThumbPct(el.scrollWidth > 0 ? Math.max(18, Math.min(100, (el.clientWidth / el.scrollWidth) * 100)) : 100);
    setCanPrev(left > 4);
    setCanNext(left < maxScroll - 4);

    const firstCard = el.querySelector<HTMLElement>('.moon-poster');
    const step = firstCard ? firstCard.offsetWidth + 22 : 520;
    const perView = Math.max(1, Math.round(el.clientWidth / step));
    const count = filtered.length;
    const first = count ? Math.min(Math.max(1, count - perView + 1), Math.round(left / step) + 1) : 0;
    const last = Math.min(count, first + perView - 1);
    setRangeLabel(count <= perView ? `1–${count} of ${count}` : `${first}–${last} of ${count}`);
  }, [filtered.length]);

  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = 0;
    const raf = requestAnimationFrame(syncControls);
    el?.addEventListener('scrollend', syncControls);
    window.addEventListener('resize', syncControls);
    return () => {
      cancelAnimationFrame(raf);
      el?.removeEventListener('scrollend', syncControls);
      window.removeEventListener('resize', syncControls);
    };
  }, [category, games.length, syncControls]);

  const scrollByStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    playUiCue('tap');
    const firstCard = el.querySelector<HTMLElement>('.moon-poster');
    const step = firstCard ? firstCard.offsetWidth + 22 : 520;
    el.scrollBy({ left: step * dir, behavior: 'smooth' });
    window.setTimeout(syncControls, 460);
  };

  // Dragging / clicking directly anywhere on the chunky bottom rail moves the deck 1:1.
  const applyRailPointer = (clientX: number) => {
    const rail = railRef.current;
    const el = trackRef.current;
    if (!rail || !el) return;
    const rect = rail.getBoundingClientRect();
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 0) return;
    const thumbPx = (thumbPct / 100) * rect.width;
    const travel = Math.max(1, rect.width - thumbPx);
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left - thumbPx / 2) / travel));
    el.scrollLeft = ratio * maxScroll;
    setPct(ratio);
  };

  const onRailDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canPrev && !canNext) return;
    scrubRef.current.down = true;
    setScrubbing(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    applyRailPointer(e.clientX);
  };
  const onRailMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubRef.current.down) return;
    applyRailPointer(e.clientX);
  };
  const onRailUp = () => {
    if (!scrubRef.current.down) return;
    scrubRef.current.down = false;
    setScrubbing(false);
    syncControls();
  };

  useEffect(() => {
    const rail = railRef.current;
    const el = trackRef.current;
    if (!rail || !el) return;
    const onHandScrub = (ev: Event) => {
      const ratio = Number((ev as CustomEvent<{ ratio: number }>).detail?.ratio);
      if (!Number.isFinite(ratio)) return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      if (maxScroll <= 0) return;
      el.classList.add('scrubbing');
      const clamped = Math.max(0, Math.min(1, ratio));
      el.scrollLeft = clamped * maxScroll;
      setPct(clamped);
    };
    const onHandScrubEnd = () => {
      el.classList.remove('scrubbing');
      syncControls();
    };
    rail.addEventListener('moon-hand-scrub', onHandScrub);
    rail.addEventListener('moon-hand-scrub-end', onHandScrubEnd);
    return () => {
      el.classList.remove('scrubbing');
      rail.removeEventListener('moon-hand-scrub', onHandScrub);
      rail.removeEventListener('moon-hand-scrub-end', onHandScrubEnd);
    };
  }, [canPrev, canNext, syncControls]);

  // Grab-and-drag directly on the cards track too (mouse/pen; touch uses native momentum swipe).
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = trackRef.current;
    if (!el) return;
    dragRef.current = { down: true, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = trackRef.current;
    if (!d.down || !el) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) el.scrollLeft = d.startLeft - dx;
  };
  const endDrag = () => {
    if (!dragRef.current.down) return;
    dragRef.current.down = false;
    setDragging(false);
    window.setTimeout(() => { dragRef.current.moved = false; }, 0);
  };

  const thumbLeftPct = pct * (100 - thumbPct);

  return (
    <section className="moon-deck" aria-label="Game library">
      {/* Row 1: Big bold category filter tabs + modern integrated Prev/Next controls */}
      <div className="moon-deck-toolbar">
        <div className="moon-cat-tabs" role="tablist" aria-label="Filter games by category">
          {MOON_CATEGORIES.map((cat) => {
            const count = cat.id === 'all' ? games.length : games.filter((g) => MOON_CATALOG[g.id]?.category === cat.id).length;
            if (cat.id !== 'all' && count === 0) return null;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-pressed={active}
                onClick={() => {
                  playUiCue('toggle');
                  setCategory(cat.id);
                }}
              >
                <span>{cat.label}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </div>

        <div className="moon-deck-actions">
          <span className="moon-crew-status moon-crew-pill"><b>{crewName}</b> · {crewTag}</span>
          <div className="moon-step-group" role="group" aria-label="Scroll games">
            <button
              type="button"
              className="moon-step-btn"
              aria-label="Previous games"
              disabled={!canPrev}
              onClick={() => scrollByStep(-1)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button
              type="button"
              className="moon-step-btn"
              aria-label="Next games"
              disabled={!canNext}
              onClick={() => scrollByStep(1)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Full-bleed wide rectangular showcase cards filling the viewport */}
      <div
        ref={trackRef}
        className={`moon-posters moon-deck-track${dragging || scrubbing ? ' dragging' : ''}`}
        onScroll={syncControls}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
      >
        {filtered.map((g, i) => (
          <button
            className="moon-poster"
            data-game={g.id}
            key={g.id}
            style={toneOf(g)}
            disabled={clash}
            onClick={(e) => {
              if (dragRef.current.moved) {
                e.preventDefault();
                return;
              }
              onSelect(g, i, e.currentTarget);
            }}
            aria-label={`${g.name} — ${MOON_CATALOG[g.id].hook}`}
          >
            <div className="moon-poster-art">
              <img
                src={g.id === 'freeze' && swayInFreeze ? swayFreezePoster : moonCardArt(g.id)}
                alt=""
                loading={i > 2 ? 'lazy' : 'eager'}
                draggable={false}
              />
              <span className="moon-poster-index">0{i + 1}</span>
              <span className="moon-poster-world">{MOON_CATALOG[g.id].world}</span>
            </div>
            <div className="moon-poster-copy">
              <div className="moon-poster-copy-main">
                <h3>{g.name}</h3>
                <p>{MOON_CATALOG[g.id].hook}</p>
              </div>
              <div className="moon-poster-cta">
                <span className="moon-poster-move">
                  {MOON_CATALOG[g.id].move}
                  <small>{g.id === 'freeze' ? 'Five stops · Star Coins' : `Stage ${openStage(g)} / ${stages}`}</small>
                </span>
                <span className="moon-play-chip" aria-hidden="true">PLAY ↗</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Row 3: Thick, tactile grab-and-drag scroller rail (shown whenever deck overflows) */}
      {(canPrev || canNext) ? (
        <div className="moon-rail-wrap">
          <span className="moon-deck-count">{rangeLabel}</span>
          <div
            ref={railRef}
            className={`moon-grab-rail${scrubbing ? ' active' : ''}`}
            data-hand-slider="true"
            role="slider"
            tabIndex={0}
            aria-label="Grab and drag to scroll games"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct * 100)}
            onPointerDown={onRailDown}
            onPointerMove={onRailMove}
            onPointerUp={onRailUp}
            onPointerCancel={onRailUp}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') { e.preventDefault(); scrollByStep(1); }
              if (e.key === 'ArrowLeft') { e.preventDefault(); scrollByStep(-1); }
            }}
          >
            <div
              className="moon-grab-thumb"
              style={{ width: `${thumbPct}%`, left: `${thumbLeftPct}%` }}
            >
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <i aria-hidden="true" />
            </div>
          </div>
          <span className="moon-rail-tip" aria-hidden="true">Drag to browse</span>
        </div>
      ) : (
        <div className="moon-rail-wrap moon-rail-summary">
          <span className="moon-deck-count">{rangeLabel}</span>
          <span className="moon-rail-tip">All matching games shown</span>
        </div>
      )}
    </section>
  );
}
