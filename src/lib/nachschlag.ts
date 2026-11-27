// Nachschlagewerk: Volltext sichern und (falls KI aktiv) aufbereiten.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { holeVolltext } from "./arbeitsagentur";
import { kiAktiv, frage, kontingentBuchen } from "./ki";
import { NachschlagSchema, NACHSCHLAG_SYSTEM, nachschlagPrompt } from "./ki/nachschlag";
import { unterlagenText } from "./unterlagen";
import type { Fund, Suchprofil } from "./types";

/** Sichert den Volltext, falls noch nicht vorhanden. Gibt den gesicherten Text zurück. */
export async function sichereVolltext(supabase: SupabaseClient, userId: string, fundId: string, erneut = false) {
  const { data: vorhanden } = await supabase.from("nachschlag").select("volltext").eq("fund_id", fundId).maybeSingle();
  if (vorhanden?.volltext && !erneut) return vorhanden.volltext as string;
  const { data: fund } = await supabase.from("funde").select("ref, quelle, link, info").eq("id", fundId).maybeSingle();
  if (!fund) return null;
  let volltext: string | null = null;
  if (fund.quelle === "arbeitsagentur" && fund.ref) {
    volltext = await holeVolltext(fund.ref).catch(() => null);
  } else if (fund.link) {
    const { holeAnzeige } = await import("./anzeige");
    volltext = (await holeAnzeige(fund.link).catch(() => null))?.beschreibung ?? null;
  }
  // Notlösung: Kurzbeschreibung aus der Suche (z. B. Adzuna), wenn die Anzeigenseite nichts hergibt.
  const kurz = (fund.info as { beschreibung?: string } | null)?.beschreibung;
  if (!volltext && kurz && !vorhanden?.volltext) volltext = kurz;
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

  const sperre = await kontingentBuchen(supabase);
  if (sperre) return fehler(sperre);

  const { data: fund } = await supabase.from("funde").select("*").eq("id", fundId).single();
  const f = fund as Fund;
  const [{ data: sp }, { data: person }, unterlagen] = await Promise.all([
    f.suchprofil_id
      ? supabase.from("suchprofile").select("*").eq("id", f.suchprofil_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("profiles").select("ueber_mich").eq("user_id", userId).maybeSingle(),
    unterlagenText(supabase, 15000),
  ]);
  try {
    const r = await frage(
      NACHSCHLAG_SYSTEM,
      nachschlagPrompt({
        titel: f.titel, firma: f.firma, ort: f.ort, gehaltAnzeige: f.gehalt, volltext,
        suchprofil: (sp as Suchprofil) ?? null, ueberMich: person?.ueber_mich ?? "", unterlagen,
      }),
      NachschlagSchema,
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
    if (!f.gehalt) {
      await supabase.from("funde").update({ gehalt: r.gehalt.wert, gehalt_geschaetzt: r.gehalt.geschaetzt }).eq("id", fundId);
    }
  } catch (e) {
    await fehler("KI-Auswertung fehlgeschlagen: " + (e instanceof Error ? e.message : String(e)));
  }
}
