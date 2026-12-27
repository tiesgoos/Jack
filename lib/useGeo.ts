"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Position = {
  lat: number;
  lon: number;
  accuracy: number;
  /** Richting waarin je beweegt, uit GPS. Alleen betrouwbaar als je loopt. */
  gpsHeading: number | null;
};

export type GeoStatus = "idle" | "asking" | "ok" | "denied" | "error";

/** Volgt je locatie met watchPosition. */
export function useGeolocation() {
  const [position, setPosition] = useState<Position | null>(null);
  const [status, setStatus] = useState<GeoStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);

  const start = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("error");
      setMessage("Deze browser kent geen locatie.");
      return;
    }
    // Na een fout of weigering opnieuw beginnen, anders doet de knop niets meer.
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }

    setStatus("asking");
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        setStatus("ok");
        setMessage(null);
        setPosition({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          gpsHeading:
            typeof pos.coords.heading === "number" &&
            !Number.isNaN(pos.coords.heading) &&
            (pos.coords.speed ?? 0) > 0.6
              ? pos.coords.heading
              : null,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus("denied");
          setMessage("Geen toegang tot je locatie.");
        } else {
          setStatus("error");
          setMessage(
            err.code === err.TIMEOUT
              ? "Locatie duurt te lang. Sta je binnen?"
              : "Locatie niet beschikbaar."
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  }, []);

  const stop = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
  }, []);

  useEffect(() => stop, [stop]);

  return { position, status, message, start, stop };
}

type OrientationEventiOS = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
};

type DeviceOrientationCtor = {
  requestPermission?: () => Promise<"granted" | "denied" | "default">;
};

/**
 * Leest het kompas van de telefoon.
 *
 * iOS geeft webkitCompassHeading (al t.o.v. het ware noorden) maar vraagt
 * eerst om toestemming, en dat mag alleen vanuit een tik van de gebruiker.
 * Android levert alpha via deviceorientationabsolute; daar is heading 360-alpha.
 * De gewone deviceorientation is op Android relatief: alpha telt dan vanaf een
 * willekeurige beginstand en zegt niets over het noorden. Die slaan we over.
 */
export function useCompassHeading() {
  const [heading, setHeading] = useState<number | null>(null);
  const [status, setStatus] = useState<
    "idle" | "unsupported" | "needs-permission" | "ok" | "denied"
  >("idle");
  const listening = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("DeviceOrientationEvent" in window)) {
      setStatus("unsupported");
      return;
    }
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationCtor;
    setStatus(
      typeof ctor.requestPermission === "function" ? "needs-permission" : "idle"
    );
  }, []);

  const attach = useCallback(() => {
    if (listening.current) return;
    listening.current = true;

    const onOrient = (raw: Event) => {
      const e = raw as OrientationEventiOS;
      if (typeof e.webkitCompassHeading === "number") {
        setHeading(e.webkitCompassHeading);
        setStatus("ok");
        return;
      }
      const absolute = e.type === "deviceorientationabsolute" || e.absolute;
      if (absolute && typeof e.alpha === "number") {
        // alpha telt tegen de klok in vanaf het noorden
        const screenAngle =
          typeof screen !== "undefined" && screen.orientation
            ? screen.orientation.angle
            : 0;
        setHeading((360 - e.alpha + screenAngle) % 360);
        setStatus("ok");
      }
    };

    window.addEventListener("deviceorientationabsolute", onOrient, true);
    window.addEventListener("deviceorientation", onOrient, true);
  }, []);

  const request = useCallback(async () => {
    if (typeof window === "undefined") return;
    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationCtor;
    if (typeof ctor.requestPermission === "function") {
      try {
        const res = await ctor.requestPermission();
        if (res !== "granted") {
          setStatus("denied");
          return;
        }
      } catch {
        setStatus("denied");
        return;
      }
    }
    setStatus((s) => (s === "ok" ? s : "idle"));
  }, []);

  // Altijd meteen luisteren. Op de iPhone komt er pas iets binnen na
  // toestemming; nieuwe versies van Chrome kennen die vraag ook, maar geven de
  // richting vaak al zonder.
  useEffect(() => attach(), [attach]);

  return { heading, status, request };
}

/** Vloeiende hoek: volgt een doelhoek zonder bij 359° -> 1° rond te tollen. */
export function useSmoothAngle(target: number | null, factor = 0.18) {
  const [angle, setAngle] = useState(target ?? 0);
  const current = useRef(target ?? 0);
  const goal = useRef(target ?? 0);

  useEffect(() => {
    if (target == null) return;
    goal.current += ((((target - goal.current) % 360) + 540) % 360) - 180;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const tick = () => {
      const diff = goal.current - current.current;
      const done = still || Math.abs(diff) < 0.05;
      current.current = done ? goal.current : current.current + diff * factor;
      setAngle(current.current);
      // Stoppen als hij er is, anders tekent hij door en kost dat batterij.
      if (!done) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, factor]);

  return angle;
}
