import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import type { Suchprofil } from "@/lib/types";

export default async function Profile({ searchParams }: { searchParams: Promise<{ fehler?: string; gespeichert?: string }> }) {
  const { fehler, gespeichert } = await searchParams;
  const { supabase } = await getUser();
  const { data } = await supabase.from("suchprofile").select("*").order("erstellt_am");
  const profile = (data ?? []) as Suchprofil[];
  return (
    <>
      <div className="titelzeile">
        <h1>Suchprofile</h1>
        <div className="zeile">
          <Link href="/start" className="knopf">Mit dem Assistenten erarbeiten</Link>
          <Link href="/profile/neu" className="knopf primaer">+ Neues Suchprofil</Link>
        </div>
      </div>
      <p className="meta">Jedes Suchprofil ist ein möglicher Karriereweg mit eigenen Suchbegriffen, eigenem Ort und Gehaltsziel.</p>
      {gespeichert && <p className="meldung">Gespeichert.</p>}
      {fehler && <p className="fehler">{fehler}</p>}
      {profile.length === 0 && <p className="leer">Noch keine Suchprofile. Starte den Assistenten oder lege eins selbst an.</p>}
      {profile.map((p) => (
        <article key={p.id} className="karte hebt">
          <div className="titelzeile">
            <h3 style={{ margin: 0 }}><Link href={`/profile/${p.id}`}>{p.name}</Link></h3>
            <span className={p.aktiv ? "badge or" : "badge"}>{p.aktiv ? "aktiv" : "pausiert"}</span>
          </div>
          {p.beschreibung && <p>{p.beschreibung}</p>}
          {p.begruendung && <p className="meta">Warum es passt: {p.begruendung}</p>}
          <p className="meta">
            {p.begriffe.join(", ")} · {p.ort ? `${p.ort}, ${p.umkreis_km} km` : "bundesweit"}{p.remote ? " · Homeoffice" : ""}
            {p.gehalt_ziel ? ` · ab ${p.gehalt_ziel.toLocaleString("de-DE")} €` : ""}
          </p>
          <div className="aktionen">
            <Link href={`/?profil=${p.id}`} className="knopf chip">Im Radar öffnen</Link>
            <Link href={`/profile/${p.id}`} className="knopf chip geist">Bearbeiten</Link>
          </div>
        </article>
      ))}
    </>
  );
}
