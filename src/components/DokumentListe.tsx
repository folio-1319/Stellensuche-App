import { dokumentLoeschen } from "@/app/actions";
import { Knopf } from "./Knopf";
import { DOKUMENT_ARTEN, type Dokument } from "@/lib/types";

export function DokumentListe({ dokumente }: { dokumente: Dokument[] }) {
  if (!dokumente.length) return <p className="leer">Noch keine Unterlagen hochgeladen.</p>;
  return (
    <div>
      {dokumente.map((d) => (
        <div key={d.id} className="doku">
          <div>
            <strong>{d.dateiname}</strong>
            <div className="zeile" style={{ marginTop: 4 }}>
              <span className="badge or">{DOKUMENT_ARTEN[d.art]}</span>
              <span className="badge">{Math.max(1, Math.round(d.groesse / 1024))} KB</span>
              <span className="badge">{d.text ? `Text erkannt (${d.text.length.toLocaleString("de-DE")} Zeichen)` : "kein Text erkannt"}</span>
            </div>
          </div>
          <form action={dokumentLoeschen}>
            <input type="hidden" name="id" value={d.id} />
            <Knopf laeuft="…" className="chip geist gefahr">Löschen</Knopf>
          </form>
        </div>
      ))}
    </div>
  );
}
