"use client";

import type { CafeWithDistance } from "@/lib/types";
import { evaluateHours } from "@/lib/hours";
import { formatDistance } from "@/lib/geo";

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
    <ul className="px-6">
      {cafes.map((c) => {
        const hours = evaluateHours(c.openingHours);
        const active = c.id === targetId;
        return (
          <li key={c.id} className="border-b border-line">
            <button
              onClick={() => onSelect(c.id)}
              className="flex min-h-20 w-full items-center gap-4 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-2xl font-bold leading-tight tracking-tight">
                  {c.name}
                </span>
                <span
                  className={`block leading-snug ${
                    hours.known && !hours.open ? "text-shut" : "text-muted"
                  }`}
                >
                  {hours.label}
                  {c.beerPrice != null
                    ? `, vaasje € ${c.beerPrice.toFixed(2)}`
                    : ""}
                </span>
              </span>
              {hasPosition && (
                <span
                  className={`shrink-0 text-[1.625rem] font-bold tabular-nums tracking-tight ${
                    active ? "rounded-full bg-beer px-3" : ""
                  }`}
                >
                  {formatDistance(c.distance)}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
