"use client";

import { useState } from "react";
import { portalLinks } from "@/lib/portale";

export function PortalLinks({ begriffe, ort, umkreis }: { begriffe: string[]; ort: string; umkreis: number }) {
  const [wahl, setWahl] = useState(begriffe[0] ?? "");
  if (!begriffe.length) return null;
  return (
    <div>
      <p className="meta">Auch auf anderen Portalen suchen. Die Suche öffnet sich dort schon ausgefüllt:</p>
      <div className="reiter" style={{ margin: "8px 0" }}>
        {begriffe.map((b) => (
          <button key={b} type="button" className={b === wahl ? "chip aktiv" : "chip"} onClick={() => setWahl(b)}>{b}</button>
        ))}
      </div>
      <div className="reiter">
        {portalLinks(wahl, ort, umkreis).map((l) => (
          <a key={l.portal} className="knopf chip" href={l.url} target="_blank" rel="noreferrer">{l.portal} ↗</a>
        ))}
      </div>
    </div>
  );
}
