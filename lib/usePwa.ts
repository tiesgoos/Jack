"use client";

import { useCallback, useEffect, useState } from "react";

/** Zet de service worker aan en zorgt dat ook de kaartcode offline klaarstaat. */
export function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    (async () => {
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      await import("@/components/MapView");
      const urls = performance
        .getEntriesByType("resource")
        .map((e) => new URL(e.name))
        .filter((u) => u.origin === location.origin)
        .map((u) => u.pathname);
      reg.active?.postMessage({ type: "in-use", urls });
    })().catch(() => {
      /* zonder service worker werkt de app gewoon online */
    });
  }, []);
}

type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

const LS_HINT = "bk.installhint.v1";

/**
 * Bepaalt of we kunnen aanbieden de app op het beginscherm te zetten.
 * Chrome op Android heeft daar een eigen venster voor; op de iPhone kan het
 * alleen via het deelmenu, dus daar leggen we uit waar je moet tikken.
 */
export function useInstall() {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(LS_HINT) === "0";
    } catch {
      /* geen opslag beschikbaar */
    }
    setHidden(standalone || dismissed);
    setIos(
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    );

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!event) return;
    setEvent(null); // Chrome staat maar één keer tonen toe
    await event.prompt();
  }, [event]);

  const dismiss = useCallback(() => {
    setHidden(true);
    try {
      localStorage.setItem(LS_HINT, "0");
    } catch {
      /* geen opslag beschikbaar */
    }
  }, []);

  const mode: "prompt" | "ios" | null = hidden
    ? null
    : event
      ? "prompt"
      : ios
        ? "ios"
        : null;

  return { mode, install, dismiss };
}
