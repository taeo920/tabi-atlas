import { colors } from "./places";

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
export function leafletMap(host, onBounds, onOpen, overview) {
  const L = window.L;
  const map = L.map(host, {
    zoomControl: false,
    attributionControl: false,
    zoomSnap: 0.25,
    minZoom: 2,
    maxZoom: 19,
  });
  L.control.attribution({ prefix: false, position: "bottomleft" }).addTo(map);
  map.createPane("overview").style.zIndex = "190";
  L.imageOverlay(
    import.meta.env.BASE_URL + "tokyo-overview.svg",
    [
      [35.6, 139.64],
      [35.76, 139.86],
    ],
    { pane: "overview", interactive: false }
  ).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    className: "night-tiles",
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  }).addTo(map);
  const group = L.layerGroup().addTo(map);
  const report = () => {
    const b = map.getBounds();
    onBounds({
      north: b.getNorth(),
      south: b.getSouth(),
      west: b.getWest(),
      east: b.getEast(),
    });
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
    zoom: (delta) => map.setZoom(map.getZoom() + delta),
    focus: (p) => map.setView([p.lat, p.lng], Math.max(map.getZoom(), 14)),
    render(places) {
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
          area.bindTooltip(label, {
            permanent: true,
            direction: "center",
            className: "park-name",
            interactive: true,
          });
          area.on("click", () => onOpen(p));
        } else {
          const icon = L.divIcon({
            className: "atlas-pin",
            html: svgPin(pointStyle(p)),
            iconSize: [32, 40],
            iconAnchor: [16, 38],
          });
          L.marker([p.lat, p.lng], { icon, title: p.name, alt: p.name })
            .addTo(group)
            .on("click", () => onOpen(p));
        }
      }
    },
    destroy() {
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
export async function googleMap(host, onBounds, onOpen, key, overview) {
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
  const listener = map.addListener("idle", () => {
    const b = map.getBounds();
    if (b) onBounds(b.toJSON());
  });
  reset();
  let overlays = [];
  function clear() {
    overlays.forEach((o) => {
      g.event.clearInstanceListeners(o);
      o.setMap(null);
    });
    overlays = [];
  }
  return {
    reset,
    zoom: (delta) => map.setZoom(map.getZoom() + delta),
    focus: (p) => {
      map.panTo({ lat: p.lat, lng: p.lng });
      map.setZoom(Math.max(map.getZoom(), 14));
    },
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
        }
        const marker = new g.Marker({
          map,
          position: { lat: p.lat, lng: p.lng },
          title: p.name,
          icon: p.boundary
            ? { path: g.SymbolPath.CIRCLE, scale: 0 }
            : {
                url: "data:image/svg+xml," + encodeURIComponent(svgPin(color)),
                anchor: new g.Point(16, 38),
              },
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
      }
    },
    destroy() {
      listener.remove();
      clear();
      host.replaceChildren();
    },
  };
}
