import { railLayers } from "./rail";

function readOptions(params, key, options) {
  const names = new Map(
    options.map((option) => [option.toLowerCase(), option])
  );
  const selected = params
    .getAll(key)
    .map((value) => names.get(value.toLowerCase()));
  return [...new Set(selected.filter(Boolean))];
}

export function readView(search, types, tags, places) {
  const params = new URLSearchParams(search);
  const placeId = params.get("place");
  return {
    selectedTypes: readOptions(params, "type", types),
    tags: readOptions(params, "tag", tags),
    selectedRail: readOptions(params, "rail", railLayers.map(({ id }) => id)),
    query: params.get("q") ?? "",
    placeId: places.some((place) => place.id === placeId) ? placeId : null,
  };
}

export function writeView(url, { selectedTypes, tags, query, placeId, selectedRail = [] }) {
  for (const key of ["type", "tag", "q", "place", "rail"]) {
    url.searchParams.delete(key);
  }
  for (const type of selectedTypes) url.searchParams.append("type", type);
  for (const tag of tags) url.searchParams.append("tag", tag);
  for (const id of selectedRail) url.searchParams.append("rail", id);
  if (query.trim()) url.searchParams.set("q", query);
  if (placeId) url.searchParams.set("place", placeId);
  return url;
}
