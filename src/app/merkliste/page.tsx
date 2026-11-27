import { profilStile } from "@/lib/profilstil";
import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { FundKarte } from "@/components/FundKarte";
import { LinkImport } from "@/components/LinkImport";
import type { Fund } from "@/lib/types";

const STUFEN = [
  ["gemerkt", "Gemerkt"], ["interessant", "Interessant"], ["beworben", "Beworben"], ["ausgeblendet", "Ausgeblendet"],
] as const;

export default async function Merkliste({ searchParams }: { searchParams: Promise<{ stufe?: string; meldung?: string }> }) {
  const { stufe: s, meldung } = await searchParams;
  const stufe = STUFEN.some(([k]) => k === s) ? s! : "gemerkt";
  const { supabase } = await getUser();
  const [{ data }, { data: sp }] = await Promise.all([
    supabase.from("funde").select("*").neq("status", "neu").order("gefunden_am", { ascending: false }),
    supabase.from("suchprofile").select("id, name, begriffe").order("erstellt_am"),
  ]);
  const stile = profilStile((sp ?? []) as { id: string; name: string; begriffe: string[] }[]);
  const alle = (data ?? []) as Fund[];
  const funde = alle.filter((f) => f.status === stufe);

  return (
    <>
      <h1>Merkliste</h1>
      <div className="reiter">
        {STUFEN.map(([k, label]) => (
          <Link key={k} href={`/merkliste?stufe=${k}`} className={k === stufe ? "knopf chip aktiv" : "knopf chip"}>
            {label} ({alle.filter((f) => f.status === k).length})
          </Link>
        ))}
      </div>
      {meldung && <p className="meldung" style={{ marginTop: 12 }}>{meldung}</p>}
      <section className="karte">
        <h3>Anzeige per Link hinzufügen</h3>
        <LinkImport zurueck={`/merkliste?stufe=${stufe}`} />
      </section>
      {funde.length === 0 ? <p className="leer">Hier ist noch nichts.</p> : funde.map((f) => (
        <FundKarte key={f.id} fund={f} mitNotiz profil={f.suchprofil_id ? stile.get(f.suchprofil_id) : undefined} />
      ))}
    </>
  );
}
