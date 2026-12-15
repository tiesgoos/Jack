"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import type { CafeWithDistance } from "@/lib/types";
import { evaluateHours } from "@/lib/hours";
import { formatDistance, walkingMinutes } from "@/lib/geo";

const AMSTERDAM: [number, number] = [52.3702, 4.8952];

function pinIcon(open: boolean | null, isTarget: boolean) {
  const cls = ["pin", open ? "pin--open" : "", isTarget ? "pin--target" : ""]
    .filter(Boolean)
    .join(" ");
  return L.divIcon({
    className: "",
    html: `<div class="${cls}">🍺</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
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

const BASEMAPS = {
  carto: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 20,
    subdomains: "abcd",
  },
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers',
    maxZoom: 19,
    subdomains: "abc",
  },
} as const;

/**
 * Geen van beide tegelservers vraagt om een sleutel. Doet de ene het toch
 * niet (storing, adblocker, streng netwerk), dan stappen we over op de
 * standaardtegels van OpenStreetMap in plaats van een lege kaart te tonen.
 */
function BaseTiles() {
  const [source, setSource] = useState<keyof typeof BASEMAPS>("carto");
  const errors = useRef(0);
  const cfg = BASEMAPS[source];

  return (
    <TileLayer
      key={source}
      url={cfg.url}
      attribution={cfg.attribution}
      maxZoom={cfg.maxZoom}
      subdomains={cfg.subdomains}
      eventHandlers={{
        tileerror: () => {
          errors.current += 1;
          if (source === "carto" && errors.current >= 4) setSource("osm");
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

      <Recenter center={focus} zoom={17} />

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
              <strong className="block text-[15px] text-[#f2e4cd]">
                {c.name}
              </strong>
              {c.address && (
                <span className="block text-[12px] text-[#9b8a7c]">
                  {c.address}
                </span>
              )}
              <span
                className="mt-1.5 block text-[12px]"
                style={{
                  color: hours.open
                    ? "#6fbf73"
                    : hours.known
                      ? "#b4564f"
                      : "#9b8a7c",
                }}
              >
                {hours.label}
              </span>
              {c.beerPrice != null && (
                <span className="block text-[12px] text-[#e8a33d]">
                  Bier € {c.beerPrice.toFixed(2)}
                </span>
              )}
              {me && (
                <span className="block text-[12px] text-[#9b8a7c]">
                  {formatDistance(c.distance)} · {walkingMinutes(c.distance)} min
                  lopen
                </span>
              )}
              <a
                className="mt-2 inline-block text-[12px] font-medium text-[#e8a33d] underline"
                href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`}
                target="_blank"
                rel="noreferrer"
              >
                Route →
              </a>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
