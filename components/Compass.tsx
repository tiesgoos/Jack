"use client";

import { angleDelta } from "@/lib/geo";
import { useSpringAngle } from "@/lib/useSpring";

const WIND = [
  "het noorden", "het noordoosten", "het oosten", "het zuidoosten",
  "het zuiden", "het zuidwesten", "het westen", "het noordwesten",
];

/** Waar je heen moet, in gewone taal. */
export function direction(bearing: number, heading: number | null): string {
  if (heading == null) return `Naar ${WIND[Math.round(bearing / 45) % 8]}`;
  const d = angleDelta(heading, bearing);
  const side = d > 0 ? "rechts" : "links";
  const a = Math.abs(d);
  if (a < 15) return "Rechtdoor";
  if (a < 60) return `Iets naar ${side}`;
  if (a < 135) return `Naar ${side}`;
  return "Achter je";
}

/**
 * Eén grote pijl die naar de kroeg wijst. Ben je er, dan wordt hij een stip.
 * Zonder kompas in je telefoon is boven het noorden.
 */
export default function Compass({
  bearing,
  heading,
  arrived,
}: {
  /** Peiling naar de kroeg, 0-360° vanaf het ware noorden. */
  bearing: number | null;
  /** Richting waarin de telefoon wijst, of null als er geen kompas is. */
  heading: number | null;
  arrived: boolean;
}) {
  // Zolang we niets weten, wijst de pijl schuin omhoog.
  const angle = useSpringAngle(
    bearing == null ? 42 : heading == null ? bearing : bearing - heading
  );

  return (
    <svg
      viewBox="-160 -160 320 320"
      className="arrow aspect-square w-[min(100cqw,100cqh,22rem)]"
      role="img"
      aria-label={
        arrived
          ? "Je bent er"
          : bearing == null
            ? "Pijl, nog zonder richting"
            : direction(bearing, heading)
      }
    >
      {arrived ? (
        <circle r="118" fill="currentColor" />
      ) : (
        <path
          d="M0 -118 L92 -20 M0 -118 L-92 -20 M0 -108 V118"
          fill="none"
          stroke="currentColor"
          strokeWidth="62"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transform: `rotate(${angle}deg)` }}
        />
      )}
    </svg>
  );
}
