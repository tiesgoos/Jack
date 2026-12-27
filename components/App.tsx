"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Cafe, CafeEdit, CafeWithDistance } from "@/lib/types";
import { applyEdits, OWN_PREFIX } from "@/lib/edits";
import { bearingDegrees, distanceMeters, formatDistance, walkingMinutes } from "@/lib/geo";
import { evaluateHours } from "@/lib/hours";
import { useCompassHeading, useGeolocation } from "@/lib/useGeo";
import Compass, { direction } from "@/components/Compass";
import CafeList from "@/components/CafeList";
import CafeEditor from "@/components/CafeEditor";
import CafeSheet from "@/components/CafeSheet";
import Curator from "@/components/Curator";
import InstallHint from "@/components/InstallHint";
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
  const arrived = !!target && target.distance <= ARRIVED_METERS;

  return (
    <main className="relative mx-auto flex h-[100dvh] max-w-screen-sm flex-col overflow-hidden bg-ink">
      <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h1 className="whitespace-nowrap font-display text-base leading-none text-foam min-[360px]:text-[1.35rem]">
            Bruine Kroegen
          </h1>
          <p className="mt-1 text-xs text-muted">
            {openNow
              ? `${visible.length} van ${brown.length}, dichte verborgen`
              : `${brown.length} in Amsterdam`}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={toggleOpenNow}
            aria-pressed={openNow}
            className={`min-h-11 rounded-md border px-3 text-sm font-medium transition-colors ${
              openNow
                ? "border-parchment bg-parchment text-sepia"
                : "border-edge text-foam"
            }`}
          >
            Nu open
          </button>
          <button
            onClick={() => setCurating(true)}
            className="min-h-11 rounded-md border border-edge px-3 text-sm text-foam"
          >
            Wijzig
          </button>
        </div>
      </header>

      <section className="relative flex-1 overflow-hidden">
        {tab === "kompas" && (
          <div className="planks flex h-full flex-col items-center overflow-y-auto px-5 pb-4 pt-3 no-scrollbar">
            <div className="compass-box grid min-h-44 w-full flex-1 place-items-center">
              <Compass
                bearing={target && geo.position ? target.bearing : null}
                heading={compass.heading}
              />
            </div>

            <div className="w-full shrink-0 pt-4 text-center">
              {!geo.position ? (
                <>
                  <p className="mx-auto max-w-xs leading-snug text-foam">
                    {geo.status === "denied"
                      ? "Je locatie staat uit voor deze site. Zet hem aan in je browserinstellingen en probeer het opnieuw."
                      : geo.message ??
                        "Zet je locatie aan, dan wijst de naald naar de dichtstbijzijnde bruine kroeg."}
                  </p>
                  <button
                    onClick={startTracking}
                    className="mt-5 min-h-13 w-full max-w-xs rounded-md bg-tap px-6 text-lg font-semibold text-foam"
                  >
                    {geo.status === "asking" ? "Zoeken…" : "Wijs me de weg"}
                  </button>
                </>
              ) : target ? (
                <>
                  <button
                    onClick={() => setSheetId(target.id)}
                    className="block w-full"
                  >
                    <span className="block font-antique text-2xl leading-tight text-amber">
                      {arrived
                        ? "Je bent er"
                        : `${formatDistance(target.distance)}, ${direction(
                            target.bearing,
                            compass.heading
                          )}`}
                    </span>
                    <span className="mt-1 block text-balance font-display text-[2.1rem] leading-[1.1] text-foam">
                      {target.name}
                    </span>
                    <span
                      className="mt-1.5 block"
                      style={{
                        color: hours?.open
                          ? "var(--color-open)"
                          : hours?.known
                            ? "var(--color-shut)"
                            : "var(--color-muted)",
                      }}
                    >
                      {hours?.label}
                    </span>
                    <span className="block text-muted">
                      {walkingMinutes(target.distance)} min lopen
                      {target.beerPrice != null
                        ? `, vaasje € ${target.beerPrice.toFixed(2)}`
                        : ""}
                    </span>
                  </button>

                  {compass.status === "needs-permission" && (
                    <button
                      onClick={compass.request}
                      className="mt-4 min-h-12 w-full rounded-md bg-tap px-4 font-semibold text-foam"
                    >
                      Zet het kompas aan
                    </button>
                  )}

                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={() => cycleTarget(-1)}
                      aria-label="Vorige kroeg"
                      className="min-h-12 w-14 rounded-md border border-edge bg-panel text-xl text-foam"
                    >
                      ←
                    </button>
                    <button
                      onClick={() => openOnMap(target)}
                      className="min-h-12 flex-1 rounded-md bg-parchment px-4 font-semibold text-sepia"
                    >
                      Toon op kaart
                    </button>
                    <button
                      onClick={() => cycleTarget(1)}
                      aria-label="Volgende kroeg"
                      className="min-h-12 w-14 rounded-md border border-edge bg-panel text-xl text-foam"
                    >
                      →
                    </button>
                  </div>

                  {target.id !== visible[0].id && (
                    <button
                      onClick={() => setTargetId(null)}
                      className="mt-1 min-h-11 text-amber underline underline-offset-4"
                    >
                      Terug naar de dichtstbijzijnde
                    </button>
                  )}

                  {(compass.status === "denied" ||
                    compass.status === "unsupported" ||
                    (compass.status === "idle" && compass.heading == null)) && (
                    <p className="mt-2 text-sm text-muted">
                      {compass.status === "denied"
                        ? "Kompas geweigerd, dus noord staat boven."
                        : "Geen kompas gevonden, dus noord staat boven."}
                    </p>
                  )}
                </>
              ) : (
                <p className="py-6 text-foam">
                  Geen kroeg open op dit uur. Zet &quot;Nu open&quot; uit om ze
                  allemaal te zien.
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

      <nav className="grid grid-cols-3 gap-1 border-t border-edge bg-panel px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {(["kompas", "kaart", "lijst"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            aria-current={tab === t ? "page" : undefined}
            className={`min-h-11 rounded-md capitalize transition-colors ${
              tab === t ? "bg-parchment font-semibold text-sepia" : "text-foam"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>
    </main>
  );
}
