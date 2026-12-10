import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createContext } from "../lib/analysis.ts";
import { decodeWorldPop, type WorldPopRaw } from "../lib/worldpop.ts";
import type { AgeRaw } from "../lib/age.ts";
import type { BoundaryCollection, RawKhorooData, RawPoi } from "../lib/types.ts";

export const file = (p: string) => new URL(`../${p}`, import.meta.url);
export const readJson = <T>(p: string): T => JSON.parse(readFileSync(file(p), "utf8"));
export const sha256 = (p: string) => createHash("sha256").update(readFileSync(file(p))).digest("hex");

export const rawKhoroo = readJson<RawKhorooData>("data/khoroo.json");
export const rawBoundaries = readJson<BoundaryCollection>("data/khoroo_boundaries.json");
export const rawPois = readJson<RawPoi[]>("data/poi_points.json");
export const ctx = createContext(rawKhoroo, rawBoundaries, rawPois, {
  worldpop: decodeWorldPop(readJson<WorldPopRaw>("data/worldpop_ub.json")),
  age: readJson<AgeRaw>("data/khoroo_age.json"),
});

/** BZD-11 / KHUD-11-ийн албан бус хил давхцсан цэг — boundary.test.ts шалгана */
export const AMBIGUOUS_POINT = { lat: 47.85, lng: 106.942 };
/** Сүхбаатарын талбай орчим */
export const CENTER_POINT = { lat: 47.9185, lng: 106.9176 };
