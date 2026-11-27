"use client";

import { useEffect } from "react";

// Dezenter Lichtkegel: folgt der Maus auf Karten und im Hintergrund.
export function Effekte() {
  useEffect(() => {
    let raf = 0;
    const bewegen = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        document.body.style.setProperty("--bx", `${e.clientX}px`);
        document.body.style.setProperty("--by", `${e.clientY}px`);
        const karte = (e.target as Element | null)?.closest?.(".karte") as HTMLElement | null;
        if (karte) {
          const r = karte.getBoundingClientRect();
          karte.style.setProperty("--mx", `${e.clientX - r.left}px`);
          karte.style.setProperty("--my", `${e.clientY - r.top}px`);
        }
      });
    };
    window.addEventListener("pointermove", bewegen, { passive: true });
    return () => window.removeEventListener("pointermove", bewegen);
  }, []);
  return null;
}
