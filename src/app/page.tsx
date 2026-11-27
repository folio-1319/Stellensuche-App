import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { radarAktualisieren } from "./actions";
import { Knopf } from "@/components/Knopf";
import { FundKarte } from "@/components/FundKarte";
import type { Fund } from "@/lib/types";

export default async function Radar({ searchParams }: { searchParams: Promise<{ meldung?: string }> }) {
  const { meldung } = await searchParams;
  const { supabase, user } = await getUser();
  const { data: profil } = await supabase.from("profiles").select("begriffe, ort, umkreis_km").eq("user_id", user!.id).maybeSingle();
  const { data } = await supabase.from("funde").select("*").eq("status", "neu").order("rang", { ascending: false });
  const funde = (data ?? []) as Fund[];

  return (
    <>
      <div className="titelzeile">
        <h1>Radar</h1>
        <form action={radarAktualisieren}>
          <Knopf laeuft="Sucht…" className="primaer">Aktualisieren</Knopf>
        </form>
      </div>
      {!profil?.begriffe?.length ? (
        <p className="hinweis">Noch kein Suchprofil. <Link href="/profil">Jetzt Profil anlegen</Link>, dann hier auf „Aktualisieren“ klicken.</p>
      ) : (
        <p className="meta">Suche nach {profil.begriffe.join(", ")}{profil.ort ? ` rund um ${profil.ort} (${profil.umkreis_km} km)` : " bundesweit"}.</p>
      )}
      {meldung && <p className="meldung">{meldung}</p>}
      {funde.length === 0 ? (
        <p className="leer">Keine neuen Treffer. Gemerkte und ausgeblendete Stellen findest du in der Merkliste.</p>
      ) : (
        funde.map((f) => <FundKarte key={f.id} fund={f} />)
      )}
    </>
  );
}
