// Nachschlagewerk: Volltext sichern und (falls KI aktiv) aufbereiten.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { holeVolltext } from "./arbeitsagentur";
import { kiAktiv, werteAus } from "./ki";
import { nachschlagPrompt } from "./ki/prompt";
import type { Fund, Profil } from "./types";

/** Sichert den Volltext, falls noch nicht vorhanden. Gibt den gesicherten Text zurück. */
export async function sichereVolltext(supabase: SupabaseClient, userId: string, fundId: string, erneut = false) {
  const { data: vorhanden } = await supabase.from("nachschlag").select("volltext").eq("fund_id", fundId).maybeSingle();
  if (vorhanden?.volltext && !erneut) return vorhanden.volltext as string;
  const { data: fund } = await supabase.from("funde").select("ref, quelle").eq("id", fundId).maybeSingle();
  if (!fund?.ref || fund.quelle !== "arbeitsagentur") return vorhanden?.volltext ?? null;
  const volltext = await holeVolltext(fund.ref).catch(() => null);
  // Ist die Anzeige schon offline, bleibt der zuvor gesicherte Text erhalten.
  if (!volltext) return vorhanden?.volltext ?? null;
  await supabase.from("nachschlag").upsert({ fund_id: fundId, user_id: userId, volltext, stand: new Date().toISOString() });
  return volltext;
}

/** Bereitet eine Stelle mit KI auf. Bucht dafür ein Tageskontingent. */
export async function bereiteAuf(supabase: SupabaseClient, userId: string, fundId: string) {
  if (!kiAktiv()) return;
  const fehler = async (text: string) => {
    await supabase.from("nachschlag").update({ ki_fehler: text }).eq("fund_id", fundId);
  };
  const volltext = await sichereVolltext(supabase, userId, fundId);
  if (!volltext) return;

  const { data: frei, error: rpcFehler } = await supabase.rpc("ki_verbrauch_buchen");
  if (rpcFehler) return fehler("Kontingent konnte nicht geprüft werden: " + rpcFehler.message);
  if (!frei) return fehler("Tageslimit für KI-Auswertungen erreicht. Morgen geht es weiter.");

  const [{ data: fund }, { data: profil }] = await Promise.all([
    supabase.from("funde").select("*").eq("id", fundId).single(),
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  const f = fund as Fund;
  try {
    const r = await werteAus(
      nachschlagPrompt({ titel: f.titel, firma: f.firma, ort: f.ort, gehaltAnzeige: f.gehalt, volltext, profil: (profil as Profil) ?? null }),
    );
    await supabase.from("nachschlag").update({
      thema: r.thema,
      beschreibung: r.beschreibung,
      aufgaben: r.aufgaben,
      anforderungen: r.anforderungen,
      benefits: r.benefits,
      gehalt_einschaetzung: `${r.gehalt.wert}${r.gehalt.geschaetzt ? " (geschätzt)" : ""}. ${r.gehalt.begruendung}`,
      phrasen: r.phrasen,
      skills: r.skills,
      luecken: r.luecken,
      einschaetzung: r.einschaetzung,
      ki_ausgewertet: true,
      ki_fehler: null,
      stand: new Date().toISOString(),
    }).eq("fund_id", fundId);
    // Geschätztes Gehalt in die Merkliste übernehmen, wenn die Anzeige keins nennt
    if (!f.gehalt) {
      await supabase.from("funde").update({ gehalt: r.gehalt.wert, gehalt_geschaetzt: r.gehalt.geschaetzt }).eq("id", fundId);
    }
  } catch (e) {
    await fehler("KI-Auswertung fehlgeschlagen: " + (e instanceof Error ? e.message : String(e)));
  }
}
