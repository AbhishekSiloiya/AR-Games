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
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [rangeLabel, setRangeLabel] = useState('');
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [dragging, setDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ down: false, startX: 0, startLeft: 0, moved: false });

  const filtered = category === 'all' ? games : games.filter((g) => MOON_CATALOG[g.id]?.category === category);

  const syncControls = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = el.scrollLeft;
    setPct(maxScroll > 0 ? Math.round((left / maxScroll) * 100) : 0);
    setCanPrev(left > 3);
    setCanNext(left < maxScroll - 3);

    const firstCard = el.querySelector<HTMLElement>('.moon-poster');
    const step = firstCard ? firstCard.offsetWidth + 18 : 340;
    const perView = Math.max(1, Math.round((el.clientWidth + 18) / step));
    const count = filtered.length;
    const first = count ? Math.min(Math.max(1, count - perView + 1), Math.round(left / step) + 1) : 0;
    const last = Math.min(count, first + perView - 1);
    setRangeLabel(count <= perView ? `1–${count} of ${count}` : `${first}–${last} of ${count}`);

    const pages = Math.max(1, Math.ceil(count / perView));
    setPageCount(pages);
    setActivePage(maxScroll > 0 ? Math.round((left / maxScroll) * (pages - 1)) : 0);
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

  const scrollByPage = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    playUiCue('tap');
    const firstCard = el.querySelector<HTMLElement>('.moon-poster');
    const step = firstCard ? firstCard.offsetWidth + 18 : 340;
    const perView = Math.max(1, Math.round((el.clientWidth + 18) / step));
    const delta = step * Math.max(1, perView - 1) * dir;
    el.scrollBy({ left: delta, behavior: 'smooth' });
    window.setTimeout(syncControls, 450);
  };

  const onScrub = (nextPct: number) => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = (nextPct / 100) * maxScroll;
  };

  const goToPage = (pageIdx: number) => {
    const el = trackRef.current;
    if (!el) return;
    playUiCue('tap');
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const target = pageCount > 1 ? (pageIdx / (pageCount - 1)) * maxScroll : 0;
    el.scrollTo({ left: target, behavior: 'smooth' });
    window.setTimeout(syncControls, 450);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // native momentum swipe handles touch cleanly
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
    if (d.moved) {
      el.scrollLeft = d.startLeft - dx;
    }
  };

  const endDrag = () => {
    if (!dragRef.current.down) return;
    dragRef.current.down = false;
    setDragging(false);
    // Clear moved on next tick so click handler knows whether this gesture was a drag.
    window.setTimeout(() => { dragRef.current.moved = false; }, 0);
  };

  return (
    <section className="moon-deck" aria-label="Game library">
      <div className="moon-selection-label moon-deck-head">
        <div className="moon-deck-title">
          <h2>THE MOON SEVEN</h2>
          <span className="moon-crew-status"><b>{crewName}</b> · {crewTag}</span>
        </div>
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
                {cat.label} <small>{count}</small>
              </button>
            );
          })}
        </div>
      </div>

      <div className="moon-deck-stage">
        <button
          type="button"
          className="moon-deck-arrow prev"
          aria-label="Previous games"
          disabled={!canPrev}
          onClick={() => scrollByPage(-1)}
        >
          ‹
        </button>

        <div
          ref={trackRef}
          className={`moon-posters moon-deck-track${dragging ? ' dragging' : ''}`}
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
                <span className="moon-poster-arrow" aria-hidden="true">↗</span>
                <span className="moon-poster-world">{MOON_CATALOG[g.id].world}</span>
              </div>
              <div className="moon-poster-copy">
                <div>
                  <h3>{g.name}</h3>
                  <p>{MOON_CATALOG[g.id].hook}</p>
                </div>
                <span className="moon-poster-move">
                  {MOON_CATALOG[g.id].move}
                  <small>{g.id === 'freeze' ? 'Five stops · Star Coins' : `Stage ${openStage(g)} / ${stages}`}</small>
                </span>
              </div>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="moon-deck-arrow next"
          aria-label="Next games"
          disabled={!canNext}
          onClick={() => scrollByPage(1)}
        >
          ›
        </button>
      </div>

      <div className="moon-deck-scrubber">
        <span className="moon-deck-count">{rangeLabel}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={pct}
          disabled={!canPrev && !canNext}
          aria-label="Drag to scroll games horizontally"
          onChange={(e) => onScrub(Number(e.target.value))}
        />
        <div className="moon-deck-dots" aria-label="Deck pages">
          {Array.from({ length: pageCount }, (_, i) => (
            <button
              key={i}
              type="button"
              className={i === activePage ? 'on' : ''}
              aria-label={`Show page ${i + 1}`}
              onClick={() => goToPage(i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
