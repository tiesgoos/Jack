"use client";

import { memo } from "react";
import { angleDelta } from "@/lib/geo";
import { useSmoothAngle } from "@/lib/useGeo";

type Props = {
  /** Peiling naar de kroeg, 0-360° vanaf het ware noorden. */
  bearing: number | null;
  /** Richting waarin de telefoon wijst, of null als er geen kompas is. */
  heading: number | null;
};

const INK = "#3b2314";

const WIND = [
  "het noorden", "het noordoosten", "het oosten", "het zuidoosten",
  "het zuiden", "het zuidwesten", "het westen", "het noordwesten",
];

/** Waar je heen moet, in gewone taal. */
export function direction(bearing: number, heading: number | null): string {
  if (heading == null) return `naar ${WIND[Math.round(bearing / 45) % 8]}`;
  const d = angleDelta(heading, bearing);
  const side = d > 0 ? "rechts" : "links";
  const a = Math.abs(d);
  if (a < 15) return "rechtdoor";
  if (a < 60) return `iets naar ${side}`;
  if (a < 135) return `naar ${side}`;
  return "achter je";
}

/**
 * Een antiek kompas: messing rand, perkament en een gegraveerde kaart van de
 * grachtengordel. De wijzerplaat draait mee met de telefoon, de rode punt van
 * de naald wijst naar de kroeg.
 *
 * Elk draaiend deel is een eigen laag, zodat de telefoon alleen hoeft te
 * draaien en niet steeds alles opnieuw tekent.
 */
export default function Compass({ bearing, heading }: Props) {
  // Zonder kompas houden we het noorden boven en draait alleen de naald.
  const dial = useSmoothAngle(heading == null ? 0 : -heading);
  const needleTarget =
    bearing == null ? null : heading == null ? bearing : bearing - heading;
  const needle = useSmoothAngle(needleTarget);

  return (
    <div
      className="compass relative aspect-square w-[min(100cqw,100cqh,24rem)]"
      role="img"
      aria-label={
        bearing == null
          ? "Kompas, nog zonder richting"
          : `De naald wijst ${direction(bearing, heading)}`
      }
    >
      <Rim />
      <div className="compass-layer" style={{ transform: `rotate(${dial}deg)` }}>
        <Dial />
      </div>
      {needleTarget != null && (
        <div
          className="compass-layer"
          style={{ transform: `rotate(${needle}deg)` }}
        >
          <Needle />
        </div>
      )}
      <Glass />
    </div>
  );
}

const Rim = memo(function Rim() {
  return (
    <svg viewBox="0 0 400 400" className="absolute inset-0" aria-hidden>
      <defs>
        <linearGradient id="brass" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#f6dd9c" />
          <stop offset="0.22" stopColor="#c08d3e" />
          <stop offset="0.42" stopColor="#f0cf86" />
          <stop offset="0.6" stopColor="#8f6124" />
          <stop offset="0.8" stopColor="#d9ab58" />
          <stop offset="1" stopColor="#6d4617" />
        </linearGradient>
        <linearGradient id="brass-in" x1="0.85" y1="1" x2="0.15" y2="0">
          <stop offset="0" stopColor="#f3d58e" />
          <stop offset="0.5" stopColor="#a87430" />
          <stop offset="1" stopColor="#573610" />
        </linearGradient>
      </defs>
      <circle cx="200" cy="200" r="199" fill="#4a2e0f" />
      <circle cx="200" cy="200" r="197" fill="url(#brass)" />
      <circle cx="200" cy="200" r="190" fill="none" stroke="#5f3d15" strokeOpacity="0.55" />
      <circle cx="200" cy="200" r="175" fill="url(#brass-in)" />
      <circle cx="200" cy="200" r="169" fill="#2a170a" />
      {Array.from({ length: 8 }, (_, i) => (
        <g
          key={i}
          transform={`rotate(${i * 45 + 22.5} 200 200) translate(200 17.5) rotate(${i * 67})`}
        >
          <circle r="5" fill="#6d4617" />
          <circle r="4.2" cy="-0.4" fill="#e2b866" />
          <path d="M-3.2 0H3.2" stroke="#5a390f" strokeWidth="1.3" />
        </g>
      ))}
    </svg>
  );
});

/** Punt van een achtpuntige roos, half licht en half donker als op een gravure. */
function Star({ angle, length, half }: { angle: number; length: number; half: number }) {
  return (
    <g transform={`rotate(${angle} 200 200)`} stroke={INK} strokeWidth="0.7">
      <path d={`M200 200 L${200 - half} ${200 - half} L200 ${200 - length}Z`} fill="#f3e3bb" />
      <path d={`M200 200 L${200 + half} ${200 - half} L200 ${200 - length}Z`} fill="#8a6236" />
    </g>
  );
}

const Dial = memo(function Dial() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="paper">
          <stop offset="0" stopColor="#f4e4b8" />
          <stop offset="0.6" stopColor="#e8d09a" />
          <stop offset="0.88" stopColor="#c99f61" />
          <stop offset="1" stopColor="#8a5a2a" />
        </radialGradient>
        <clipPath id="map-clip">
          <circle cx="200" cy="200" r="122" />
        </clipPath>
      </defs>
      <circle cx="200" cy="200" r="168" fill="url(#paper)" />

      <CanalMap />

      {/* Gradenring */}
      <g stroke={INK} fill="none">
        <circle cx="200" cy="200" r="141" strokeWidth="1.2" />
        <circle cx="200" cy="200" r="126" strokeWidth="0.7" />
        {Array.from({ length: 72 }, (_, i) => i * 5).map((deg) => (
          <path
            key={deg}
            d={`M200 59V${deg % 20 === 0 ? 74 : deg % 10 === 0 ? 69 : 65}`}
            strokeWidth={deg % 20 === 0 ? 1.8 : 1}
            transform={`rotate(${deg} 200 200)`}
          />
        ))}
      </g>
      <g fill={INK} textAnchor="middle" className="font-antique">
        {Array.from({ length: 18 }, (_, i) => i * 20).map((deg) => (
          <text
            key={deg}
            x="200"
            y="52"
            fontSize="15"
            transform={`rotate(${deg} 200 200)`}
          >
            {deg}
          </text>
        ))}
      </g>

      {[45, 135, 225, 315].map((a) => (
        <Star key={a} angle={a} length={74} half={8} />
      ))}
      {[0, 90, 180, 270].map((a) => (
        <Star key={a} angle={a} length={88} half={11} />
      ))}

      <g fill={INK} textAnchor="middle" className="font-antique" fontSize="29">
        {(
          [
            ["N", 0],
            ["O", 90],
            ["Z", 180],
            ["W", 270],
          ] as const
        ).map(([label, deg]) => (
          <text key={label} x="200" y="104" transform={`rotate(${deg} 200 200)`}>
            {label}
          </text>
        ))}
      </g>
    </svg>
  );
});

/**
 * De grachtengordel zoals op een oude stadskaart: het IJ boven, de grachten als
 * halve ringen eromheen en de Amstel die er vanuit het zuidoosten in loopt.
 * Schematisch, dus sfeer en geen navigatie.
 */
function CanalMap() {
  // Van binnen (Singel) naar buiten (Singelgracht)
  const canals = [34, 47, 58, 70, 98];
  const ring = (r: number) => {
    const pts = [180, 212, 244, 276, 308, 340, 368].map((a) => {
      const t = ((a - 270) * Math.PI) / 180;
      return `${(205 + r * Math.sin(t) * -1).toFixed(1)} ${(166 + r * Math.cos(t)).toFixed(1)}`;
    });
    return `M${pts.join("L")}`;
  };
  return (
    <g
      clipPath="url(#map-clip)"
      fill="none"
      stroke="#8c6233"
      strokeOpacity="0.62"
      strokeLinejoin="round"
    >
      {/* Het IJ, met golflijnen */}
      <path
        d="M70 172 Q120 150 160 158 T235 156 T335 178"
        strokeWidth="1.6"
      />
      <path
        d="M70 140 Q125 122 170 130 T250 126 T335 146"
        strokeWidth="1.2"
      />
      <path
        d="M96 156q5-4 10 0t10 0M136 144q5-4 10 0t10 0M178 146q5-4 10 0t10 0M222 142q5-4 10 0t10 0M262 150q5-4 10 0t10 0M298 158q5-4 10 0t10 0"
        strokeWidth="0.9"
      />
      {canals.map((r, i) => (
        <path key={r} d={ring(r)} strokeWidth={i === 4 ? 2.6 : 1.9} />
      ))}
      {/* Straten dwars op de grachten */}
      {[200, 222, 236, 254, 268, 286, 298].map((a) => {
        const t = ((a - 270) * Math.PI) / 180;
        const p = (r: number) =>
          `${(205 - r * Math.sin(t)).toFixed(1)} ${(166 + r * Math.cos(t)).toFixed(1)}`;
        return <path key={a} d={`M${p(34)}L${p(98)}`} strokeWidth="0.7" />;
      })}
      {/* De Amstel */}
      <path
        d="M206 160 Q204 184 214 204 T246 250 T262 330"
        strokeWidth="4.5"
        strokeOpacity="0.45"
      />
    </g>
  );
}

const Needle = memo(function Needle() {
  return (
    <svg viewBox="0 0 400 400" className="needle h-full w-full" aria-hidden>
      <path d="M200 66 L186 196 L200 334Z" fill="#56616b" />
      <path d="M200 66 L214 196 L200 334Z" fill="#2c343b" />
      <path d="M200 66 L190.9 150 L200 146Z" fill="#c8402c" />
      <path d="M200 66 L209.1 150 L200 146Z" fill="#8f2317" />
      <circle cx="200" cy="200" r="14" fill="#5f3d15" />
      <circle cx="200" cy="199" r="12.5" fill="#dcb05f" />
      <circle cx="200" cy="200" r="7.5" fill="#8f6124" />
      <path d="M194 200H206" stroke="#3d2609" strokeWidth="2.2" />
    </svg>
  );
});

/** Schaduw van de rand en een glans op het glas; die draaien niet mee. */
const Glass = memo(function Glass() {
  return (
    <svg
      viewBox="0 0 400 400"
      className="pointer-events-none absolute inset-0"
      aria-hidden
    >
      <defs>
        <radialGradient id="well" cy="0.54">
          <stop offset="0.84" stopColor="#1c0e04" stopOpacity="0" />
          <stop offset="1" stopColor="#1c0e04" stopOpacity="0.6" />
        </radialGradient>
        <linearGradient id="shine" x1="0" y1="0" x2="0.75" y2="0.9">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <circle cx="200" cy="200" r="169" fill="url(#well)" />
      <path
        d="M41 180 A160 160 0 0 1 226 42 Q110 78 41 180Z"
        fill="url(#shine)"
      />
    </svg>
  );
});
