"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Laat een getal als een veer naar zijn doel bewegen. Rekent met echte tijd,
 * dus een scherm van 120 Hz beweegt even snel als een van 60 Hz, en stopt met
 * tekenen zodra hij stilstaat.
 */
export function useSpring(target: number, damping = 17, precision = 0.05) {
  const [value, setValue] = useState(target);
  const now = useRef({ value: target, speed: 0, target, frame: 0 });

  useEffect(() => {
    const s = now.current;
    s.target = target;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      s.value = target;
      s.speed = 0;
      setValue(target);
      return;
    }
    // Loopt de veer al, dan alleen het doel verzetten. Een kompas meldt zich
    // tientallen keren per seconde en mag de beweging niet steeds herstarten.
    if (s.frame) return;
    let last: number | null = null;
    const tick = (time: number) => {
      // Na een pauze (ander tabblad) geen reuzenstap maken
      const dt = last == null ? 1 / 60 : Math.min((time - last) / 1000, 1 / 30);
      last = time;
      s.speed += (70 * (s.target - s.value) - damping * s.speed) * dt;
      s.value += s.speed * dt;
      const done =
        Math.abs(s.target - s.value) < precision &&
        Math.abs(s.speed) < precision * 10;
      if (done) {
        s.value = s.target;
        s.speed = 0;
      }
      setValue(s.value);
      s.frame = done ? 0 : requestAnimationFrame(tick);
    };
    s.frame = requestAnimationFrame(tick);
  }, [target, damping, precision]);

  useEffect(() => {
    const s = now.current;
    return () => {
      cancelAnimationFrame(s.frame);
      s.frame = 0;
    };
  }, []);

  return value;
}

/** Hoek met een klein beetje doorveren, altijd langs de kortste kant. */
export function useSpringAngle(target: number) {
  const [goal, setGoal] = useState(target);
  // Doorlopende hoek, zodat 359° naar 1° twee graden is en geen hele ronde
  const next = goal + ((((target - goal) % 360) + 540) % 360) - 180;
  if (Math.abs(next - goal) > 1e-6) setGoal(next);
  return useSpring(next, 12);
}
