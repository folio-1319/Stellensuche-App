import { getUser } from "@/lib/supabase/server";
import { Upload } from "@/components/Upload";
import { DokumentListe } from "@/components/DokumentListe";
import type { Dokument } from "@/lib/types";

export default async function Unterlagen() {
  const { supabase } = await getUser();
  const { data } = await supabase.from("dokumente").select("id, art, dateiname, pfad, groesse, text, hochgeladen_am").order("hochgeladen_am", { ascending: false });
  return (
    <>
      <h1>Unterlagen</h1>
      <p className="meta">Lebenslauf, Anschreiben, Zeugnisse und weitere Dateien. Die KI nutzt den erkannten Text für den Assistenten und die Auswertung von Stellen. Nur du siehst deine Dateien.</p>
      <section className="karte"><Upload /></section>
      <section className="karte"><h2>Deine Dateien</h2><DokumentListe dokumente={(data ?? []) as Dokument[]} /></section>
    </>
  );
}
