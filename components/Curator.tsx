"use client";

import { useMemo, useState } from "react";
import type { Cafe } from "@/lib/types";

/**
 * Selectiescherm: hier bepaal je zelf welke kroegen bruin genoeg zijn.
 * Keuzes staan in localStorage; met "Exporteer" krijg je een curated.json
 * die je over data/curated.json heen zet en commit.
 */
export default function Curator({
  cafes,
  selected,
  prices,
  onToggle,
  onClose,
}: {
  cafes: Cafe[];
  selected: Set<string>;
  prices: Record<string, number | null>;
  onToggle: (id: string, on: boolean) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [onlyPicked, setOnlyPicked] = useState(false);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cafes
      .filter((c) => (onlyPicked ? selected.has(c.id) : true))
      .filter(
        (c) =>
          !needle ||
          c.name.toLowerCase().includes(needle) ||
          (c.address ?? "").toLowerCase().includes(needle)
      )
      .sort((a, b) => a.name.localeCompare(b.name, "nl"));
  }, [cafes, q, onlyPicked, selected]);

  function exportJson() {
    const picked = cafes
      .filter((c) => selected.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        brown: true,
        beerPrice: prices[c.id] ?? c.beerPrice ?? null,
        note: c.note ?? "",
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "nl"));

    const blob = new Blob(
      [
        JSON.stringify(
          {
            $schema:
              "Handmatige curatie. brown=true -> staat op de kaart. beerPrice = prijs van een vaasje in euro.",
            updatedAt: new Date().toISOString().slice(0, 10),
            cafes: picked,
          },
          null,
          2
        ) + "\n",
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "curated.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="absolute inset-0 z-[1300] flex flex-col bg-ink">
      <header className="border-b border-edge px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg text-foam">Kroegen selecteren</h2>
          <button
            onClick={onClose}
            className="rounded-full border border-edge px-3 py-1.5 text-xs text-muted"
          >
            Klaar
          </button>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {cafes.length} kroegen uit OpenStreetMap. Vink aan wat écht een bruine
          kroeg is — alleen die komen op de kaart en in het kompas.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Zoek op naam of straat"
            className="min-w-0 flex-1 rounded-lg border border-edge bg-panel px-3 py-2 text-sm text-foam placeholder:text-muted/70 outline-none focus:border-amber-dim"
          />
          <button
            onClick={() => setOnlyPicked((v) => !v)}
            className={`shrink-0 rounded-lg border px-3 py-2 text-xs ${
              onlyPicked
                ? "border-amber bg-amber text-ink"
                : "border-edge text-muted"
            }`}
          >
            {selected.size} gekozen
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        <ul className="divide-y divide-edge/60">
          {list.map((c) => {
            const on = selected.has(c.id);
            return (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 px-5 py-3">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) => onToggle(c.id, e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[#e8a33d]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-foam">
                      {c.name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {c.address ?? "adres onbekend"}
                      {c.openingHours ? " · tijden bekend" : ""}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="border-t border-edge px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          onClick={exportJson}
          className="w-full rounded-lg bg-amber px-4 py-3 text-sm font-semibold text-ink"
        >
          Exporteer curated.json ({selected.size})
        </button>
        <p className="mt-2 text-center text-[11px] text-muted">
          Zet het bestand in <code>data/curated.json</code> en commit het, dan
          ziet iedereen jouw selectie.
        </p>
      </footer>
    </div>
  );
}
