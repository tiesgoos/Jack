"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Cafe, CafeWithDistance } from "@/lib/types";
import { bearingDegrees, compassPoint, distanceMeters, formatDistance, walkingMinutes } from "@/lib/geo";
import { evaluateHours } from "@/lib/hours";
import { useCompassHeading, useGeolocation } from "@/lib/useGeo";
import Compass from "@/components/Compass";
import CafeList from "@/components/CafeList";
import CafeSheet from "@/components/CafeSheet";
import Curator from "@/components/Curator";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted">
      Kaart laden…
    </div>
  ),
});

type Tab = "kompas" | "kaart" | "lijst";

const LS_PICKS = "bk.picks.v1";
const LS_PRICES = "bk.prices.v1";

export default function App({
  initialCafes,
  meta,
}: {
  initialCafes: Cafe[];
  meta: { fetchedAt: string; curatedAt: string; total: number };
}) {
  const [cafes, setCafes] = useState<Cafe[]>(initialCafes);
  const [liveSource, setLiveSource] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("kompas");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const [openNow, setOpenNow] = useState(false);
  const [curating, setCurating] = useState(false);
  const [tick, setTick] = useState(0);

  // Eigen keuzes bovenop wat in de repo staat
  const [picks, setPicks] = useState<Record<string, boolean>>({});
  const [prices, setPrices] = useState<Record<string, number | null>>({});

  const geo = useGeolocation();
  const compass = useCompassHeading();

  useEffect(() => {
    try {
      const p = localStorage.getItem(LS_PICKS);
      if (p) setPicks(JSON.parse(p));
      const pr = localStorage.getItem(LS_PRICES);
      if (pr) setPrices(JSON.parse(pr));
    } catch {
      /* eerste bezoek */
    }
  }, []);

  // Klok: elke minuut open/dicht opnieuw bepalen
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  // Verse openingstijden uit OpenStreetMap
  useEffect(() => {
    let cancelled = false;
    fetch("/api/cafes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.cafes?.length) {
          setCafes(d.cafes as Cafe[]);
          setLiveSource(d.source as string);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of cafes) if (c.brown) s.add(c.id);
    for (const [id, on] of Object.entries(picks)) {
      if (on) s.add(id);
      else s.delete(id);
    }
    return s;
  }, [cafes, picks]);

  const brown = useMemo(
    () =>
      cafes
        .filter((c) => selectedIds.has(c.id))
        .map((c) => ({ ...c, beerPrice: prices[c.id] ?? c.beerPrice })),
    [cafes, selectedIds, prices]
  );

  const withDistance = useMemo<CafeWithDistance[]>(() => {
    const me = geo.position;
    const list = brown.map((c) => ({
      ...c,
      distance: me ? distanceMeters(me.lat, me.lon, c.lat, c.lon) : Infinity,
      bearing: me ? bearingDegrees(me.lat, me.lon, c.lat, c.lon) : 0,
    }));
    return me
      ? list.sort((a, b) => a.distance - b.distance)
      : list.sort((a, b) => a.name.localeCompare(b.name, "nl"));
  }, [brown, geo.position]);

  const visible = useMemo(() => {
    void tick;
    if (!openNow) return withDistance;
    return withDistance.filter((c) => evaluateHours(c.openingHours).open);
  }, [withDistance, openNow, tick]);

  // Doel: wat je koos, anders de dichtstbijzijnde die aan het filter voldoet
  const target = useMemo(() => {
    if (targetId) {
      const found = visible.find((c) => c.id === targetId);
      if (found) return found;
    }
    return visible[0] ?? null;
  }, [visible, targetId]);

  const sheetCafe = useMemo(
    () => withDistance.find((c) => c.id === sheetId) ?? null,
    [withDistance, sheetId]
  );

  const cycleTarget = useCallback(
    (dir: 1 | -1) => {
      if (!visible.length) return;
      const i = target ? visible.findIndex((c) => c.id === target.id) : -1;
      const next = (i + dir + visible.length) % visible.length;
      setTargetId(visible[next].id);
    },
    [visible, target]
  );

  const setPrice = useCallback((id: string, price: number | null) => {
    setPrices((prev) => {
      const next = { ...prev, [id]: price };
      localStorage.setItem(LS_PRICES, JSON.stringify(next));
      return next;
    });
  }, []);

  const togglePick = useCallback((id: string, on: boolean) => {
    setPicks((prev) => {
      const next = { ...prev, [id]: on };
      localStorage.setItem(LS_PICKS, JSON.stringify(next));
      return next;
    });
  }, []);

  const startTracking = useCallback(() => {
    geo.start();
    if (compass.status === "needs-permission") compass.request();
  }, [geo, compass]);

  const openOnMap = useCallback((c: CafeWithDistance) => {
    setTargetId(c.id);
    setFocus([c.lat, c.lon]);
    setTab("kaart");
  }, []);

  const hours = target ? evaluateHours(target.openingHours) : null;
  const closeness = target?.distance
    ? Math.max(0, Math.min(1, 1 - target.distance / 800))
    : 0;

  return (
    <main className="relative mx-auto flex h-[100dvh] max-w-screen-sm flex-col overflow-hidden bg-ink">
      <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h1 className="font-display text-[17px] leading-tight text-foam">
            Bruine Kroegen
          </h1>
          <p className="text-[11px] text-muted">
            {visible.length} van {brown.length} in Amsterdam
            {openNow ? " · nu open" : ""}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => setOpenNow((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
              openNow
                ? "border-open bg-open/15 text-open"
                : "border-edge text-muted"
            }`}
          >
            Nu open
          </button>
          <button
            onClick={() => setCurating(true)}
            aria-label="Kroegen selecteren"
            className="rounded-full border border-edge px-3 py-1.5 text-xs text-muted"
          >
            Selectie
          </button>
        </div>
      </header>

      <section className="relative flex-1 overflow-hidden">
        {tab === "kompas" && (
          <div className="flex h-full flex-col items-center justify-between px-5 pb-4 pt-2">
            <Compass
              bearing={target && geo.position ? target.bearing : null}
              heading={compass.heading}
              closeness={closeness}
            />

            <div className="w-full text-center">
              {!geo.position ? (
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed text-muted">
                    {geo.status === "denied"
                      ? "Je hebt locatie geweigerd. Zet het aan in je browserinstellingen."
                      : geo.message ??
                        "Zet je locatie aan, dan wijst de naald naar de dichtstbijzijnde bruine kroeg."}
                  </p>
                  <button
                    onClick={startTracking}
                    className="rounded-full bg-amber px-6 py-3 text-sm font-semibold text-ink"
                  >
                    {geo.status === "asking" ? "Zoeken…" : "Wijs me de weg"}
                  </button>
                </div>
              ) : target ? (
                <>
                  <button
                    onClick={() => setSheetId(target.id)}
                    className="block w-full"
                  >
                    <span className="block text-[44px] font-semibold leading-none tabular-nums text-foam">
                      {formatDistance(target.distance)}
                    </span>
                    <span className="mt-2 block font-display text-xl text-amber">
                      {target.name}
                    </span>
                    <span
                      className="mt-1 block text-sm"
                      style={{
                        color: hours?.open
                          ? "var(--color-open)"
                          : hours?.known
                            ? "var(--color-shut)"
                            : "var(--color-muted)",
                      }}
                    >
                      {hours?.label}
                      {target.beerPrice != null
                        ? ` · € ${target.beerPrice.toFixed(2)}`
                        : ""}
                    </span>
                  </button>

                  <div className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-edge bg-edge text-center">
                    <Readout
                      label="Koers"
                      value={
                        compass.heading == null
                          ? "—"
                          : `${Math.round(compass.heading)}°`
                      }
                    />
                    <Readout
                      label="Peiling"
                      value={`${Math.round(target.bearing)}° ${compassPoint(
                        target.bearing
                      )}`}
                    />
                    <Readout
                      label="Lopen"
                      value={`${walkingMinutes(target.distance)} min`}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      onClick={() => cycleTarget(-1)}
                      className="rounded-full border border-edge px-4 py-2 text-sm text-muted"
                    >
                      ←
                    </button>
                    <button
                      onClick={() => openOnMap(target)}
                      className="flex-1 rounded-full border border-edge px-4 py-2 text-sm text-foam"
                    >
                      Toon op kaart
                    </button>
                    <button
                      onClick={() => cycleTarget(1)}
                      className="rounded-full border border-edge px-4 py-2 text-sm text-muted"
                    >
                      →
                    </button>
                  </div>

                  {compass.status !== "ok" && (
                    <p className="mt-3 text-[11px] leading-relaxed text-muted">
                      {compass.status === "needs-permission" ? (
                        <button onClick={compass.request} className="underline">
                          Zet het kompas aan
                        </button>
                      ) : compass.status === "denied" ? (
                        "Kompas geweigerd — de naald wijst nu op het noorden."
                      ) : (
                        "Geen kompas in dit apparaat — noord staat boven."
                      )}
                    </p>
                  )}
                </>
              ) : (
                <p className="py-6 text-sm text-muted">
                  Niks open op dit uur. Zet &quot;Nu open&quot; uit.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "kaart" && (
          <MapView
            cafes={visible}
            me={geo.position}
            targetId={target?.id ?? null}
            onSelect={(id) => {
              setTargetId(id);
              setSheetId(id);
            }}
            focus={focus}
          />
        )}

        {tab === "lijst" && (
          <div className="h-full overflow-y-auto no-scrollbar">
            <CafeList
              cafes={visible}
              targetId={target?.id ?? null}
              hasPosition={!!geo.position}
              onSelect={(id) => {
                setTargetId(id);
                setSheetId(id);
              }}
            />
            <p className="px-5 py-6 text-center text-[11px] leading-relaxed text-muted">
              Gegevens van OpenStreetMap
              {liveSource === "overpass-live" ? " (live)" : ` (${meta.fetchedAt.slice(0, 10)})`}
              . Selectie bijgewerkt {meta.curatedAt}.
            </p>
          </div>
        )}

        <CafeSheet
          cafe={sheetCafe}
          hasPosition={!!geo.position}
          onClose={() => setSheetId(null)}
          onPriceChange={setPrice}
        />

        {curating && (
          <Curator
            cafes={cafes}
            selected={selectedIds}
            prices={prices}
            onToggle={togglePick}
            onClose={() => setCurating(false)}
          />
        )}
      </section>

      <nav className="grid grid-cols-3 gap-1 border-t border-edge px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {(["kompas", "kaart", "lijst"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg py-2.5 text-sm capitalize transition-colors ${
              tab === t ? "bg-panel-2 text-amber" : "text-muted"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>
    </main>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-panel px-2 py-2.5">
      <div className="text-[10px] uppercase tracking-widest text-muted">
        {label}
      </div>
      <div className="mt-0.5 text-sm tabular-nums text-foam">{value}</div>
    </div>
  );
}
