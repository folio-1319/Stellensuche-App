import { getUser } from "@/lib/supabase/server";
import { speichereProfil } from "../actions";
import { Knopf } from "@/components/Knopf";
import { kiAktiv } from "@/lib/ki";
import type { Profil } from "@/lib/types";

export default async function ProfilSeite({ searchParams }: { searchParams: Promise<{ gespeichert?: string; fehler?: string }> }) {
  const { gespeichert, fehler } = await searchParams;
  const { supabase, user } = await getUser();
  const { data } = await supabase.from("profiles").select("*").eq("user_id", user!.id).maybeSingle();
  const p = (data ?? {}) as Partial<Profil>;

  return (
    <section className="karte">
      <h1>Suchprofil</h1>
      {gespeichert && <p className="meldung">Gespeichert. Auf dem Radar mit „Aktualisieren“ neu suchen.</p>}
      {fehler && <p className="fehler">{fehler}</p>}
      <form action={speichereProfil} className="formular">
        <label>Ort oder PLZ
          <input name="ort" defaultValue={p.ort ?? ""} placeholder="z. B. 70173 oder Stuttgart" />
        </label>
        <label>Umkreis in km
          <input name="umkreis_km" type="number" min={0} max={200} defaultValue={p.umkreis_km ?? 50} />
        </label>
        <label className="zeile">
          <input name="remote" type="checkbox" defaultChecked={p.remote ?? false} /> Auch bundesweit nach Stellen mit Homeoffice suchen
        </label>
        <label>Suchbegriffe bzw. Richtungen (eine pro Zeile)
          <textarea name="begriffe" rows={6} defaultValue={(p.begriffe ?? []).join("\n")}
            placeholder={"Werkleiter\nBetriebsleiter\nLeiter Technik\nStandortleitung"} />
        </label>
        <label>Gehaltsziel (Jahresbrutto in €)
          <input name="gehalt_ziel" inputMode="numeric" defaultValue={p.gehalt_ziel ?? ""} placeholder="z. B. 90000" />
        </label>
        <label>Ausschlüsse (Stichwörter, eins pro Zeile)
          <textarea name="ausschluesse" rows={4} defaultValue={(p.ausschluesse ?? []).join("\n")}
            placeholder={"Zeitarbeit\nPersonaldienstleister\nFacharbeiter"} />
        </label>
        <p className="meta">Zeitarbeit wird schon bei der Suche ausgefiltert. Stellen, deren genanntes Gehalt klar unter dem Ziel liegt, werden nicht aufgenommen.</p>
        <label>Kurzbeschreibung für die KI-Auswertung
          <textarea name="beschreibung" rows={5} defaultValue={p.beschreibung ?? ""}
            placeholder="Erfahrung, Stärken, Branchen, was du suchst und was nicht." />
        </label>
        {!kiAktiv() && <p className="meta">Die KI-Auswertung ist gerade ausgeschaltet. Die Beschreibung wird gespeichert und später genutzt.</p>}
        <Knopf laeuft="Speichert…" className="primaer">Profil speichern</Knopf>
      </form>
    </section>
  );
}
