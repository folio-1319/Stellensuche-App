import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { SuchprofilFormular } from "@/components/SuchprofilFormular";
import { suchprofilLoeschen } from "@/app/actions";
import { Knopf } from "@/components/Knopf";
import type { Suchprofil } from "@/lib/types";

export default async function ProfilBearbeiten({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "neu") {
    return (
      <section className="karte">
        <h1>Neues Suchprofil</h1>
        <SuchprofilFormular />
      </section>
    );
  }
  const { supabase } = await getUser();
  const { data } = await supabase.from("suchprofile").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as Suchprofil;
  return (
    <section className="karte">
      <div className="titelzeile">
        <h1>{p.name}</h1>
        <form action={suchprofilLoeschen}>
          <input type="hidden" name="id" value={p.id} />
          <Knopf laeuft="Löscht…" className="geist gefahr">Löschen</Knopf>
        </form>
      </div>
      {p.begruendung && <p className="meta">Warum es passt: {p.begruendung}</p>}
      <SuchprofilFormular p={p} />
    </section>
  );
}
