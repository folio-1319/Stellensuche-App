import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { FundKarte } from "@/components/FundKarte";
import { Knopf } from "@/components/Knopf";
import { kiAufbereiten, volltextNeuLaden } from "@/app/actions";
import { kiAktiv } from "@/lib/ki";
import type { Fund } from "@/lib/types";

export const maxDuration = 300; // KI-Auswertung kann etwas dauern

function Liste({ titel, punkte }: { titel: string; punkte?: string[] | null }) {
  if (!punkte?.length) return null;
  return (
    <>
      <h3>{titel}</h3>
      <ul>{punkte.map((p, i) => <li key={i}>{p}</li>)}</ul>
    </>
  );
}

export default async function Stelle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hinweis?: string }> }) {
  const { id } = await params;
  const { hinweis } = await searchParams;
  const { supabase } = await getUser();
  const { data: fund } = await supabase.from("funde").select("*").eq("id", id).maybeSingle();
  if (!fund) notFound();
  const { data: n } = await supabase.from("nachschlag").select("*").eq("fund_id", id).maybeSingle();
  const ki = kiAktiv();

  return (
    <>
      {hinweis && (
        <p className="meldung">Die Seite des Portals ließ sich nicht automatisch lesen ({hinweis}). Die Stelle ist trotzdem mit Link gespeichert. Den Titel kannst du über die Notiz ergänzen.</p>
      )}
      <FundKarte fund={fund as Fund} mitNotiz />

      {(ki || n?.ki_ausgewertet) && (
        <section className="karte">
          <div className="titelzeile">
            <h2>Nachschlagewerk</h2>
            {ki && n?.volltext && (
              <form action={kiAufbereiten}>
                <input type="hidden" name="id" value={id} />
                <Knopf laeuft="KI arbeitet… (bis zu 2 Min.)">{n.ki_ausgewertet ? "Neu aufbereiten" : "Mit KI aufbereiten"}</Knopf>
              </form>
            )}
          </div>
          {n?.ki_fehler && <p className="fehler">{n.ki_fehler}</p>}
          {n?.ki_ausgewertet ? (
            <div className="nachschlag">
              <p><strong>{n.thema}</strong></p>
              <p>{n.beschreibung}</p>
              <Liste titel="Aufgaben" punkte={n.aufgaben} />
              <Liste titel="Anforderungen" punkte={n.anforderungen} />
              <Liste titel="Benefits" punkte={n.benefits} />
              <h3>Gehalt</h3>
              <p>{n.gehalt_einschaetzung}</p>
              <Liste titel="Phrasen für eigene Unterlagen" punkte={n.phrasen} />
              <Liste titel="Passende Skills" punkte={n.skills} />
              <Liste titel="Ehrliche Lücken" punkte={n.luecken} />
              <h3>Einschätzung</h3>
              <p>{n.einschaetzung}</p>
            </div>
          ) : (
            <p className="leer">
              {n?.volltext
                ? "Noch nicht aufbereitet. Läuft automatisch nach dem Markieren als „Interessant“ – Seite gleich neu laden."
                : "Markiere die Stelle als „Interessant“, dann wird der Volltext gesichert und aufbereitet."}
            </p>
          )}
        </section>
      )}

      <section className="karte">
        <div className="titelzeile">
          <h2>Anzeigentext</h2>
          <form action={volltextNeuLaden}>
            <input type="hidden" name="id" value={id} />
            <Knopf laeuft="Lädt…">{n?.volltext ? "Neu abrufen" : "Volltext sichern"}</Knopf>
          </form>
        </div>
        {n?.volltext ? (
          <>
            <p className="meta">Gesichert am {new Date(n.stand).toLocaleString("de-DE", { timeZone: "Europe/Berlin" })}</p>
            <div className="volltext">{n.volltext}</div>
          </>
        ) : (
          <p className="leer">Noch nicht gesichert. Wird automatisch gesichert, sobald du die Stelle als „Interessant“ markierst.</p>
        )}
      </section>
    </>
  );
}
