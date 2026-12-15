"use client";

import { useMemo } from "react";
import { useSmoothAngle } from "@/lib/useGeo";

type Props = {
  /** Peiling naar de kroeg, 0-360° vanaf het ware noorden. */
  bearing: number | null;
  /** Richting waarin de telefoon wijst, of null als er geen kompas is. */
  heading: number | null;
  /** Hoe dichtbij: 0 = ver weg, 1 = je staat er bovenop. */
  closeness: number;
};

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

export default function Compass({ bearing, heading, closeness }: Props) {
  // Zonder kompas houden we het noorden boven en draait alleen de naald.
  const rose = useSmoothAngle(heading == null ? 0 : -heading);
  const needleTarget =
    bearing == null ? null : heading == null ? bearing : bearing - heading;
  const needle = useSmoothAngle(needleTarget);

  const glow = 0.15 + closeness * 0.5;

  const ticks = useMemo(
    () =>
      TICKS.map((deg) => {
        const major = deg % 45 === 0;
        const mid = deg % 15 === 0;
        const len = major ? 13 : mid ? 9 : 5;
        return (
          <line
            key={deg}
            x1="100"
            y1={14}
            x2="100"
            y2={14 + len}
            stroke={major ? "#e8a33d" : "#6b5444"}
            strokeWidth={major ? 2 : 1}
            strokeLinecap="round"
            transform={`rotate(${deg} 100 100)`}
          />
        );
      }),
    []
  );

  return (
    <div className="relative aspect-square w-full max-w-[22rem]">
      <div
        className="pointer-events-none absolute inset-6 rounded-full blur-2xl transition-opacity duration-700"
        style={{
          background:
            "radial-gradient(circle, rgba(232,163,61,0.45), transparent 70%)",
          opacity: glow,
        }}
      />
      <svg viewBox="0 0 200 200" className="relative h-full w-full">
        <defs>
          <radialGradient id="face" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#241a15" />
            <stop offset="100%" stopColor="#100c0a" />
          </radialGradient>
          <linearGradient id="needle" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6b4a" />
            <stop offset="100%" stopColor="#e8a33d" />
          </linearGradient>
        </defs>

        <circle cx="100" cy="100" r="96" fill="url(#face)" />
        <circle
          cx="100"
          cy="100"
          r="95"
          fill="none"
          stroke="#3a2b23"
          strokeWidth="2"
        />
        <circle
          cx="100"
          cy="100"
          r="88"
          fill="none"
          stroke="#a9742a"
          strokeWidth="1"
          opacity="0.5"
        />

        {/* De roos draait mee met de telefoon */}
        <g
          style={{ transform: `rotate(${rose}deg)`, transformOrigin: "100px 100px" }}
        >
          {ticks}
          {([
            ["N", 0],
            ["O", 90],
            ["Z", 180],
            ["W", 270],
          ] as const).map(([label, deg]) => (
            <text
              key={label}
              x="100"
              y="44"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="13"
              fontWeight="600"
              fill={label === "N" ? "#f2e4cd" : "#8a7566"}
              transform={`rotate(${deg} 100 100)`}
            >
              {label}
            </text>
          ))}
        </g>

        {/* Naald naar de kroeg */}
        {needleTarget != null && (
          <g
            style={{
              transform: `rotate(${needle}deg)`,
              transformOrigin: "100px 100px",
            }}
          >
            <polygon points="100,26 108,104 100,96 92,104" fill="url(#needle)" />
            <polygon
              points="100,174 107,100 100,106 93,100"
              fill="#4a3a30"
            />
          </g>
        )}

        <circle cx="100" cy="100" r="6.5" fill="#1a130f" stroke="#a9742a" />
        <circle cx="100" cy="100" r="2" fill="#e8a33d" />
      </svg>
    </div>
  );
}
