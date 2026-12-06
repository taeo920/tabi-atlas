export const railLayers = [
  { id: "shinkansen", label: "Shinkansen", color: "#ff82b2", minZoom: 2, width: 3 },
  { id: "major", label: "Major rail", color: "#78aeff", minZoom: 7, width: 2.5 },
  { id: "minor", label: "Minor rail", color: "#ffc46b", minZoom: 10, width: 1.75 },
];

// Each map engine adds a layer once, when it is both selected and in zoom range.
export function railOverlay(getZoom, add, onError) {
  let selected = [];
  let disposed = false;
  const layers = new Map();
  const pending = new Map();
  const failed = new Set();

  function refresh() {
    if (disposed) return;
    for (const layer of railLayers) {
      const { id, minZoom } = layer;
      const visible = selected.includes(id) && getZoom() >= minZoom;
      if (layers.has(id)) {
        layers.get(id)(visible);
      } else if (visible && !pending.has(id) && !failed.has(id)) {
        const request = fetch(import.meta.env.BASE_URL + `rail/${id}.geojson`)
          .then((response) => {
            if (!response.ok) throw new Error("Rail data unavailable");
            return response.json();
          })
          .then((data) => {
            if (disposed) return;
            layers.set(id, add(layer, data));
            refresh();
          })
          .catch(() => {
            if (disposed) return;
            failed.add(id);
            onError([...failed].filter((id) => selected.includes(id)));
          })
          .finally(() => pending.delete(id));
        pending.set(id, request);
      }
    }
  }

  return {
    select(ids) {
      selected = ids;
      for (const id of failed) {
        if (!selected.includes(id)) failed.delete(id);
      }
      onError([...failed]);
      refresh();
    },
    refresh,
    destroy() {
      disposed = true;
    },
  };
}
