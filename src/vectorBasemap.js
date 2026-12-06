const styleUrl = "https://tiles.openfreemap.org/styles/dark";
const mapLibreUrl = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.js";
const bridgeUrl = "https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js";

const attribution =
  '<a href="https://openfreemap.org/">OpenFreeMap</a> © ' +
  '<a href="https://openmaptiles.org/">OpenMapTiles</a>';

const noRail = ["!", ["in", ["get", "class"], ["literal", ["rail", "transit"]]]];

let renderer;
function loadRenderer() {
  if (!renderer) {
    renderer = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.onload = resolve;
      script.onerror = reject;
      script.src = mapLibreUrl;
      document.head.append(script);
    }).then(() => import(/* @vite-ignore */ bridgeUrl));
  }
  return renderer;
}

export function hideBaseRail(style) {
  return {
    ...style,
    layers: style.layers
      .filter((layer) => !/railway/i.test(layer.id))
      .map((layer) => {
        if (!["transportation", "transportation_name"].includes(layer["source-layer"])) {
          return layer;
        }
        return { ...layer, filter: layer.filter ? ["all", layer.filter, noRail] : noRail };
      }),
  };
}

export async function prepareBasemap() {
  if (!document.createElement("canvas").getContext("webgl2")) {
    throw new Error("WebGL 2 is unavailable");
  }
  const [, style] = await Promise.all([
    loadRenderer(),
    fetch(styleUrl).then((response) => {
      if (!response.ok) throw new Error("Could not load basemap style");
      return response.json();
    }),
  ]);
  return window.L.maplibreGL({
    style: hideBaseRail(style),
    attribution,
    attributionControl: false,
  });
}
