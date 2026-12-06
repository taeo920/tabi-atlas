import React, { useEffect, useRef, useState } from "react";
import { Compass, LocateFixed, Minus, Plus } from "lucide-react";
import { googleMap, leafletMap } from "./mapEngines";
import { colors } from "./places";
import { railLayers } from "./rail";
export default function MapPanel({
  places,
  overview,
  onBounds,
  onOpen,
  focus,
  highlightId,
  visible,
  selectedRail,
  onToggleRail,
}) {
  const host = useRef(null),
    engine = useRef(null),
    openPlace = useRef(onOpen);
  const [ready, setReady] = useState(false),
    [fallback, setFallback] = useState(false);
  const [railErrors, setRailErrors] = useState([]);
  const [basemapError, setBasemapError] = useState(false);
  const [zoom, setZoom] = useState(null);
  useEffect(() => {
    openPlace.current = onOpen;
  }, [onOpen]);
  useEffect(() => {
    let disposed = false;
    const handleOpen = (place) => openPlace.current(place);
    const reportBounds = (bounds, mapZoom) => {
      onBounds(bounds);
      setZoom(mapZoom);
    };
    const useFallback = () => {
      if (disposed) return;
      engine.current?.destroy();
      host.current.replaceChildren();
      engine.current = leafletMap(
        host.current,
        reportBounds,
        handleOpen,
        overview,
        setRailErrors,
        () => setBasemapError(true)
      );
      setFallback(Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY));
      setReady(true);
    };
    window.gm_authFailure = useFallback;
    async function start() {
      const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
      if (!key) {
        useFallback();
        return;
      }
      try {
        const google = await googleMap(
          host.current,
          reportBounds,
          handleOpen,
          key,
          overview,
          setRailErrors
        );
        if (disposed) {
          google.destroy();
          return;
        }
        engine.current = google;
        setReady(true);
      } catch {
        useFallback();
      }
    }
    start();
    return () => {
      disposed = true;
      delete window.gm_authFailure;
      engine.current?.destroy();
    };
  }, [onBounds, overview]);
  useEffect(() => {
    if (ready) engine.current.setRail(selectedRail);
  }, [selectedRail, ready, fallback]);
  useEffect(() => {
    if (ready) engine.current.render(places);
  }, [places, ready, fallback]);
  useEffect(() => {
    if (ready) engine.current.highlight(highlightId);
  }, [highlightId, places, ready, fallback]);
  useEffect(() => {
    if (ready && focus) engine.current.focus(focus.place);
  }, [focus, ready, fallback]);
  return (
    <section
      className={"map-panel " + (visible ? "mobile-on" : "")}
      aria-label="Map of places"
    >
      <div className="map-host" ref={host} />
      <div className="map-caption">
        <Compass size={16} /> Trip map
      </div>
      <div className="rail-controls" role="group" aria-label="Rail layers">
        {railLayers.map(({ id, label, color, minZoom }) => {
          const needsZoom = zoom !== null && zoom < minZoom;
          const selected = selectedRail.includes(id);
          return (
            <button
              key={id}
              aria-pressed={selected}
              onClick={() => onToggleRail(id)}
              style={{ "--rail-color": color }}
              title={needsZoom ? "Zoom in to see " + label.toLowerCase() : label}
            >
              {label}
              {selected && needsZoom && <small>Zoom in</small>}
            </button>
          );
        })}
      </div>
      {(basemapError || railErrors.length > 0 || fallback) && (
        <div className="provider-status" role="status">
          {basemapError && <div>Basemap unavailable</div>}
          {railErrors.map((id) => (
            <div key={id}>{railLayers.find((layer) => layer.id === id).label} unavailable</div>
          ))}
          {fallback && !basemapError && <div>Using OpenStreetMap</div>}
        </div>
      )}
      <div className="map-controls">
        <button aria-label="Zoom in" onClick={() => engine.current?.zoom(1)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => engine.current?.zoom(-1)}>
          <Minus />
        </button>
        <button
          aria-label="Reset map to all places"
          title="All places"
          onClick={() => engine.current?.reset()}
        >
          <LocateFixed />
        </button>
      </div>
      <div className="legend">
        {Object.entries(colors).map(([name, color]) => (
          <span key={name}>
            <i style={{ background: color }} />
            {name}
          </span>
        ))}
      </div>
    </section>
  );
}
