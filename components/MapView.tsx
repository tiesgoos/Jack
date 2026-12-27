"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import type { CafeWithDistance } from "@/lib/types";
import { evaluateHours } from "@/lib/hours";
import { formatDistance, walkingMinutes } from "@/lib/geo";

const AMSTERDAM: [number, number] = [52.3702, 4.8952];

const GLASS =
  '<svg viewBox="0 0 16 18" width="13" height="15" fill="currentColor"><path d="M2 6h12l-1.6 12H3.6z"/><path d="M1 5a3 3 0 0 1 4-3.5 3.6 3.6 0 0 1 6 0A3 3 0 0 1 15 5z" opacity=".55"/></svg>';

function pinIcon(open: boolean | null, isTarget: boolean) {
  const cls = ["pin", open ? "pin--open" : "", isTarget ? "pin--target" : ""]
    .filter(Boolean)
    .join(" ");
  return L.divIcon({
    className: "",
    html: `<div class="${cls}">${GLASS}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

const meIcon = L.divIcon({
  className: "",
  html: `<div class="pin pin--me"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

/**
 * De kaart krijgt zijn maat pas als het tabblad zichtbaar is. Zonder deze
 * invalidateSize blijft hij soms leeg of staat hij half buiten beeld.
 */
function FixSize() {
  const map = useMap();
  useEffect(() => {
    const fix = () => map.invalidateSize();
    fix();
    const t1 = setTimeout(fix, 120);
    const t2 = setTimeout(fix, 600);
    window.addEventListener("resize", fix);
    window.addEventListener("orientationchange", fix);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", fix);
      window.removeEventListener("orientationchange", fix);
    };
  }, [map]);
  return null;
}

/**
 * Allebei zonder API-sleutel.
 *
 * CARTO is er bewust uit: dat serveert sinds kort tegels met "API KEY
 * REQUIRED" eroverheen, en wel met een nette HTTP 200, dus Leaflet merkt
 * er niets van en een foutterugval slaat nooit aan.
 *
 * Esri's Dark Gray is de standaard: al donker, past bij de rest. Hij houdt
 * alleen op bij zoom 16, dus daarboven schaalt Leaflet de tegels van zoom 16
 * op (maxNativeZoom). Valt Esri uit, dan de gewone OSM-tegels, die licht zijn
 * en met een CSS-filter donker worden gemaakt.
 */
const BASEMAPS = {
  esri: {
    url: "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tegels &copy; Esri, HERE, Garmin, &copy; OpenStreetMap-bijdragers",
    maxZoom: 19,
    maxNativeZoom: 16,
    subdomains: "abc",
    className: "tiles-warm",
  },
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers',
    maxZoom: 19,
    maxNativeZoom: 19,
    subdomains: "abc",
    className: "tiles-dark",
  },
} as const;

function BaseTiles() {
  const [source, setSource] = useState<keyof typeof BASEMAPS>("esri");
  const errors = useRef(0);
  const cfg = BASEMAPS[source];

  return (
    <TileLayer
      key={source}
      url={cfg.url}
      attribution={cfg.attribution}
      maxZoom={cfg.maxZoom}
      maxNativeZoom={cfg.maxNativeZoom}
      subdomains={cfg.subdomains}
      className={cfg.className}
      eventHandlers={{
        tileerror: () => {
          errors.current += 1;
          if (source === "esri" && errors.current >= 4) setSource("osm");
        },
        tileload: () => {
          errors.current = 0;
        },
      }}
    />
  );
}

function Recenter({
  center,
  zoom,
}: {
  center: [number, number] | null;
  zoom: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, zoom, { duration: 0.8 });
  }, [center, zoom, map]);
  return null;
}

export default function MapView({
  cafes,
  me,
  targetId,
  onSelect,
  focus,
}: {
  cafes: CafeWithDistance[];
  me: { lat: number; lon: number } | null;
  targetId: string | null;
  onSelect: (id: string) => void;
  focus: [number, number] | null;
}) {
  const center = useMemo<[number, number]>(
    () => (me ? [me.lat, me.lon] : AMSTERDAM),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <MapContainer
      center={center}
      zoom={me ? 15 : 14}
      zoomControl={false}
      className="absolute inset-0 h-full w-full"
      preferCanvas
    >
      <BaseTiles />
      <FixSize />

      <Recenter center={focus} zoom={16} />

      {me && <Marker position={[me.lat, me.lon]} icon={meIcon} />}

      {cafes.map((c) => {
        const hours = evaluateHours(c.openingHours);
        return (
          <Marker
            key={c.id}
            position={[c.lat, c.lon]}
            icon={pinIcon(hours.open, c.id === targetId)}
            eventHandlers={{ click: () => onSelect(c.id) }}
          >
            <Popup>
              <strong className="block text-[15px] text-foam">
                {c.name}
              </strong>
              {c.address && (
                <span className="block text-[12px] text-muted">
                  {c.address}
                </span>
              )}
              <span
                className="mt-1.5 block text-[12px]"
                style={{
                  color: hours.open
                    ? "var(--color-open)"
                    : hours.known
                      ? "var(--color-shut)"
                      : "var(--color-muted)",
                }}
              >
                {hours.label}
              </span>
              {c.beerPrice != null && (
                <span className="block text-[12px] text-amber">
                  Bier € {c.beerPrice.toFixed(2)}
                </span>
              )}
              {me && (
                <span className="block text-[12px] text-muted">
                  {formatDistance(c.distance)}, {walkingMinutes(c.distance)} min
                  lopen
                </span>
              )}
              <a
                className="mt-2 inline-block text-[12px] font-medium text-amber underline"
                href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`}
                target="_blank"
                rel="noreferrer"
              >
                Route erheen
              </a>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
