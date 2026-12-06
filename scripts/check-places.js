import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { types } from "../src/places.js";

const places = JSON.parse(
  readFileSync(new URL("../src/data/places.json", import.meta.url))
);
const ids = new Set();
function validPoint(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Math.abs(lat) <= 85 &&
    Number.isFinite(lng) &&
    Math.abs(lng) <= 180
  );
}
function validatePrice(price, label) {
  assert(
    price && typeof price === "object" && !Array.isArray(price),
    label + " must be an object"
  );
  assert(
    Number.isFinite(price.jpy) && price.jpy >= 0,
    label + " needs a nonnegative numeric JPY amount"
  );
  for (const field of ["title", "description"]) {
    assert(
      price[field] === undefined || typeof price[field] === "string",
      label + " needs a string " + field + " when provided"
    );
  }
}
function validateWebUrl(url, message) {
  assert(typeof url === "string" && /^https?:\/\//i.test(url.trim()), message);
  assert.doesNotThrow(() => new URL(url), message);
}
for (const [i, p] of places.entries()) {
  const label = p.id || "Record " + (i + 1);
  for (const field of ["id", "name", "neighborhood", "description"])
    assert(
      typeof p[field] === "string" && p[field].trim(),
      label + " needs " + field
    );
  assert(!ids.has(p.id), "Duplicate ID: " + p.id);
  ids.add(p.id);
  assert(validPoint(p.lat, p.lng), label + " needs valid coordinates");
  assert(
    Array.isArray(p.types) &&
      p.types.length &&
      p.types.every((t) => types.includes(t)),
    label + " has invalid types"
  );
  assert(
    Array.isArray(p.tags) && p.tags.every((t) => typeof t === "string"),
    label + " needs a tags array"
  );
  if (p.website !== undefined) {
    validateWebUrl(
      p.website,
      label + " needs an absolute HTTP or HTTPS website URL"
    );
  }
  if (p.hours !== undefined) {
    assert(
      typeof p.hours?.summary === "string" && p.hours.summary.trim(),
      label + " needs a nonempty hours summary"
    );
    validateWebUrl(
      p.hours.source,
      label + " needs an absolute HTTP or HTTPS hours source URL"
    );
  }
  if (p.types.includes("Explore") || p.boundary)
    assert(
      p.types.includes("Explore") &&
        p.boundary?.length >= 3 &&
        p.boundary.every(
          (pair) =>
            Array.isArray(pair) && pair.length === 2 && validPoint(...pair)
        ),
      label + " needs an Explore polygon of [latitude, longitude] pairs"
    );
  if (p.images)
    assert(
      Array.isArray(p.images) &&
        p.images.every(
          (image) => typeof image.url === "string" && image.url.length
        ),
      label + " has an invalid image"
    );
  if (p.prices !== undefined) {
    assert(Array.isArray(p.prices), label + " needs a prices array");
    p.prices.forEach((price, index) =>
      validatePrice(price, label + " price " + (index + 1))
    );
  } else if (p.price) {
    validatePrice(p.price, label + " price");
    assert(typeof p.price.label === "string", label + " needs a price label");
  }
}
console.log("Validated " + places.length + " places.");
