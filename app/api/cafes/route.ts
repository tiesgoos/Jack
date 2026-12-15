import { NextResponse } from "next/server";
import { mergeCafes, OSM_SNAPSHOT } from "@/lib/cafes";
import type { OsmCafe } from "@/lib/types";

/**
 * Haalt de kroegen live uit OpenStreetMap (Overpass API), zodat openingstijden
 * meelopen met wat mappers bijwerken. Bij storing valt hij terug op de
 * snapshot die in de repo staat (data/osm-amsterdam.json).
 *
 * Vercel cachet dit resultaat 24 uur.
 */
export const revalidate = 86400;

/**
 * Bewust een bbox in plaats van een area-lookup: dat is veel lichter voor
 * Overpass, dus minder kans op een 502 als de server het druk heeft.
 * De bbox dekt heel Amsterdam inclusief Noord en Zuidoost.
 */
const QUERY = `
[out:json][timeout:40];
nwr["amenity"~"^(pub|bar)$"](52.278,4.728,52.431,5.079);
out tags center;
`;

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function normalise(elements: OverpassElement[]): OsmCafe[] {
  const out: OsmCafe[] = [];
  for (const el of elements) {
    const t = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!t.name || lat == null || lon == null) continue;
    const street = [t["addr:street"], t["addr:housenumber"]]
      .filter(Boolean)
      .join(" ");
    out.push({
      id: `${el.type}/${el.id}`,
      name: t.name,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      amenity: t.amenity ?? null,
      address: street || null,
      postcode: t["addr:postcode"] ?? null,
      openingHours: t.opening_hours ?? null,
      website: t.website ?? t["contact:website"] ?? null,
      phone: t.phone ?? t["contact:phone"] ?? null,
      terrace: t.outdoor_seating === "yes",
      microbrewery: t.microbrewery === "yes",
      realAle: t.real_ale === "yes",
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "nl"));
}

async function fetchLive(): Promise<OsmCafe[] | null> {
  // Twee rondes langs de spiegels; openbare Overpass-servers zijn wisselvallig.
  for (let round = 0; round < 2; round++) {
    for (const url of ENDPOINTS) {
      try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "bruine-kroegen-map/1.0",
        },
        body: new URLSearchParams({ data: QUERY }).toString(),
        signal: AbortSignal.timeout(25_000),
        next: { revalidate: 86400 },
      });
        if (!res.ok) continue;
        const text = await res.text();
        if (!text.trimStart().startsWith("{")) continue;
        const json = JSON.parse(text) as { elements?: OverpassElement[] };
        const cafes = normalise(json.elements ?? []);
        // Sanity check: bij een half antwoord liever de snapshot.
        if (cafes.length < 100) continue;
        return cafes;
      } catch {
        // volgende endpoint proberen
      }
    }
  }
  return null;
}

export async function GET() {
  const live = await fetchLive();
  const osmCafes = live ?? OSM_SNAPSHOT.cafes;

  return NextResponse.json({
    source: live ? "overpass-live" : "snapshot",
    fetchedAt: live ? new Date().toISOString() : OSM_SNAPSHOT.fetchedAt,
    attribution: "© OpenStreetMap-bijdragers (ODbL)",
    cafes: mergeCafes(osmCafes),
  });
}
