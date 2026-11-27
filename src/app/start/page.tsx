import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { Upload } from "@/components/Upload";
import { DokumentListe } from "@/components/DokumentListe";
import { Chat } from "@/components/Chat";
import { chatNeuStarten } from "@/app/actions";
import { Knopf } from "@/components/Knopf";
import { kiAktiv } from "@/lib/ki";
import type { ChatNachricht, Dokument } from "@/lib/types";

export const maxDuration = 300;

export default async function Start() {
  const { supabase, user } = await getUser();
  const [{ data: doks }, { data: chat }, { count }] = await Promise.all([
    supabase.from("dokumente").select("id, art, dateiname, pfad, groesse, text, hochgeladen_am").order("hochgeladen_am"),
    supabase.from("chat_nachrichten").select("*").order("id"),
    supabase.from("suchprofile").select("id", { count: "exact", head: true }),
  ]);
  const dokumente = (doks ?? []) as Dokument[];
  const nachrichten = (chat ?? []) as ChatNachricht[];
  const vorname = String(user?.user_metadata?.vorname ?? "");
  const hatProfile = (count ?? 0) > 0;
  const schritt = !dokumente.length ? 1 : hatProfile ? 3 : 2;

  return (
    <div className="fluss">
      <div className="schritte">
        <span className={schritt >= 1 ? "an" : ""}>1 · Lebenslauf</span>
        <span className={schritt >= 2 ? "an" : ""}>2 · Kurzes Gespräch</span>
        <span className={schritt >= 3 ? "an" : ""}>3 · Deine Stellen</span>
      </div>

      {schritt === 1 ? (
        <section className="karte hero">
          <h1>Lass uns deinen nächsten Job finden.</h1>
          <p className="gross">Lade deinen Lebenslauf hoch. Den Rest machen wir zusammen, in ein paar kurzen Fragen.</p>
          <Upload standardArt="lebenslauf" einfach />
        </section>
      ) : (
        <>
          <h1>{vorname ? `Schön, dass du da bist, ${vorname}!` : "Schön, dass du da bist!"}</h1>
          <section className="karte">
            <Chat start={nachrichten} kiAn={kiAktiv()} autoStart />
          </section>

          {hatProfile && (
            <section className="karte hero klein">
              <h2>{vorname ? `Super, ${vorname}! Deine Suche ist eingerichtet.` : "Super! Deine Suche ist eingerichtet."}</h2>
              <div className="aktionen"><Link href="/" className="knopf primaer">Zu deinen Stellen →</Link></div>
            </section>
          )}

          <details className="mehr">
            <summary>Unterlagen ({dokumente.length}) · weitere hinzufügen</summary>
            <p className="meta">Anschreiben, Zeugnisse oder Weiterbildungen helfen der KI zusätzlich.</p>
            <Upload standardArt="anschreiben" />
            <div style={{ marginTop: 12 }}><DokumentListe dokumente={dokumente} /></div>
            {nachrichten.length > 0 && (
              <form action={chatNeuStarten} style={{ marginTop: 12 }}><Knopf laeuft="…" className="chip geist">Gespräch neu beginnen</Knopf></form>
            )}
          </details>
        </>
      )}
    </div>
  );
}
