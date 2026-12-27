import type { Cafe, CafeEdit, OsmCafe } from "./types";

/** Id's van zelf toegevoegde kroegen beginnen hiermee. */
export const OWN_PREFIX = "eigen/";

/** Alleen de velden die boven OpenStreetMap gaan. De naam blijft altijd staan. */
export function pickEdit(e: CafeEdit): CafeEdit {
  const out: CafeEdit = {};
  if (e.name) out.name = e.name;
  if (e.lat != null && e.lon != null) {
    out.lat = e.lat;
    out.lon = e.lon;
  }
  if (e.address !== undefined) out.address = e.address;
  if (e.openingHours !== undefined) out.openingHours = e.openingHours;
  if (e.note) out.note = e.note;
  return out;
}

/** Maakt een kroeg die niet in OpenStreetMap staat; zonder plek kan het niet. */
export function ownCafe(id: string, e: CafeEdit): OsmCafe | null {
  if (!id.startsWith(OWN_PREFIX) || !e.name || e.lat == null || e.lon == null) {
    return null;
  }
  return {
    id,
    name: e.name,
    lat: e.lat,
    lon: e.lon,
    amenity: "pub",
    address: e.address ?? null,
    postcode: null,
    openingHours: e.openingHours ?? null,
    website: null,
    phone: null,
    terrace: false,
    microbrewery: false,
    realAle: false,
  };
}

/** Legt de aanpassingen van deze telefoon over de lijst. */
export function applyEdits(
  cafes: Cafe[],
  edits: Record<string, CafeEdit>
): Cafe[] {
  const known = new Set(cafes.map((c) => c.id));
  const added = Object.entries(edits)
    .filter(([id]) => !known.has(id))
    .map(([id, e]) => ownCafe(id, e))
    .filter((c) => c !== null)
    .map((c) => ({ ...c, brown: false, beerPrice: null, note: "" }));
  return [...cafes, ...added].map((c) =>
    edits[c.id] ? { ...c, ...edits[c.id] } : c
  );
}

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export type DayHours = { from: string; to: string } | null;

/** Zet zeven dagen (maandag eerst, null = dicht) om naar OSM-notatie. */
export function toOsmHours(week: DayHours[]): string {
  return week
    .map((d, i) => (d ? `${DAYS[i]} ${d.from}-${d.to}` : `${DAYS[i]} off`))
    .join("; ");
}

/** Leest coördinaten uit "52.37, 4.89" of uit een link van Google Maps. */
export function parsePlace(text: string): { lat: number; lon: number } | null {
  const m =
    text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ??
    text.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  // Alles buiten de regio Amsterdam is vrijwel zeker een vergissing.
  if (lat < 52.2 || lat > 52.5 || lon < 4.6 || lon > 5.2) return null;
  return { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) };
}
