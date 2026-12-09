// Одоогийн байршил (GPS) — UB хүрээ, алдааны төлөв, нарийвчлалын бичвэр
import { test } from "node:test";
import assert from "node:assert/strict";
import { UB_BOUNDS, accuracyLabel, isInUlaanbaatar, statusFromErrorCode, GEO_MESSAGE } from "../lib/geolocate.ts";
import { CENTER_POINT, rawBoundaries } from "./helpers.ts";

test("UB bounds contain every khoroo boundary vertex", () => {
  for (const f of rawBoundaries.features) {
    const polys = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    for (const poly of polys) for (const ring of poly) for (const [lng, lat] of ring)
      assert.ok(isInUlaanbaatar(lat, lng), `${f.properties.id} vertex ${lat},${lng} outside UB_BOUNDS`);
  }
  assert.ok(isInUlaanbaatar(CENTER_POINT.lat, CENTER_POINT.lng));
});

test("points outside UB are rejected", () => {
  assert.equal(isInUlaanbaatar(49.4867, 105.9228), false); // Дархан
  assert.equal(isInUlaanbaatar(37.5665, 126.978), false); // Сөүл
  assert.equal(isInUlaanbaatar(UB_BOUNDS.maxLat + 0.01, 106.9), false);
});

test("error codes map to plain-language states", () => {
  assert.equal(statusFromErrorCode(1), "denied");
  assert.equal(statusFromErrorCode(2), "unavailable");
  assert.equal(statusFromErrorCode(3), "timeout");
  for (const m of Object.values(GEO_MESSAGE)) assert.ok(!/GPS|API|geolocation/i.test(m), m);
});

test("accuracy label", () => {
  assert.equal(accuracyLabel(34.6), "±35 м");
  assert.equal(accuracyLabel(1200), "±1.2 км");
  assert.equal(accuracyLabel(2000), "±2 км");
});
