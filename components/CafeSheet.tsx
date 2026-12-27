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
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />
      <div className="relative max-h-[78%] w-full overflow-y-auto rounded-t-2xl border-t border-edge bg-panel pb-[max(1.5rem,env(safe-area-inset-bottom))] no-scrollbar">
        <div className="sticky top-0 bg-panel/95 px-5 pb-3 pt-3 backdrop-blur">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-edge" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-3xl leading-tight text-foam">
                {cafe.name}
              </h2>
              {cafe.address && (
                <p className="text-sm text-muted">
                  {cafe.address}
                  {cafe.postcode ? `, ${cafe.postcode}` : ""}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="min-h-11 shrink-0 rounded-md border border-edge px-3 text-sm text-foam"
            >
              Sluit
            </button>
          </div>
        </div>

        <div className="space-y-5 px-5">
          <div className="flex flex-wrap gap-2">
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
            <p className="rounded-lg border border-edge bg-panel-2 px-3.5 py-3 text-sm leading-relaxed text-foam/90">
              {cafe.note}
            </p>
          )}

          <section>
            <h3 className="mb-2 text-sm font-semibold text-foam">
              Bierprijs
            </h3>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 rounded-lg border border-edge bg-panel-2 px-3 py-2">
                <span className="text-amber">€</span>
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
                  className="w-20 bg-transparent text-lg tabular-nums text-foam outline-none"
                />
              </div>
              <p className="flex-1 text-xs leading-relaxed text-muted">
                Prijs van een vaasje. Vul je hem in, dan blijft hij op deze
                telefoon staan.
              </p>
            </div>
          </section>

          {hours.week.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-semibold text-foam">
                Openingstijden
              </h3>
              <dl className="overflow-hidden rounded-lg border border-edge">
                {hours.week.map((d, i) => (
                  <div
                    key={d.day}
                    className={`flex justify-between px-3.5 py-2 text-sm ${
                      i === today ? "bg-panel-2 text-foam" : "text-muted"
                    }`}
                  >
                    <dt className={i === today ? "font-medium" : ""}>{d.day}</dt>
                    <dd className="tabular-nums">{d.hours}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1.5 text-[11px] text-muted">
                Uit OpenStreetMap. Bel even als het erop aankomt.
              </p>
            </section>
          )}

          <div className="flex gap-2 pt-1">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${cafe.lat},${cafe.lon}`}
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-md bg-tap px-4 py-3 text-center font-semibold text-foam"
            >
              Route erheen
            </a>
            {cafe.website && (
              <a
                href={cafe.website}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-edge px-4 py-3 text-center text-sm text-foam"
              >
                Site
              </a>
            )}
            {cafe.phone && (
              <a
                href={`tel:${cafe.phone.replace(/\s/g, "")}`}
                className="rounded-lg border border-edge px-4 py-3 text-center text-sm text-foam"
              >
                Bel
              </a>
            )}
          </div>

          <div className="flex gap-5 border-t border-edge pt-2">
            <button
              onClick={() => onEdit(cafe.id)}
              className="min-h-11 text-sm text-foam underline underline-offset-4"
            >
              Kroeg aanpassen
            </button>
            <button
              onClick={() => onRemove(cafe.id)}
              className="min-h-11 text-sm text-shut underline underline-offset-4"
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
      ? "var(--color-open)"
      : tone === "shut"
        ? "var(--color-shut)"
        : "var(--color-muted)";
  return (
    <span
      className="rounded-full border px-2.5 py-1 text-xs"
      style={{ borderColor: color, color }}
    >
      {label}
    </span>
  );
}
