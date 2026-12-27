import osm from "@/data/osm-amsterdam.json";
import curated from "@/data/curated.json";
import { ownCafe, pickEdit } from "./edits";
import type { Cafe, CuratedEntry, OsmCafe } from "./types";

export const OSM_SNAPSHOT = osm as {
  source: string;
  fetchedAt: string;
  count: number;
  cafes: OsmCafe[];
};

export const CURATED = curated as {
  updatedAt: string;
  cafes: CuratedEntry[];
};

const curatedById = new Map(CURATED.cafes.map((c) => [c.id, c]));

/** Voegt de OSM-gegevens samen met de handmatige curatie. */
export function mergeCafes(osmCafes: OsmCafe[]): Cafe[] {
  const present = new Set(osmCafes.map((c) => c.id));
  // Verdwijnt een gekozen kroeg uit het antwoord van OpenStreetMap, dan houden
  // we hem uit de snapshot. Zelf toegevoegde kroegen staan alleen in de curatie.
  const missing = CURATED.cafes
    .filter((c) => !present.has(c.id))
    .map((c) => OSM_SNAPSHOT.cafes.find((o) => o.id === c.id) ?? ownCafe(c.id, c))
    .filter((c) => c !== null);

  return [...osmCafes, ...missing].map((c) => {
    const cur = curatedById.get(c.id);
    if (!cur) return { ...c, brown: false, beerPrice: null, note: "" };
    const own = pickEdit(cur);
    return {
      ...c,
      ...own,
      brown: cur.brown,
      beerPrice: cur.beerPrice ?? null,
      note: cur.note ?? "",
      own,
    };
  });
}

/** Alle kroegen uit de snapshot, inclusief de niet-geselecteerde. */
export function allCafes(): Cafe[] {
  return mergeCafes(OSM_SNAPSHOT.cafes);
}

export function brownCafes(): Cafe[] {
  return allCafes().filter((c) => c.brown);
}
