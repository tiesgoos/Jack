import osm from "@/data/osm-amsterdam.json";
import curated from "@/data/curated.json";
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
  return osmCafes.map((c) => {
    const cur = curatedById.get(c.id);
    return {
      ...c,
      brown: cur?.brown ?? false,
      beerPrice: cur?.beerPrice ?? null,
      note: cur?.note ?? "",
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
