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
  const { supabase } = await getUser();
  const [{ data: doks }, { data: chat }, { count }] = await Promise.all([
    supabase.from("dokumente").select("id, art, dateiname, pfad, groesse, text, hochgeladen_am").order("hochgeladen_am"),
    supabase.from("chat_nachrichten").select("*").order("id"),
    supabase.from("suchprofile").select("id", { count: "exact", head: true }),
  ]);
  const dokumente = (doks ?? []) as Dokument[];
  const nachrichten = (chat ?? []) as ChatNachricht[];
  const hatLebenslauf = dokumente.some((d) => d.art === "lebenslauf");
  const hatWege = nachrichten.some((n) => n.vorschlaege?.length);

  return (
    <>
      <h1>Karriere-Assistent</h1>
      <div className="schritte">
        <span className={dokumente.length ? "an" : ""}>1 · Unterlagen hochladen</span>
        <span className={nachrichten.length ? "an" : ""}>2 · Fragen beantworten</span>
        <span className={hatWege ? "an" : ""}>3 · Karrierewege übernehmen</span>
      </div>

      <section className="karte">
        <h2>1 · Deine Unterlagen</h2>
        <p className="meta">Lade mindestens deinen Lebenslauf hoch. Anschreiben, Zeugnisse oder Weiterbildungen helfen der KI zusätzlich.</p>
        <Upload standardArt={hatLebenslauf ? "anschreiben" : "lebenslauf"} />
        {dokumente.length > 0 && <div style={{ marginTop: 12 }}><DokumentListe dokumente={dokumente} /></div>}
      </section>

      <section className="karte">
        <div className="titelzeile">
          <h2>2 · Gespräch</h2>
          {nachrichten.length > 0 && (
            <form action={chatNeuStarten}><Knopf laeuft="…" className="chip geist">Neu beginnen</Knopf></form>
          )}
        </div>
        <p className="meta">Die KI stellt dir Fragen zu deinem Lebenslauf und deinen Wünschen, eine nach der anderen. Am Ende schlägt sie dir mehrere Karrierewege vor. Jede Antwort kann bis zu einer Minute dauern.</p>
        <Chat start={nachrichten} kiAn={kiAktiv()} />
      </section>

      {(count ?? 0) > 0 && (
        <div className="aktionen">
          <Link href="/profile" className="knopf">Zu deinen Suchprofilen</Link>
          <Link href="/" className="knopf primaer">Zum Radar →</Link>
        </div>
      )}
    </>
  );
}
