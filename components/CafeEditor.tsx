"use client";

import { useState, type FormEvent } from "react";
import { parsePlace, toOsmHours, type DayHours } from "@/lib/edits";
import { evaluateHours } from "@/lib/hours";
import type { Cafe, CafeEdit } from "@/lib/types";

const DAY_NAMES = [
  "Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag",
];
const field =
  "mt-1 block w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base text-ink placeholder:text-muted";

/** Beginwaarden voor de tijden, uit het weekoverzicht dat de app al toont. */
function weekFrom(expr: string | null): DayHours[] {
  const { week } = evaluateHours(expr);
  if (week.length !== 7) return DAY_NAMES.map(() => ({ from: "15:00", to: "01:00" }));
  return week.map(({ hours }) => {
    const t = hours.replace(/middernacht/g, "00:00").match(/\d{2}:\d{2}/g);
    return t && t.length >= 2 ? { from: t[0], to: t[t.length - 1] } : null;
  });
}

/** Formulier om een kroeg aan te passen, of een nieuwe toe te voegen. */
export default function CafeEditor({
  cafe,
  me,
  onSave,
  onClose,
}: {
  /** De kroeg die je aanpast, of null voor een nieuwe. */
  cafe: Cafe | null;
  me: { lat: number; lon: number } | null;
  onSave: (edit: CafeEdit) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(cafe?.name ?? "");
  const [address, setAddress] = useState(cafe?.address ?? "");
  const [note, setNote] = useState(cafe?.note ?? "");
  const [place, setPlace] = useState(cafe ? `${cafe.lat}, ${cafe.lon}` : "");
  const [hoursKnown, setHoursKnown] = useState(!!cafe?.openingHours);
  const [week, setWeek] = useState<DayHours[]>(() =>
    weekFrom(cafe?.openingHours ?? null)
  );
  const [hoursTouched, setHoursTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setDay(i: number, day: DayHours) {
    setHoursTouched(true);
    setWeek((w) => w.map((d, j) => (j === i ? day : d)));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const spot = parsePlace(place);
    if (!name.trim()) return setError("Vul een naam in.");
    if (!spot) {
      return setError(
        "Vul een plek in Amsterdam in, bijvoorbeeld 52.3745, 4.8990."
      );
    }
    // Alleen bewaren wat je echt veranderde. De rest blijft meelopen met
    // OpenStreetMap.
    const edit: CafeEdit = {};
    if (name.trim() !== cafe?.name) edit.name = name.trim();
    if (address.trim() !== (cafe?.address ?? "")) {
      edit.address = address.trim() || null;
    }
    if (note.trim() !== (cafe?.note ?? "")) edit.note = note.trim();
    if (spot.lat !== cafe?.lat || spot.lon !== cafe?.lon) Object.assign(edit, spot);
    if (hoursTouched) edit.openingHours = hoursKnown ? toOsmHours(week) : null;
    onSave(edit);
  }

  return (
    <form
      onSubmit={submit}
      onChange={() => setError(null)}
      className="absolute inset-0 z-[1400] flex flex-col bg-paper"
    >
      <header className="flex items-center justify-between gap-3 px-6 py-3">
        <h2 className="font-bold tracking-tight text-2xl text-ink">
          {cafe ? "Kroeg aanpassen" : "Kroeg toevoegen"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-full border-2 border-ink px-4 text-base text-ink"
        >
          Annuleer
        </button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto px-6 pb-6 pt-2 no-scrollbar">
        <label className="block text-base text-ink">
          Naam
          <input
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="block text-base text-ink">
          Adres
          <input
            className={field}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Prinsengracht 2"
          />
        </label>

        <div>
          <label className="block text-base text-ink">
            Plek op de kaart
            <input
              className={field}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="52.3745, 4.8990"
            />
          </label>
          <p className="mt-1.5 text-base leading-snug text-muted">
            Houd in Google Maps de kroeg ingedrukt en kopieer de twee getallen.
          </p>
          {me && (
            <button
              type="button"
              onClick={() =>
                setPlace(`${me.lat.toFixed(6)}, ${me.lon.toFixed(6)}`)
              }
              className="mt-2 min-h-11 rounded-full border-2 border-ink px-4 text-base text-ink"
            >
              Ik sta er nu voor
            </button>
          )}
        </div>

        <fieldset>
          <label className="flex min-h-11 items-center gap-3 text-ink">
            <input
              type="checkbox"
              checked={hoursKnown}
              onChange={(e) => {
                setHoursKnown(e.target.checked);
                setHoursTouched(true);
              }}
              className="h-5 w-5 accent-ink"
            />
            Openingstijden bekend
          </label>
          {hoursKnown &&
            week.map((d, i) => (
              <div
                key={DAY_NAMES[i]}
                className="flex min-h-12 items-center gap-2 text-base text-ink"
              >
                <label className="flex flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    checked={!!d}
                    onChange={(e) =>
                      setDay(
                        i,
                        e.target.checked ? { from: "15:00", to: "01:00" } : null
                      )
                    }
                    aria-label={`${DAY_NAMES[i]} open`}
                    className="h-5 w-5 accent-ink"
                  />
                  <span aria-hidden>{DAY_NAMES[i].slice(0, 2)}</span>
                </label>
                {d ? (
                  <>
                    <input
                      type="time"
                      required
                      aria-label={`${DAY_NAMES[i]} open vanaf`}
                      value={d.from}
                      onChange={(e) => setDay(i, { ...d, from: e.target.value })}
                      className="rounded-md border border-line bg-paper px-2 py-1.5"
                    />
                    tot
                    <input
                      type="time"
                      required
                      aria-label={`${DAY_NAMES[i]} open tot`}
                      value={d.to}
                      onChange={(e) => setDay(i, { ...d, to: e.target.value })}
                      className="rounded-md border border-line bg-paper px-2 py-1.5"
                    />
                  </>
                ) : (
                  <span className="text-muted">dicht</span>
                )}
              </div>
            ))}
        </fieldset>

        <label className="block text-base text-ink">
          Notitie
          <textarea
            className={field}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Biljart achterin, alleen contant"
          />
        </label>
      </div>

      <footer className="border-t border-line px-6 py-3">
        {error && (
          <p role="alert" className="mb-2 text-base text-shut">
            {error}
          </p>
        )}
        <button className="min-h-12 w-full rounded-full bg-ink px-4 font-bold text-paper">
          {cafe ? "Bewaar" : "Voeg toe"}
        </button>
      </footer>
    </form>
  );
}
