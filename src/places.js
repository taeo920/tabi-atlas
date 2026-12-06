export const colors = {
  Do: "#ae99ef",
  Eat: "#f3a27e",
  Stay: "#83b6ed",
  Explore: "#88c6a2",
};
export const types = Object.keys(colors);
export function overviewBounds(places) {
  if (!places.length) {
    return { south: 24, north: 46, west: 122, east: 146 };
  }
  const points = places.flatMap(({ lat, lng, boundary }) => [
    [lat, lng],
    ...(boundary ?? []),
  ]);
  const latitudes = points.map(([lat]) => lat);
  const longitudes = points.map(([, lng]) => lng);
  const south = Math.min(...latitudes);
  const west = Math.min(...longitudes);
  return {
    south,
    north: Math.max(south + 0.01, ...latitudes),
    west,
    east: Math.max(west + 0.01, ...longitudes),
  };
}
export function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
// Both map providers use a 256-pixel Web Mercator world at zoom zero.
export function exploreLabelZoom(boundary) {
  const latitudes = boundary.map(([lat]) => lat);
  const longitudes = boundary.map(([, lng]) => lng);
  const mercatorY = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
  const width = (256 * (Math.max(...longitudes) - Math.min(...longitudes))) / 360;
  const height =
    (256 * (mercatorY(Math.max(...latitudes)) - mercatorY(Math.min(...latitudes)))) /
    (2 * Math.PI);
  // Require a footprint wide enough to read as an area and tall enough for one line.
  return Math.log2(Math.max(72 / width, 24 / height));
}
export function matches(p, selectedTypes, tags, query) {
  const overlaps = (terms, values) =>
    !terms.length || terms.some((term) => values.includes(term));
  return (
    overlaps(selectedTypes, p.types) &&
    overlaps(tags, p.tags) &&
    normalize(
      [p.name, p.japanese, p.neighborhood, ...p.tags, ...p.types].join(" ")
    ).includes(normalize(query))
  );
}
// Clip the footprint against each edge of the viewport. This also handles a viewport inside a park.
export function inView(p, b) {
  if (!b) return true;
  if (!p.boundary?.length)
    return (
      p.lat >= b.south &&
      p.lat <= b.north &&
      (b.west > b.east
        ? p.lng >= b.west || p.lng <= b.east
        : p.lng >= b.west && p.lng <= b.east)
    );
  if (b.west > b.east)
    return inView(p, { ...b, east: 180 }) || inView(p, { ...b, west: -180 });
  let ring = p.boundary;
  for (const [axis, limit, sign] of [
    [0, b.south, 1],
    [0, b.north, -1],
    [1, b.west, 1],
    [1, b.east, -1],
  ]) {
    const next = [];
    ring.forEach((end, i) => {
      const start = ring[(i + ring.length - 1) % ring.length];
      const inside = (point) => sign * (point[axis] - limit) >= 0;
      if (inside(start) !== inside(end)) {
        const t = (limit - start[axis]) / (end[axis] - start[axis]);
        next.push(start.map((v, j) => v + t * (end[j] - v)));
      }
      if (inside(end)) next.push(end);
    });
    ring = next;
  }
  return ring.length > 0;
}
