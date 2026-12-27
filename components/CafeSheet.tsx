"use client";

import { useEffect } from "react";
import type { CafeWithDistance } from "@/lib/types";
import { evaluateHours } from "@/lib/hours";
import { formatDistance, walkingMinutes } from "@/lib/geo";

const DAY_NOW = () => (new Date().getDay() + 6) % 7;

export default function CafeSheet({
  cafe,
  hasPosition,
  onClose,
  onPriceChange,
  onEdit,
  onRemove,
}: {
  cafe: CafeWithDistance | null;
  hasPosition: boolean;
  onClose: () => void;
  onPriceChange: (id: string, price: number | null) => void;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!cafe) return null;
  const hours = evaluateHours(cafe.openingHours);
  const today = DAY_NOW();

  return (
    <div className="absolute inset-0 z-[1200] flex items-end" role="dialog">
      <button
        aria-label="Sluiten"
        onClick={onClose}
        className="absolute inset-0 bg-ink/40"
      />
      <div className="relative max-h-[78%] w-full overflow-y-auto rounded-t-3xl bg-paper pb-[max(1.5rem,env(safe-area-inset-bottom))] no-scrollbar">
        <div className="sticky top-0 bg-paper/95 px-6 pb-3 pt-3 backdrop-blur">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-bold tracking-tight text-4xl leading-none text-ink">
                {cafe.name}
              </h2>
              {cafe.address && (
                <p className="text-base text-muted">
                  {cafe.address}
                  {cafe.postcode ? `, ${cafe.postcode}` : ""}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="min-h-11 shrink-0 rounded-full border-2 border-ink px-4 text-base text-ink"
            >
              Sluit
            </button>
          </div>
        </div>

        <div className="space-y-5 px-6">
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <Badge
              tone={hours.open ? "open" : hours.known ? "shut" : "neutral"}
              label={hours.label}
            />
            {hasPosition && (
              <Badge
                tone="neutral"
                label={`${formatDistance(cafe.distance)}, ${walkingMinutes(
                  cafe.distance
                )} min lopen`}
              />
            )}
            {cafe.terrace && <Badge tone="neutral" label="Terras" />}
            {cafe.microbrewery && <Badge tone="neutral" label="Eigen brouwsel" />}
          </div>

          {cafe.note && (
            <p className="rounded-xl bg-soft px-3.5 py-3 text-base leading-relaxed text-ink">
              {cafe.note}
            </p>
          )}

          <section>
            <h3 className="mb-2 text-base font-bold text-ink">
              Bierprijs
            </h3>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 rounded-xl bg-soft px-3 py-2">
                <span className="text-ink">€</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.10"
                  min="0"
                  placeholder="4.00"
                  value={cafe.beerPrice ?? ""}
                  onChange={(e) =>
                    onPriceChange(
                      cafe.id,
                      e.target.value === "" ? null : Number(e.target.value)
                    )
                  }
                  className="w-20 bg-transparent text-lg tabular-nums text-ink outline-none"
                />
              </div>
              <p className="flex-1 text-base leading-relaxed text-muted">
                Prijs van een vaasje. Vul je hem in, dan blijft hij op deze
                telefoon staan.
              </p>
            </div>
          </section>

          {hours.week.length > 0 && (
            <section>
              <h3 className="mb-2 text-base font-bold text-ink">
                Openingstijden
              </h3>
              <dl>
                {hours.week.map((d, i) => (
                  <div
                    key={d.day}
                    className={`flex justify-between border-b border-line py-2 text-base ${
                      i === today ? "font-bold" : "text-muted"
                    }`}
                  >
                    <dt>{d.day}</dt>
                    <dd className="tabular-nums">{d.hours}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1.5 text-sm text-muted">
                Uit OpenStreetMap. Bel even als het erop aankomt.
              </p>
            </section>
          )}

          <div className="flex gap-2 pt-1">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${cafe.lat},${cafe.lon}`}
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-full bg-ink px-4 py-3 text-center font-bold text-paper"
            >
              Route erheen
            </a>
            {cafe.website && (
              <a
                href={cafe.website}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border-2 border-ink px-4 py-3 text-center text-base text-ink"
              >
                Site
              </a>
            )}
            {cafe.phone && (
              <a
                href={`tel:${cafe.phone.replace(/\s/g, "")}`}
                className="rounded-full border-2 border-ink px-4 py-3 text-center text-base text-ink"
              >
                Bel
              </a>
            )}
          </div>

          <div className="flex gap-5 border-t border-line pt-2">
            <button
              onClick={() => onEdit(cafe.id)}
              className="min-h-11 text-base text-ink underline underline-offset-4"
            >
              Kroeg aanpassen
            </button>
            <button
              onClick={() => onRemove(cafe.id)}
              className="min-h-11 text-base text-shut underline underline-offset-4"
            >
              Haal uit de lijst
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Badge({
  label,
  tone,
}: {
  label: string;
  tone: "open" | "shut" | "neutral";
}) {
  const color =
    tone === "open"
      ? "text-open font-bold"
      : tone === "shut"
        ? "text-shut font-bold"
        : "";
  return <span className={color}>{label}</span>;
}
