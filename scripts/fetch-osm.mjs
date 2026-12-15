#!/usr/bin/env node
/**
 * Haalt alle kroegen (amenity=pub/bar/cafe met alcohol) binnen Amsterdam op
 * uit OpenStreetMap via de Overpass API en schrijft ze naar data/osm-amsterdam.json.
 *
 * Draai dit af en toe opnieuw om openingstijden te verversen:  npm run fetch:osm
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, "../data/osm-amsterdam.json");

const QUERY = `
[out:json][timeout:90];
area["name"="Amsterdam"]["admin_level"="8"]->.a;
(
  node["amenity"~"^(pub|bar)$"](area.a);
  way["amenity"~"^(pub|bar)$"](area.a);
);
out tags center;
`;

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass() {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const url of ENDPOINTS) {
      try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "bruine-kroegen-map/1.0",
        },
        body: new URLSearchParams({ data: QUERY }).toString(),
      });
        if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
        const text = await res.text();
        if (!text.trim().startsWith("{")) throw new Error(`${url} -> geen JSON terug`);
        return JSON.parse(text);
      } catch (err) {
        lastErr = err;
        console.warn(`! ${err.message}`);
      }
    }
    if (attempt < 2) {
      console.warn(`  opnieuw proberen over ${(attempt + 1) * 5}s ...`);
      await sleep((attempt + 1) * 5000);
    }
  }
  throw lastErr;
}

const raw = await overpass();

const cafes = raw.elements
  .map((el) => {
    const t = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!t.name || lat == null || lon == null) return null;
    const street = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
    return {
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
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.name.localeCompare(b.name, "nl"));

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    {
      source: "OpenStreetMap contributors (ODbL)",
      fetchedAt: new Date().toISOString(),
      timestampOsmBase: raw.osm3s?.timestamp_osm_base ?? null,
      count: cafes.length,
      cafes,
    },
    null,
    2
  ) + "\n"
);

console.log(`✓ ${cafes.length} kroegen -> data/osm-amsterdam.json`);
console.log(`  ${cafes.filter((c) => c.openingHours).length} met openingstijden uit OSM`);
