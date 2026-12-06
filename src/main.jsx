import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownUp,
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  Tag,
  Trees,
  Utensils,
  X,
  ZoomIn,
} from "lucide-react";
import MapPanel from "./MapPanel";
import { jpyPerUsd } from "./config";
import places from "./data/places.json";
import { colors, inView, matches, overviewBounds, types } from "./places";
import { readView, writeView } from "./viewUrl";
import "./style.css";

const icons = { Do: Camera, Eat: Utensils, Stay: BedDouble, Explore: Trees };
const allTags = [...new Set(places.flatMap((p) => p.tags))].sort();
const overview = overviewBounds(places);
const yen = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "JPY",
});
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
function toggle(current, value) {
  return current.includes(value)
    ? current.filter((v) => v !== value)
    : [...current, value];
}

function Photo({ place, index = 0, coverOnly = false }) {
  const [failed, setFailed] = useState(false);
  const image = place.images?.[index];
  if (coverOnly && (!image || failed)) return null;
  return (
    <div className={"photo photo-" + place.types[0].toLowerCase()}>
      {!coverOnly && (
        <span aria-hidden="true" className="photo-print">
          {place.japanese || place.name}
        </span>
      )}
      {image && !failed && (
        <img
          src={image.url}
          alt={image.alt || place.name}
          onError={() => setFailed(true)}
          loading="lazy"
        />
      )}
    </div>
  );
}
function TypeLabel({ type }) {
  const Icon = icons[type];
  return (
    <span className="type-label" style={{ color: colors[type] }}>
      <Icon size={12} />
      {type}
    </span>
  );
}
function PlaceCard({ place, onOpen, onHover, onFocus }) {
  return (
    <button
      className="place-card"
      onClick={() => onOpen(place)}
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onFocus(place.id)}
      onBlur={() => onFocus(null)}
    >
      <Photo place={place} coverOnly />
      <div className="card-copy">
        <div className="type-line">
          {place.types.map((t) => (
            <TypeLabel key={t} type={t} />
          ))}
        </div>
        <h3>{place.name}</h3>
        <div className="area">
          <MapPin size={12} />
          {place.neighborhood}
        </div>
        {place.tags.length > 0 && (
          <div className="chips">
            {place.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        )}
        <ChevronRight className="card-arrow" size={15} />
      </div>
    </button>
  );
}
function Detail({ place: p, onClose, onZoom }) {
  const ref = useRef(null),
    [index, setIndex] = useState(0);
  const images = p.images || [],
    image = images[index];
  const notes = p.notes?.trim();
  const website = p.website?.trim();
  const prices =
    p.prices ?? (p.price ? [{ ...p.price, title: p.price.label }] : []);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="place-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <article className="detail">
        <div className="detail-photo">
          <Photo place={p} key={index} index={index} />
          <div className="detail-actions">
            <button
              onClick={onZoom}
              aria-label="Zoom to place"
              title="Zoom to place"
            >
              <ZoomIn size={20} />
            </button>
            <button
              className="close"
              autoFocus
              onClick={onClose}
              aria-label="Close place"
            >
              <X size={20} />
            </button>
          </div>
          {images.length > 1 && (
            <div className="carousel">
              <button
                aria-label="Previous image"
                onClick={() =>
                  setIndex((index + images.length - 1) % images.length)
                }
              >
                <ChevronLeft />
              </button>
              <span>
                {index + 1} / {images.length}
              </span>
              <button
                aria-label="Next image"
                onClick={() => setIndex((index + 1) % images.length)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
        <div className="detail-copy">
          <div className="type-line">
            {p.types.map((t) => (
              <TypeLabel key={t} type={t} />
            ))}
          </div>
          <h2 id="place-title">{p.name}</h2>
          <div className="area">
            <MapPin size={14} />
            {p.neighborhood} · {p.japanese}
          </div>
          <div className="chips">
            {p.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <p>{p.description}</p>
          {website && (
            <a href={website} target="_blank" rel="noreferrer">
              Visit website <ArrowUpRight size={15} />
            </a>
          )}
          {p.hours && (
            <>
              <h3>Hours</h3>
              <p>{p.hours.summary}</p>
              <a href={p.hours.source} target="_blank" rel="noreferrer">
                Check current hours <ArrowUpRight size={15} />
              </a>
            </>
          )}
          {notes && (
            <>
              <h3>Trip notes</h3>
              <p>{notes}</p>
            </>
          )}
          {prices.length > 0 && (
            <>
              <h3>Pricing</h3>
              <ul className="price-list">
                {prices.map(({ title, description, jpy }, index) => (
                  <li key={index}>
                    <p>
                      {title?.trim() && (
                        <>
                          <strong>{title.trim()}</strong> ·{" "}
                        </>
                      )}
                      {yen.format(jpy)} JPY / ≈{dollars.format(jpy / jpyPerUsd)}{" "}
                      USD
                    </p>
                    {description?.trim() && <p>{description.trim()}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {p.transit && (
            <>
              <h3>Public transportation</h3>
              <p>{p.transit}</p>
              <a
                href={
                  "https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=" +
                  encodeURIComponent(p.lat + "," + p.lng)
                }
                target="_blank"
                rel="noreferrer"
              >
                Get transit directions <ArrowUpRight size={15} />
              </a>
            </>
          )}
          {image?.source && (
            <footer>
              <a href={image.source} target="_blank" rel="noreferrer">
                {image.credit || "Photo source"}
              </a>
            </footer>
          )}
        </div>
      </article>
    </dialog>
  );
}
function App() {
  const [view, setView] = useState(() =>
    readView(window.location.search, types, allTags, places)
  );
  const { selectedTypes, tags, query, placeId, selectedRail } = view;
  const selected = places.find((place) => place.id === placeId);
  const [bounds, setBounds] = useState(null),
    [focus, setFocus] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedCardId, setFocusedCardId] = useState(null);
  const [panel, setPanel] = useState(""),
    [sort, setSort] = useState(false),
    [mobileMap, setMobileMap] = useState(true);
  const toolbar = useRef(null),
    search = useRef(null);
  const filtered = React.useMemo(
    () => places.filter((p) => matches(p, selectedTypes, tags, query)),
    [selectedTypes, tags, query]
  );
  let visible = filtered.filter((p) => inView(p, bounds));
  if (sort) visible.sort((a, b) => a.name.localeCompare(b.name));
  const highlightId = [hoveredId, focusedCardId].find((id) =>
    visible.some((p) => p.id === id)
  );
  const active = Boolean(query || tags.length || selectedTypes.length);
  function updateView(changes, push = false) {
    const next = { ...view, ...changes };
    const url = writeView(new URL(window.location.href), next);
    if (url.href !== window.location.href) {
      if (push) {
        window.history.pushState({ tabiAtlasPlaceOpen: true }, "", url);
      } else {
        window.history.replaceState(window.history.state, "", url);
      }
    }
    setView(next);
  }
  function openPlace(place) {
    updateView({ placeId: place.id }, true);
  }
  function closePlace() {
    if (window.history.state?.tabiAtlasPlaceOpen) {
      window.history.back();
    } else {
      updateView({ placeId: null });
    }
  }
  function clear() {
    updateView({ selectedTypes: [], tags: [], query: "" });
    setPanel("");
  }
  useEffect(() => {
    function outside(e) {
      if (!toolbar.current.contains(e.target)) setPanel("");
    }
    function shortcut(e) {
      if (e.key === "Escape") setPanel("");
    }
    function restoreView() {
      setView(readView(window.location.search, types, allTags, places));
      setPanel("");
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", shortcut);
    window.addEventListener("popstate", restoreView);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", shortcut);
      window.removeEventListener("popstate", restoreView);
    };
  }, []);
  function showOnMap(p) {
    setFocus({ place: p });
    setMobileMap(true);
  }
  function pick(p) {
    updateView({ query: p.name });
    setPanel("");
    showOnMap(p);
    search.current.blur();
  }
  return (
    <main>
      <header>
        <div className="brand">
          <div className="crest" aria-hidden="true">
            旅
          </div>
          <h1>
            Tabi <em>Atlas</em>
          </h1>
          <span className="brand-rule" />
          <span className="subtitle">Japan trip planner</span>
        </div>
        <div className="year">
          <CalendarDays size={14} /> Japan 2027
        </div>
      </header>
      <section aria-label="Filter places" className="toolbar" ref={toolbar}>
        <div className="search-wrap">
          <Search size={17} />
          <input
            ref={search}
            aria-label="Search places, areas, or tags"
            placeholder="Search places, areas, or tags…"
            value={query}
            onChange={(e) => {
              updateView({ query: e.target.value });
              setPanel("search");
            }}
            onFocus={() => setPanel("search")}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                toolbar.current.querySelector(".suggestions button")?.focus();
              }
              if (e.key === "Enter" && filtered.length === 1) pick(filtered[0]);
            }}
          />
          {query && (
            <button
              aria-label="Clear search"
              onClick={() => {
                updateView({ query: "" });
                search.current.focus();
              }}
            >
              <X size={14} />
            </button>
          )}
          {panel === "search" && query.trim() && (
            <div
              className="popover suggestions"
              onBlur={(e) => {
                if (!e.currentTarget.parentElement.contains(e.relatedTarget))
                  setPanel("");
              }}
            >
              {filtered.slice(0, 7).map((p) => (
                <button key={p.id} onClick={() => pick(p)}>
                  <MapPin size={14} />
                  {p.name}
                  <small>{p.neighborhood}</small>
                </button>
              ))}
              {!filtered.length && <p>No matching places</p>}
            </div>
          )}
        </div>
        <div className="filter-row">
          <span className="filter-label">Type</span>
          <div className="types">
            {types.map((type) => {
              const Icon = icons[type];
              return (
                <button
                  key={type}
                  style={{ "--accent": colors[type] }}
                  aria-pressed={selectedTypes.includes(type)}
                  onClick={() =>
                    updateView({ selectedTypes: toggle(selectedTypes, type) })
                  }
                >
                  <Icon size={15} />
                  {type}
                </button>
              );
            })}
          </div>
          <div className="tag-wrap">
            <button
              className="tag-button"
              aria-expanded={panel === "tags"}
              onClick={() => setPanel(panel === "tags" ? "" : "tags")}
            >
              <Tag size={15} />
              Tags{tags.length > 0 && " (" + tags.length + ")"}
              <ChevronDown size={13} />
            </button>
            {panel === "tags" && (
              <div className="popover tag-options">
                {allTags.map((t) => (
                  <label key={t}>
                    <input
                      type="checkbox"
                      checked={tags.includes(t)}
                      onChange={() => updateView({ tags: toggle(tags, t) })}
                    />
                    {t}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        {active && (
          <button className="reset" onClick={clear}>
            Clear filters
          </button>
        )}
      </section>
      <div className="workspace">
        <aside className={mobileMap ? "" : "mobile-on"}>
          <div className="list-head">
            <div>
              <div className="eyebrow">
                <i /> In map view
              </div>
              <h2>
                Places <span>{visible.length}</span>
              </h2>
            </div>
            <button
              className="sort"
              aria-label="Sort places alphabetically"
              aria-pressed={sort}
              title={sort ? "Restore collection order" : "Sort A–Z"}
              onClick={() => setSort(!sort)}
            >
              <ArrowDownUp size={16} />
              {sort ? "A–Z" : "Sort"}
            </button>
          </div>
          <div className="cards">
            {visible.map((p) => (
              <PlaceCard
                place={p}
                onOpen={openPlace}
                onHover={setHoveredId}
                onFocus={setFocusedCardId}
                key={p.id}
              />
            ))}
            {!visible.length && (
              <div className="empty">
                <Compass />
                <h3>No places in view</h3>
                <p>Move the map or adjust your filters.</p>
                {active && <button onClick={clear}>Clear filters</button>}
              </div>
            )}
          </div>
        </aside>
        <MapPanel
          places={filtered}
          overview={overview}
          onBounds={setBounds}
          onOpen={openPlace}
          focus={focus}
          highlightId={highlightId}
          visible={mobileMap}
          selectedRail={selectedRail}
          onToggleRail={(id) =>
            updateView({ selectedRail: toggle(selectedRail, id) })
          }
        />
      </div>
      <button
        className="mobile-switch"
        onClick={() => setMobileMap(!mobileMap)}
      >
        {mobileMap ? <List size={16} /> : <MapIcon size={16} />}{" "}
        {mobileMap ? "Places (" + visible.length + ")" : "Show map"}
      </button>
      {selected && (
        <Detail
          place={selected}
          key={selected.id}
          onClose={closePlace}
          onZoom={() => {
            showOnMap(selected);
            closePlace();
          }}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
