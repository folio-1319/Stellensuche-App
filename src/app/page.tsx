import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { radarAktualisieren } from "./actions";
import { Knopf } from "@/components/Knopf";
import { FundKarte } from "@/components/FundKarte";
import { PortalLinks } from "@/components/PortalLinks";
import { LinkImport } from "@/components/LinkImport";
import type { Fund, Suchprofil } from "@/lib/types";

export default async function Radar({ searchParams }: { searchParams: Promise<{ meldung?: string; profil?: string }> }) {
  const { meldung, profil: profilParam } = await searchParams;
  const { supabase } = await getUser();
  const [{ data: sp }, { data: fundeRoh }] = await Promise.all([
    supabase.from("suchprofile").select("*").order("erstellt_am"),
    supabase.from("funde").select("*").eq("status", "neu").order("rang", { ascending: false }),
  ]);
  const profile = (sp ?? []) as Suchprofil[];
  const aktiv = profile.find((p) => p.id === profilParam) ?? null;
  const auswahl = aktiv?.id ?? "alle";
  const namen = new Map(profile.map((p) => [p.id, p.name]));
  const funde = ((fundeRoh ?? []) as Fund[]).filter((f) => !aktiv || f.suchprofil_id === aktiv.id);

  if (!profile.length) redirect("/start");

  return (
    <>
      <div className="titelzeile">
        <h1>Deine Stellen</h1>
        <form action={radarAktualisieren}>
          <input type="hidden" name="suchprofil" value={auswahl} />
          <Knopf laeuft="Sucht…" className="primaer">{aktiv ? "Aktualisieren" : "Alle aktualisieren"}</Knopf>
        </form>
      </div>
      <div className="reiter">
        <Link href="/" className={!aktiv ? "knopf chip aktiv" : "knopf chip"}>Alle Wege</Link>
        {profile.map((p) => (
          <Link key={p.id} href={`/?profil=${p.id}`} className={aktiv?.id === p.id ? "knopf chip aktiv" : "knopf chip"}>
            {p.name}{!p.aktiv ? " (pausiert)" : ""}
          </Link>
        ))}
      </div>
      {meldung && <p className="meldung" style={{ marginTop: 12 }}>{meldung}</p>}

      <details className="mehr">
        <summary>Mehr Möglichkeiten: andere Jobportale und Anzeigen per Link</summary>
        {aktiv ? (
          <>
            <p className="meta">{aktiv.beschreibung || "Suche nach " + aktiv.begriffe.join(", ")}{aktiv.ort ? ` · rund um ${aktiv.ort} (${aktiv.umkreis_km} km)` : " · bundesweit"}</p>
            <PortalLinks begriffe={aktiv.begriffe} ort={aktiv.ort} umkreis={aktiv.umkreis_km} />
          </>
        ) : (
          <p className="meta">Wähle oben einen Karriereweg, um Such-Links zu StepStone, Indeed, LinkedIn und XING zu bekommen.</p>
        )}
        <h3>Anzeige von einem anderen Portal übernehmen</h3>
        <LinkImport suchprofil={aktiv?.id} zurueck={aktiv ? `/?profil=${aktiv.id}` : "/"} />
      </details>

      {funde.length === 0 ? (
        <p className="leer">Noch keine neuen Stellen. Klick oben auf „Aktualisieren“, dann sucht die App für dich.</p>
      ) : (
        funde.map((f) => <FundKarte key={f.id} fund={f} profilName={!aktiv && f.suchprofil_id ? namen.get(f.suchprofil_id) : undefined} />)
      )}
    </>
  );
}
