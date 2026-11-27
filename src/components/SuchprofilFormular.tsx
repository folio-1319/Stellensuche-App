import { suchprofilSpeichern } from "@/app/actions";
import { Knopf } from "./Knopf";
import type { Suchprofil } from "@/lib/types";

export function SuchprofilFormular({ p }: { p?: Partial<Suchprofil> }) {
  return (
    <form action={suchprofilSpeichern} className="formular">
      {p?.id && <input type="hidden" name="id" value={p.id} />}
      <label>Name des Karrierewegs
        <input name="name" required defaultValue={p?.name ?? ""} placeholder="z. B. Werkleitung Metallindustrie" />
      </label>
      <label>Beschreibung
        <textarea name="beschreibung" rows={2} defaultValue={p?.beschreibung ?? ""} placeholder="Worum geht es in diesem Weg?" />
      </label>
      <div className="raster2">
        <label>Ort oder PLZ
          <input name="ort" defaultValue={p?.ort ?? ""} placeholder="leer = bundesweit" />
        </label>
        <label>Umkreis in km
          <input name="umkreis_km" type="number" min={0} max={200} defaultValue={p?.umkreis_km ?? 50} />
        </label>
      </div>
      <label className="haken"><input name="remote" type="checkbox" defaultChecked={p?.remote ?? false} /> Auch bundesweit nach Stellen mit Homeoffice suchen</label>
      <label>Suchbegriffe (einer pro Zeile)
        <textarea name="begriffe" rows={5} defaultValue={(p?.begriffe ?? []).join("\n")} placeholder={"Werkleiter\nBetriebsleiter\nLeiter Technik"} />
      </label>
      <div className="raster2">
        <label>Gehaltsziel (Jahresbrutto in €)
          <input name="gehalt_ziel" inputMode="numeric" defaultValue={p?.gehalt_ziel ?? ""} placeholder="z. B. 90000" />
        </label>
        <label>Status
          <select name="aktiv" defaultValue={p?.aktiv === false ? "aus" : "an"}>
            <option value="an">Aktiv: wird beim Radar durchsucht</option>
            <option value="aus">Pausiert</option>
          </select>
        </label>
      </div>
      <label>Ausschlüsse (Stichwörter, eins pro Zeile)
        <textarea name="ausschluesse" rows={3} defaultValue={(p?.ausschluesse ?? []).join("\n")} placeholder={"Zeitarbeit\nPersonaldienstleister"} />
      </label>
      <div className="aktionen"><Knopf laeuft="Speichert…" className="primaer">Speichern</Knopf></div>
    </form>
  );
}
