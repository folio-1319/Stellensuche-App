import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { FundKarte } from "@/components/FundKarte";
import type { Fund } from "@/lib/types";

const STUFEN = [
  ["gemerkt", "Gemerkt"], ["interessant", "Interessant"], ["beworben", "Beworben"], ["ausgeblendet", "Ausgeblendet"],
] as const;

export default async function Merkliste({ searchParams }: { searchParams: Promise<{ stufe?: string }> }) {
  const { stufe: s } = await searchParams;
  const stufe = STUFEN.some(([k]) => k === s) ? s! : "gemerkt";
  const { supabase } = await getUser();
  const { data } = await supabase.from("funde").select("*").neq("status", "neu").order("gefunden_am", { ascending: false });
  const alle = (data ?? []) as Fund[];
  const funde = alle.filter((f) => f.status === stufe);

  return (
    <>
      <h1>Merkliste</h1>
      <div className="reiter">
        {STUFEN.map(([k, label]) => (
          <Link key={k} href={`/merkliste?stufe=${k}`} className={k === stufe ? "chip aktiv" : "chip"}>
            {label} ({alle.filter((f) => f.status === k).length})
          </Link>
        ))}
      </div>
      {funde.length === 0 ? <p className="leer">Hier ist noch nichts.</p> : funde.map((f) => <FundKarte key={f.id} fund={f} mitNotiz />)}
    </>
  );
}
