"use client";

import type { CafeWithDistance } from "@/lib/types";
import { evaluateHours } from "@/lib/hours";
import { compassPoint, formatDistance, walkingMinutes } from "@/lib/geo";

export default function CafeList({
  cafes,
  targetId,
  hasPosition,
  onSelect,
}: {
  cafes: CafeWithDistance[];
  targetId: string | null;
  hasPosition: boolean;
  onSelect: (id: string) => void;
}) {
  if (!cafes.length) {
    return (
      <p className="px-5 py-10 text-center text-sm text-muted">
        Niets gevonden met deze filters.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-edge/60">
      {cafes.map((c) => {
        const hours = evaluateHours(c.openingHours);
        const active = c.id === targetId;
        return (
          <li key={c.id}>
            <button
              onClick={() => onSelect(c.id)}
              className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors ${
                active ? "bg-panel-2" : "active:bg-panel-2/60"
              }`}
            >
              <span
                className="mt-0.5 h-2 w-2 shrink-0 rounded-full"
                style={{
                  background: hours.open
                    ? "var(--color-open)"
                    : hours.known
                      ? "var(--color-shut)"
                      : "var(--color-muted)",
                }}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate font-medium text-foam">
                    {c.name}
                  </span>
                  {c.beerPrice != null && (
                    <span className="shrink-0 text-xs tabular-nums text-amber">
                      € {c.beerPrice.toFixed(2)}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted">
                  {hours.label}
                  {c.address ? ` · ${c.address}` : ""}
                </span>
              </span>
              {hasPosition && (
                <span className="shrink-0 text-right">
                  <span className="block text-sm tabular-nums text-foam">
                    {formatDistance(c.distance)}
                  </span>
                  <span className="block text-[11px] text-muted">
                    {compassPoint(c.bearing)} · {walkingMinutes(c.distance)} min
                  </span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
