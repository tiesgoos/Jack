"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Cafe, CafeEdit, CafeWithDistance } from "@/lib/types";
import { applyEdits, OWN_PREFIX } from "@/lib/edits";
import { angleDelta, bearingDegrees, distanceMeters, formatDistance, walkingMinutes } from "@/lib/geo";
import { evaluateHours } from "@/lib/hours";
import { useCompassHeading, useGeolocation } from "@/lib/useGeo";
import Compass, { direction } from "@/components/Compass";
import CafeList from "@/components/CafeList";
import CafeEditor from "@/components/CafeEditor";
import CafeSheet from "@/components/CafeSheet";
import Curator from "@/components/Curator";
import InstallHint from "@/components/InstallHint";
import { useSpring } from "@/lib/useSpring";
import { useServiceWorker } from "@/lib/usePwa";

const MapView = dynamic(
  () => import("@/components/MapView").catch(() => ({ default: MapOffline })),
  {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted">
      Kaart laden…
    </div>
  ),
});

function MapOffline() {
  return (
    <p className="grid h-full place-items-center px-10 text-center text-muted">
      De kaart heeft internet nodig. Het kompas en de lijst werken wel.
    </p>
  );
}

/** Vanaf hier sta je voor de deur; nauwkeuriger is gps in de stad niet. */
const ARRIVED_METERS = 25;

type Tab = "kompas" | "kaart" | "lijst";

const LS_PICKS = "bk.picks.v1";
const LS_PRICES = "bk.prices.v1";
const LS_EDITS = "bk.edits.v1";
const LS_OPEN_NOW = "bk.opennow.v1";

export default function App({
  initialCafes,
  meta,
}: {
  initialCafes: Cafe[];
  meta: { fetchedAt: string; curatedAt: string; total: number };
}) {
  const [baseCafes, setBaseCafes] = useState<Cafe[]>(initialCafes);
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
  const [edits, setEdits] = useState<Record<string, CafeEdit>>({});
  /** Id van de kroeg die je aanpast, "nieuw" voor een nieuwe. */
  const [editing, setEditing] = useState<string | null>(null);
  const cafes = useMemo(() => applyEdits(baseCafes, edits), [baseCafes, edits]);

  const geo = useGeolocation();
  const compass = useCompassHeading();
  useServiceWorker();

  // Al eerder toestemming voor je locatie gegeven? Dan meteen beginnen.
  const { start } = geo;
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (p.state === "granted") start();
      })
      .catch(() => {});
  }, [start]);

  useEffect(() => {
    try {
      const p = localStorage.getItem(LS_PICKS);
      if (p) setPicks(JSON.parse(p));
      const pr = localStorage.getItem(LS_PRICES);
      if (pr) setPrices(JSON.parse(pr));
      const ed = localStorage.getItem(LS_EDITS);
      if (ed) setEdits(JSON.parse(ed));
    } catch {
      /* eerste bezoek */
    }
    // Standaard aan. Pas hier en niet in useState, want de server weet niet
    // hoe laat het is als jij de pagina opent.
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(LS_OPEN_NOW);
    } catch {
      /* geen opslag beschikbaar */
    }
    setOpenNow(stored !== "0");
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
          setBaseCafes(d.cafes as Cafe[]);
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
        .map((c) => ({ ...c, beerPrice: c.id in prices ? prices[c.id] : c.beerPrice })),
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
    // Alleen wat zeker dicht is valt af. Onbekende tijden blijven staan, anders
    // verdwijnen kroegen als Chris en In 't Aepjen.
    return withDistance.filter(
      (c) => evaluateHours(c.openingHours).open !== false
    );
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

  const toggleOpenNow = useCallback(() => {
    const next = !openNow;
    setOpenNow(next);
    try {
      localStorage.setItem(LS_OPEN_NOW, next ? "1" : "0");
    } catch {
      /* geen opslag beschikbaar */
    }
  }, [openNow]);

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

  const saveEdit = useCallback(
    (edit: CafeEdit) => {
      const isNew = editing === "nieuw";
      const id = isNew ? `${OWN_PREFIX}${Date.now()}` : editing;
      setEditing(null);
      if (!id || !Object.keys(edit).length) return;
      setEdits((prev) => {
        const next = { ...prev, [id]: { ...prev[id], ...edit } };
        localStorage.setItem(LS_EDITS, JSON.stringify(next));
        return next;
      });
      if (isNew) togglePick(id, true);
    },
    [editing, togglePick]
  );

  const resetChanges = useCallback(() => {
    for (const key of [LS_PICKS, LS_PRICES, LS_EDITS]) localStorage.removeItem(key);
    setPicks({});
    setPrices({});
    setEdits({});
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
  const arrived = !!geo.position && !!target && target.distance <= ARRIVED_METERS;

  // Loop je goed? Pas weer uit bij een grotere afwijking, anders knippert het
  // scherm als je hand een beetje beweegt.
  const [onCourse, setOnCourse] = useState(false);
  const deviation =
    geo.position && target && compass.heading != null
      ? Math.abs(angleDelta(compass.heading, target.bearing))
      : null;
  const nextOnCourse = deviation != null && deviation < (onCourse ? 24 : 15);
  if (nextOnCourse !== onCourse) setOnCourse(nextOnCourse);
  const aligned = tab === "kompas" && (onCourse || arrived);

  // De balk van de telefoon kleurt mee
  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", aligned ? "#ffc52e" : "#ffffff");
  }, [aligned]);

  const shownDistance = useSpring(
    geo.position && target ? target.distance : 0,
    17,
    0.5
  );

  return (
    <main
      className={`stage relative mx-auto flex h-[100dvh] max-w-screen-sm flex-col overflow-hidden bg-paper ${
        aligned ? "stage--aligned" : ""
      }`}
    >
      <header className="flex min-h-11 items-center justify-between gap-3 px-6 pt-[max(1rem,env(safe-area-inset-top))]">
        <h1 className="font-bold">Bruine Kroegen</h1>
        <div className="flex gap-5">
          <button
            onClick={toggleOpenNow}
            aria-pressed={openNow}
            className="flex min-h-11 items-center gap-2"
          >
            <span
              aria-hidden
              className={`h-3.5 w-3.5 rounded-full border-2 border-ink transition-colors ${
                openNow ? "bg-ink" : ""
              }`}
            />
            Nu open
          </button>
          {tab === "lijst" && (
            <button
              onClick={() => setCurating(true)}
              className="min-h-11 underline underline-offset-4"
            >
              Wijzig
            </button>
          )}
        </div>
      </header>

      <section className="relative flex-1 overflow-hidden">
        {tab === "kompas" && (
          <div className="flex h-full flex-col overflow-y-auto px-6 pb-3 pt-2 no-scrollbar">
            {geo.position && target ? (
              <div className="shrink-0">
                <p className="text-[clamp(3.75rem,14dvh,6.5rem)] font-bold leading-[0.95] tracking-[-0.03em] tabular-nums">
                  {arrived ? "Hier" : formatDistance(shownDistance)}
                </p>
                <p className="mt-1 text-[1.375rem] leading-tight">
                  {arrived
                    ? "Je bent er"
                    : direction(target.bearing, compass.heading)}
                </p>
              </div>
            ) : (
              <p className="max-w-[9em] shrink-0 text-[clamp(2.5rem,8dvh,3.75rem)] font-bold leading-[0.98] tracking-[-0.025em]">
                {geo.position
                  ? "Alles is nu dicht"
                  : "Naar de dichtstbijzijnde bruine kroeg"}
              </p>
            )}

            <div className="compass-box my-3 grid min-h-24 w-full flex-1 place-items-center">
              <Compass
                bearing={target && geo.position ? target.bearing : null}
                heading={compass.heading}
                arrived={arrived}
              />
            </div>

            <div className="shrink-0">
              {!geo.position ? (
                <>
                  {(geo.status === "denied" || geo.message) && (
                    <p className="mb-3 leading-snug">
                      {geo.status === "denied"
                        ? "Je locatie staat uit voor deze site. Zet hem aan in je browserinstellingen en probeer het opnieuw."
                        : geo.message}
                    </p>
                  )}
                  <button
                    onClick={startTracking}
                    className="min-h-14 w-full rounded-full bg-ink px-6 text-xl font-bold text-paper"
                  >
                    {geo.status === "asking" ? "Zoeken…" : "Wijs me de weg"}
                  </button>
                </>
              ) : target ? (
                <>
                  <div className="flex items-end justify-between gap-3">
                    <button
                      onClick={() => setSheetId(target.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block text-balance text-[1.875rem] font-bold leading-[1.02] tracking-tight">
                        {target.name}
                      </span>
                      <span className="mt-1 block leading-snug">
                        {hours?.label}
                        <br />
                        {walkingMinutes(target.distance)} min lopen
                        {target.beerPrice != null
                          ? `, vaasje € ${target.beerPrice.toFixed(2)}`
                          : ""}
                      </span>
                    </button>
                    <div className="-mr-3 flex shrink-0">
                      <button
                        onClick={() => cycleTarget(-1)}
                        aria-label="Vorige kroeg"
                        className="grid h-12 w-12 place-items-center"
                      >
                        <Chevron d="M16 5 8 13l8 8" />
                      </button>
                      <button
                        onClick={() => cycleTarget(1)}
                        aria-label="Volgende kroeg"
                        className="grid h-12 w-12 place-items-center"
                      >
                        <Chevron d="M10 5l8 8-8 8" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2">
                    {compass.status === "needs-permission" && (
                      <button
                        onClick={compass.request}
                        className="min-h-13 flex-1 whitespace-nowrap rounded-full bg-ink px-3 font-bold text-paper"
                      >
                        Zet het kompas aan
                      </button>
                    )}
                    <button
                      onClick={() => openOnMap(target)}
                      className={`min-h-13 flex-1 rounded-full px-4 font-bold ${
                        compass.status === "needs-permission"
                          ? "border-2 border-ink"
                          : "bg-ink text-paper"
                      }`}
                    >
                      Toon op kaart
                    </button>
                  </div>

                  {target.id !== visible[0].id && (
                    <button
                      onClick={() => setTargetId(null)}
                      className="min-h-11 underline underline-offset-4"
                    >
                      Terug naar de dichtstbijzijnde
                    </button>
                  )}

                  {(compass.status === "denied" ||
                    compass.status === "unsupported" ||
                    (compass.status === "idle" && compass.heading == null)) && (
                    <p className="mt-2 text-base leading-snug">
                      {compass.status === "denied"
                        ? "Kompas geweigerd, dus boven is het noorden."
                        : "Geen kompas gevonden, dus boven is het noorden."}
                    </p>
                  )}
                </>
              ) : (
                <p className="leading-snug">
                  Zet Nu open uit om alle kroegen te zien.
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
            <h2 className="px-6 pb-3 pt-4 text-[3.25rem] font-bold leading-[0.95] tracking-[-0.025em]">
              Dichtbij
            </h2>
            <CafeList
              cafes={visible}
              targetId={target?.id ?? null}
              hasPosition={!!geo.position}
              onSelect={(id) => {
                setTargetId(id);
                setSheetId(id);
              }}
            />
            <p className="px-6 py-6 text-base leading-snug text-muted">
              {visible.length} van {brown.length} kroegen
              {openNow ? ", dichte verborgen" : ""}.{" "}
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
          onEdit={setEditing}
          onRemove={(id) => {
            togglePick(id, false);
            setSheetId(null);
          }}
        />

        {curating && (
          <Curator
            cafes={cafes}
            selected={selectedIds}
            prices={prices}
            edits={edits}
            changed={
              Object.keys(picks).length +
                Object.keys(prices).length +
                Object.keys(edits).length >
              0
            }
            onToggle={togglePick}
            onEdit={setEditing}
            onAdd={() => setEditing("nieuw")}
            onReset={resetChanges}
            onClose={() => setCurating(false)}
          />
        )}

        {editing && (
          <CafeEditor
            key={editing}
            cafe={cafes.find((c) => c.id === editing) ?? null}
            me={geo.position}
            onSave={saveEdit}
            onClose={() => setEditing(null)}
          />
        )}
      </section>

      {tab === "kompas" && <InstallHint />}

      <nav className="flex gap-7 px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1">
        {(["kompas", "kaart", "lijst"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            aria-current={tab === t ? "page" : undefined}
            className={`min-h-12 capitalize ${
              tab === t
                ? "font-bold underline decoration-2 underline-offset-8"
                : ""
            }`}
          >
            {t}
          </button>
        ))}
      </nav>
    </main>
  );
}

function Chevron({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 26 26"
      className="h-7 w-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}
