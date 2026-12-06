import React, { useEffect, useRef, useState } from "react";
import { Compass, LocateFixed, Minus, Plus } from "lucide-react";
import { googleMap, leafletMap } from "./mapEngines";
import { colors } from "./places";
export default function MapPanel({
  places,
  overview,
  onBounds,
  onOpen,
  focus,
  highlightId,
  visible,
}) {
  const host = useRef(null),
    engine = useRef(null);
  const [ready, setReady] = useState(false),
    [fallback, setFallback] = useState(false);
  useEffect(() => {
    let disposed = false;
    const useFallback = () => {
      if (disposed) return;
      engine.current?.destroy();
      host.current.replaceChildren();
      engine.current = leafletMap(host.current, onBounds, onOpen, overview);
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
          onBounds,
          onOpen,
          key,
          overview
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
  }, [onBounds, onOpen, overview]);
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
      {fallback && <div className="provider-status">Using OpenStreetMap</div>}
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
