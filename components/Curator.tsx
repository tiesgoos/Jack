"use client";

import { useMemo, useState } from "react";
import { pickEdit } from "@/lib/edits";
import type { Cafe, CafeEdit } from "@/lib/types";

const GITHUB_EDIT =
  "https://github.com/tiesgoos/Jack/edit/main/data/curated.json";

/**
 * Hier bepaal je zelf welke kroegen bruin genoeg zijn, pas je ze aan en voeg
 * je nieuwe toe. Alles staat in localStorage, dus alleen op deze telefoon. Met
 * "Bewaar voor iedereen" zet je de lijst in data/curated.json op GitHub; wie
 * daar geen rechten heeft, kan de site dus niet veranderen.
 */
export default function Curator({
  cafes,
  selected,
  prices,
  edits,
  changed,
  onToggle,
  onEdit,
  onAdd,
  onReset,
  onClose,
}: {
  cafes: Cafe[];
  selected: Set<string>;
  prices: Record<string, number | null>;
  edits: Record<string, CafeEdit>;
  /** Heb je op deze telefoon iets veranderd? */
  changed: boolean;
  onToggle: (id: string, on: boolean) => void;
  onEdit: (id: string) => void;
  onAdd: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [onlyPicked, setOnlyPicked] = useState(true);
  const [copied, setCopied] = useState(false);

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

  function toJson() {
    const picked = cafes
      .filter((c) => selected.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        brown: true,
        beerPrice: c.id in prices ? prices[c.id] : c.beerPrice,
        note: c.note ?? "",
        ...pickEdit({ ...c.own, ...edits[c.id] }),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "nl"));

    return (
      JSON.stringify(
        {
          $schema:
            "Handmatige curatie. brown=true: staat op de kaart. beerPrice: prijs van een vaasje in euro. Optioneel per kroeg: address, openingHours (OSM-notatie), lat en lon; die gaan boven OpenStreetMap. Een id dat met eigen/ begint is een zelf toegevoegde kroeg.",
          updatedAt: new Date().toISOString().slice(0, 10),
          cafes: picked,
        },
        null,
        2
      ) + "\n"
    );
  }

  function download() {
    const blob = new Blob([toJson()], { type: "application/json" });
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
          <h2 className="font-display text-2xl text-foam">Jouw kroegen</h2>
          <button
            onClick={onClose}
            className="min-h-11 rounded-md bg-parchment px-4 text-sm font-semibold text-sepia"
          >
            Klaar
          </button>
        </div>
        <p className="mt-1 text-sm leading-snug text-muted">
          Vink aan wat écht een bruine kroeg is, of tik op een naam om hem aan te
          passen.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Zoek op naam of straat"
            className="min-w-0 flex-1 rounded-lg border border-edge bg-panel px-3 py-2 text-base text-foam placeholder:text-muted/70 outline-none focus:border-amber-dim"
          />
          <button
            onClick={() => setOnlyPicked((v) => !v)}
            className="min-h-11 shrink-0 rounded-md border border-edge px-3 text-sm text-foam"
          >
            {onlyPicked ? "Toon alles" : `Toon mijn ${selected.size}`}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {!list.length && (
          <p className="px-5 py-8 text-center text-muted">
            {onlyPicked
              ? "Niet gevonden in jouw kroegen. Kies Toon alles om verder te zoeken."
              : "Niet gevonden. Voeg de kroeg hieronder zelf toe."}
          </p>
        )}
        <ul className="divide-y divide-edge/60">
          {list.map((c) => {
            const on = selected.has(c.id);
            return (
              <li key={c.id}>
                <div className="flex items-center">
                  <label className="grid h-14 w-14 shrink-0 cursor-pointer place-items-center">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(e) => onToggle(c.id, e.target.checked)}
                      aria-label={`${c.name} in de lijst`}
                      className="h-5 w-5 accent-amber"
                    />
                  </label>
                  <button
                    onClick={() => onEdit(c.id)}
                    className="min-w-0 flex-1 py-3 pr-5 text-left"
                  >
                    <span className="block truncate text-foam">{c.name}</span>
                    <span className="block truncate text-sm text-muted">
                      {c.address ?? "Adres onbekend"}
                      {c.openingHours ? "" : ", tijden onbekend"}
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="border-t border-edge px-5 pb-3 pt-3">
        <button
          onClick={onAdd}
          className="min-h-12 w-full rounded-md bg-parchment px-4 font-semibold text-sepia"
        >
          Kroeg toevoegen
        </button>
        {changed && (
          <details className="mt-1 text-sm text-foam">
            <summary className="flex min-h-11 cursor-pointer items-center underline underline-offset-4">
              Bewaar voor iedereen
            </summary>
            <p className="leading-snug text-muted">
              Je wijzigingen staan nu alleen op deze telefoon. Met deze knop
              kopieer je de lijst en open je hem op GitHub. Vervang daar alle
              tekst door te plakken en kies Commit changes.
            </p>
            <a
              href={GITHUB_EDIT}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(toJson())
                  .then(() => setCopied(true))
                  .catch(() => {});
              }}
              className="mt-2 grid min-h-12 place-items-center rounded-md bg-tap px-4 font-semibold text-foam"
            >
              {copied ? "Gekopieerd, open GitHub opnieuw" : "Kopieer en open GitHub"}
            </a>
            <div className="mt-1 flex justify-between gap-4">
              <button
                onClick={download}
                className="min-h-11 underline underline-offset-4"
              >
                Download als bestand
              </button>
              <button
                onClick={() => {
                  if (confirm("Al je eigen wijzigingen op deze telefoon wissen?")) {
                    onReset();
                  }
                }}
                className="min-h-11 text-shut underline underline-offset-4"
              >
                Wis wijzigingen
              </button>
            </div>
          </details>
        )}
      </footer>
    </div>
  );
}
