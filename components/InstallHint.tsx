"use client";

import { useInstall } from "@/lib/usePwa";

export default function InstallHint() {
  const { mode, install, dismiss } = useInstall();
  if (!mode) return null;

  return (
    <div className="flex items-center gap-3 border-t border-edge bg-panel py-2 pl-5 pr-2 text-sm text-foam">
      {mode === "prompt" ? (
        <>
          <p className="flex-1">Altijd een kroeg op zak?</p>
          <button
            onClick={install}
            className="min-h-11 rounded-md bg-parchment px-4 font-semibold text-sepia"
          >
            Zet op beginscherm
          </button>
        </>
      ) : (
        <p className="flex-1 leading-snug">
          Tik op{" "}
          <svg
            viewBox="0 0 20 24"
            className="mx-0.5 inline h-[1.15em] align-[-0.15em]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            role="img"
            aria-label="de deelknop"
          >
            <path d="M6 9H3v13h14V9h-3M10 15V2M6 5.5 10 2l4 3.5" />
          </svg>{" "}
          en kies <strong>Zet op beginscherm</strong>.
        </p>
      )}
      <button
        onClick={dismiss}
        aria-label="Melding sluiten"
        className="grid h-11 w-11 shrink-0 place-items-center text-xl text-muted"
      >
        ×
      </button>
    </div>
  );
}
