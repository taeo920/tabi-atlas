import { colors, exploreLabelZoom } from "./places";
import { railOverlay } from "./rail";
import { prepareBasemap } from "./vectorBasemap";

const osmCopyright = "https://www.openstreetmap.org/copyright";

function pointStyle(p) {
  return colors[p.boundary ? "Explore" : p.types[0]];
}
function svgPin(color) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path d="M16 38S2 23 2 16a14 14 0 1 1 28 0c0 7-14 22-14 22Z" fill="' +
    color +
    '" stroke="#262435" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="#262435"/></svg>'
  );
}
function highlightControls() {
  const overlays = new Map();
  let active;
  return {
    register: (id, update) => overlays.set(id, update),
    clear() {
      overlays.clear();
      active = undefined;
    },
    show(id) {
      const next = overlays.get(id);
      if (next === active) return;
      active?.(false);
      next?.(true);
      active = next;
    },
  };
}
function exploreLabels(getZoom) {
  const labels = [];
  return {
    add(boundary, setVisible) {
      labels.push({ minZoom: exploreLabelZoom(boundary), setVisible });
    },
    clear() {
      labels.length = 0;
    },
    refresh() {
      const zoom = getZoom();
      for (const { minZoom, setVisible } of labels) setVisible(zoom >= minZoom);
    },
  };
}
export function leafletMap(host, onBounds, onOpen, overview, onRailError, onBasemapError) {
  const L = window.L;
  const map = L.map(host, {
    zoomControl: false,
    attributionControl: false,
    zoomSnap: 0.25,
    minZoom: 2,
    maxZoom: 19,
  });
  L.control.attribution({ prefix: false, position: "bottomleft" })
    .addTo(map)
    .addAttribution(`© <a href="${osmCopyright}">OpenStreetMap contributors</a>`);
  map.createPane("overview").style.zIndex = "190";
  L.imageOverlay(
    import.meta.env.BASE_URL + "tokyo-overview.svg",
    [
      [35.6, 139.64],
      [35.76, 139.86],
    ],
    { pane: "overview", interactive: false }
  ).addTo(map);
  let disposed = false;
  prepareBasemap()
    .then((base) => {
      if (!disposed) base.addTo(map);
    })
    .catch(() => {
      if (!disposed) onBasemapError();
    });
  map.createPane("rail").style.zIndex = "350";
  const renderer = L.canvas({ pane: "rail" });
  const rail = railOverlay(
    () => map.getZoom(),
    ({ color, width }, data) => {
      const lines = L.geoJSON(data, {
        renderer,
        pane: "rail",
        interactive: false,
        style: { color, weight: width, opacity: 0.9 },
      });
      return (visible) => {
        if (visible && !map.hasLayer(lines)) lines.addTo(map);
        if (!visible && map.hasLayer(lines)) lines.remove();
      };
    },
    onRailError
  );
  map.on("zoomend", rail.refresh);
  const group = L.layerGroup().addTo(map);
  const highlights = highlightControls();
  const labels = exploreLabels(() => map.getZoom());
  map.on("zoomend", labels.refresh);
  const report = () => {
    const b = map.getBounds();
    onBounds(
      { north: b.getNorth(), south: b.getSouth(), west: b.getWest(), east: b.getEast() },
      map.getZoom()
    );
  };
  map.on("moveend resize", report);
  const reset = () =>
    map.fitBounds(
      [
        [overview.south, overview.west],
        [overview.north, overview.east],
      ],
      { padding: [30, 48], animate: false }
    );
  reset();
  const observer = new ResizeObserver(() => map.invalidateSize());
  observer.observe(host);
  return {
    reset,
    setRail: rail.select,
    zoom: (delta) => map.setZoom(map.getZoom() + delta),
    focus(p) {
      if (p.boundary) {
        map.fitBounds(p.boundary, { padding: [40, 48], maxZoom: 17 });
      } else {
        map.setView([p.lat, p.lng], Math.max(map.getZoom(), 14));
      }
    },
    highlight: highlights.show,
    render(places) {
      highlights.clear();
      labels.clear();
      group.clearLayers();
      for (const p of places) {
        if (p.boundary) {
          const area = L.polygon(p.boundary, {
            color: pointStyle(p),
            weight: 2,
            fillOpacity: 0.32,
          }).addTo(group);
          const label = document.createElement("span");
          label.textContent = p.name;
          labels.add(p.boundary, (visible) => {
            if (visible && !area.getTooltip()) {
              area.bindTooltip(label, {
                permanent: true,
                direction: "center",
                className: "park-name",
                interactive: true,
              });
            } else if (!visible && area.getTooltip()) {
              area.unbindTooltip();
            }
          });
          area.on("click", () => onOpen(p));
          highlights.register(p.id, (active) => {
            area.setStyle({
              weight: active ? 4 : 2,
              fillOpacity: active ? 0.58 : 0.32,
            });
          });
        } else {
          const icon = L.divIcon({
            className: "atlas-pin",
            html: svgPin(pointStyle(p)),
            iconSize: [32, 40],
            iconAnchor: [16, 38],
          });
          const marker = L.marker([p.lat, p.lng], {
            icon,
            title: p.name,
            alt: p.name,
          })
            .addTo(group)
            .on("click", () => onOpen(p));
          highlights.register(p.id, (active) => {
            marker.setZIndexOffset(active ? 1000 : 0);
            marker
              .getElement()
              ?.classList.toggle("atlas-pin-highlighted", active);
          });
        }
      }
      labels.refresh();
    },
    destroy() {
      disposed = true;
      rail.destroy();
      observer.disconnect();
      map.remove();
    },
  };
}
let loader;
function loadGoogle(key) {
  if (!loader)
    loader = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      window.atlasMapReady = () => resolve(window.google.maps);
      script.onerror = () => reject(new Error("Google Maps could not load."));
      script.src =
        "https://maps.googleapis.com/maps/api/js?key=" +
        encodeURIComponent(key) +
        "&loading=async&callback=atlasMapReady";
      document.head.append(script);
    });
  return loader;
}
const styles = [
  { elementType: "geometry", stylers: [{ color: "#282a3c" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#a8abc3" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#252637" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit.line", stylers: [{ visibility: "off" }] },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ visibility: "on" }, { color: "#30423e" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#434457" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#555069" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#172b44" }],
  },
];
export async function googleMap(host, onBounds, onOpen, key, overview, onRailError) {
  const g = await loadGoogle(key);
  const map = new g.Map(host, {
    center: {
      lat: (overview.south + overview.north) / 2,
      lng: (overview.west + overview.east) / 2,
    },
    zoom: 5,
    disableDefaultUI: true,
    styles,
    clickableIcons: false,
    gestureHandling: "greedy",
  });
  const reset = () => map.fitBounds(overview, 40);
  const credit = document.createElement("a");
  credit.href = osmCopyright;
  credit.className = "google-rail-credit";
  credit.textContent = "Rail data © OpenStreetMap contributors";
  credit.hidden = true;
  map.controls[g.ControlPosition.LEFT_BOTTOM].push(credit);
  const railData = [];
  const rail = railOverlay(
    () => map.getZoom(),
    ({ color, width }, data) => {
      const lines = new g.Data();
      lines.addGeoJson(data);
      lines.setStyle({
        strokeColor: color,
        strokeWeight: width,
        strokeOpacity: 0.9,
        clickable: false,
        zIndex: -1,
      });
      railData.push(lines);
      return (visible) => lines.setMap(visible ? map : null);
    },
    onRailError
  );
  const labels = exploreLabels(() => map.getZoom());
  const zoomListener = map.addListener("zoom_changed", () => {
    rail.refresh();
    labels.refresh();
  });
  const listener = map.addListener("idle", () => {
    const b = map.getBounds();
    if (b) onBounds(b.toJSON(), map.getZoom());
  });
  reset();
  let overlays = [];
  const highlights = highlightControls();
  function clear() {
    highlights.clear();
    labels.clear();
    overlays.forEach((o) => {
      g.event.clearInstanceListeners(o);
      o.setMap(null);
    });
    overlays = [];
  }
  return {
    reset,
    setRail(ids) {
      credit.hidden = ids.length === 0;
      rail.select(ids);
    },
    zoom: (delta) => map.setZoom(map.getZoom() + delta),
    focus(p) {
      if (p.boundary) {
        const bounds = new g.LatLngBounds();
        for (const [lat, lng] of p.boundary) bounds.extend({ lat, lng });
        map.fitBounds(bounds, 48);
      } else {
        map.panTo({ lat: p.lat, lng: p.lng });
        map.setZoom(Math.max(map.getZoom(), 14));
      }
    },
    highlight: highlights.show,
    render(places) {
      clear();
      for (const p of places) {
        const color = pointStyle(p);
        if (p.boundary) {
          const polygon = new g.Polygon({
            map,
            paths: p.boundary.map(([lat, lng]) => ({ lat, lng })),
            strokeColor: color,
            strokeWeight: 2,
            fillColor: color,
            fillOpacity: 0.32,
          });
          polygon.addListener("click", () => onOpen(p));
          overlays.push(polygon);
          highlights.register(p.id, (active) => {
            polygon.setOptions({
              strokeWeight: active ? 4 : 2,
              fillOpacity: active ? 0.58 : 0.32,
            });
          });
        }
        const pinUrl =
          "data:image/svg+xml," + encodeURIComponent(svgPin(color));
        const pinIcon = (active) => ({
          url: pinUrl,
          scaledSize: new g.Size(active ? 44 : 32, active ? 55 : 40),
          anchor: active ? new g.Point(22, 52) : new g.Point(16, 38),
        });
        const marker = new g.Marker({
          map,
          visible: !p.boundary,
          position: { lat: p.lat, lng: p.lng },
          title: p.name,
          icon: p.boundary
            ? { path: g.SymbolPath.CIRCLE, scale: 0 }
            : pinIcon(false),
          label: p.boundary
            ? {
                text: p.name,
                color: "#b5e8bf",
                fontSize: "12px",
                fontWeight: "bold",
                className: "area-label",
              }
            : undefined,
        });
        marker.addListener("click", () => onOpen(p));
        overlays.push(marker);
        if (p.boundary) {
          labels.add(p.boundary, (visible) => marker.setVisible(visible));
        } else {
          highlights.register(p.id, (active) => {
            marker.setIcon(pinIcon(active));
            marker.setZIndex(active ? 1000000 : undefined);
          });
        }
      }
      labels.refresh();
    },
    destroy() {
      listener.remove();
      zoomListener.remove();
      rail.destroy();
      railData.forEach((lines) => lines.setMap(null));
      clear();
      host.replaceChildren();
    },
  };
}
