"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dokumenteHochladen } from "@/app/actions";
import { DOKUMENT_ARTEN } from "@/lib/types";

export function Upload({ standardArt = "lebenslauf", danach, einfach = false }: { standardArt?: string; danach?: () => void; einfach?: boolean }) {
  const [art, setArt] = useState(standardArt);
  const [ueber, setUeber] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [laeuft, starte] = useTransition();
  const eingabe = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const senden = (dateien: FileList | null) => {
    if (!dateien?.length) return;
    const fd = new FormData();
    fd.set("art", art);
    for (const d of Array.from(dateien)) fd.append("dateien", d);
    setMeldung(null);
    starte(async () => {
      const r = await dokumenteHochladen(fd);
      if (r.fehler) setMeldung(r.fehler);
      else {
        setMeldung(`${r.anzahl} Datei${r.anzahl === 1 ? "" : "en"} hochgeladen.`);
        router.refresh();
        danach?.();
      }
      if (eingabe.current) eingabe.current.value = "";
    });
  };

  return (
    <div>
      {!einfach && <div className="reiter" style={{ marginBottom: 10 }}>
        {Object.entries(DOKUMENT_ARTEN).map(([k, label]) => (
          <button key={k} type="button" className={k === art ? "chip aktiv" : "chip"} onClick={() => setArt(k)}>{label}</button>
        ))}
      </div>}
      <label
        className={ueber ? "drop ueber" : "drop"}
        onDragOver={(e) => { e.preventDefault(); setUeber(true); }}
        onDragLeave={() => setUeber(false)}
        onDrop={(e) => { e.preventDefault(); setUeber(false); senden(e.dataTransfer.files); }}
      >
        <input ref={eingabe} type="file" multiple accept=".pdf,.docx,.txt,.md,.doc,.odt,.png,.jpg,.jpeg" onChange={(e) => senden(e.target.files)} />
        {laeuft ? (
          <span className="tippt"><span /><span /><span /> &nbsp;Wird gelesen, einen Moment…</span>
        ) : (
          <>
            <strong>{einfach ? "Lebenslauf hierher ziehen oder klicken" : `${DOKUMENT_ARTEN[art as keyof typeof DOKUMENT_ARTEN]} hierher ziehen`}</strong>
            <span className="meta" style={{ display: "block" }}>{einfach ? "" : "oder klicken zum Auswählen · "}PDF, Word (.docx) oder Text · bis 10 MB</span>
          </>
        )}
      </label>
      {meldung && <p className="meta" style={{ marginTop: 8 }}>{meldung}</p>}
    </div>
  );
}
