// Radar: sucht über alle Begriffe des Profils, bewertet nach Passung,
// entfernt Duplikate und schreibt das Ergebnis in die Tabelle funde.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  sucheStellen, detailLink, gehaltAusAnzeige, gehaltJahrMax, type BaStelle,
} from "./arbeitsagentur";
import type { Fund, Suchprofil } from "./types";

export const TREFFER_PRO_LAUF = 25;

// Allgemeine Führungsbegriffe, die zusätzlich zu den Fachbegriffen Punkte geben.
const FUEHRUNG = [
  "abteilungsleit", "bereichsleit", "betriebsleit", "standortleit", "werkleit",
  "leiter technik", "leitung technik", "head of", "operations", "teamleit", "gruppenleit",
  "geschäftsführ", "director", "manager",
];

export function normalisiere(s: string) {
  return s.toLowerCase().replace(/\(m\/w\/d\)|\(w\/m\/d\)|\(m\/w\/x\)|\(all genders\)/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
}
export function dedupeKey(titel: string, firma: string) {
  return normalisiere(titel) + "|" + normalisiere(firma);
}

type Kandidat = { stelle: BaStelle; punkte: number; trefferBegriffe: Set<string> };

function bewerte(s: BaStelle, profil: Suchprofil, begriff: string): number | null {
  const text = [s.stellenangebotsTitel, s.hauptberuf, ...(s.alleBerufe ?? [])].join(" ").toLowerCase();
  const titel = s.stellenangebotsTitel.toLowerCase();

  // Ausschlüsse: Stichwort in Titel, Beruf oder Firma -> raus
  const firma = (s.firma ?? "").toLowerCase();
  for (const a of profil.ausschluesse) {
    const x = a.trim().toLowerCase();
    if (x && (text.includes(x) || firma.includes(x))) return null;
  }

  // Klar unter dem Gehaltsziel (mehr als 10 % darunter) -> raus
  const max = gehaltJahrMax(s);
  if (profil.gehalt_ziel && max && max < profil.gehalt_ziel * 0.9) return null;

  let punkte = 0;
  const woerter = begriff.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  if (titel.includes(begriff.toLowerCase())) punkte += 40;
  else punkte += 25 * (woerter.filter((w) => titel.includes(w)).length / Math.max(woerter.length, 1));
  if (text.includes(begriff.toLowerCase())) punkte += 10;
  if (FUEHRUNG.some((f) => titel.includes(f))) punkte += 15;
  if (max && profil.gehalt_ziel && max >= profil.gehalt_ziel) punkte += 10;
  if (s.arbeitszeitVollzeit) punkte += 3;
  if (s.homeofficemoeglich) punkte += profil.remote ? 8 : 2;
  if (typeof s.entfernung === "number" && profil.umkreis_km > 0)
    punkte += 10 * Math.max(0, 1 - s.entfernung / profil.umkreis_km);
  return punkte;
}

export async function aktualisiereRadar(supabase: SupabaseClient, profil: Suchprofil) {
  const begriffe = profil.begriffe.map((b) => b.trim()).filter(Boolean);
  if (begriffe.length === 0) throw new Error("Bitte im Suchprofil mindestens einen Suchbegriff eintragen.");

  // 1. Suchen: pro Begriff in der Region, bei Remote zusätzlich bundesweit
  const anfragen: Promise<{ begriff: string; liste: BaStelle[]; remote: boolean }>[] = [];
  for (const begriff of begriffe) {
    if (profil.ort.trim()) {
      anfragen.push(
        sucheStellen({ was: begriff, wo: profil.ort.trim(), umkreis: profil.umkreis_km })
          .then((liste) => ({ begriff, liste, remote: false })),
      );
    }
    if (profil.remote || !profil.ort.trim()) {
      anfragen.push(
        sucheStellen({ was: begriff }).then((liste) => ({ begriff, liste, remote: true })),
      );
    }
  }
  const ergebnisse = await Promise.allSettled(anfragen);
  const fehler = ergebnisse.filter((e) => e.status === "rejected");
  if (fehler.length === ergebnisse.length) {
    throw new Error("Die Arbeitsagentur hat auf keine Anfrage geantwortet. Bitte später erneut versuchen.");
  }

  // 2. Bewerten und innerhalb des Laufs zusammenführen
  const kandidaten = new Map<string, Kandidat>();
  for (const e of ergebnisse) {
    if (e.status !== "fulfilled") continue;
    for (const s of e.value.liste) {
      // Bundesweite Treffer nur, wenn Homeoffice möglich ist (oder kein Ort gesetzt)
      if (e.value.remote && profil.ort.trim() && !s.homeofficemoeglich) continue;
      const p = bewerte(s, profil, e.value.begriff);
      if (p === null) continue;
      const key = s.referenznummer;
      const alt = kandidaten.get(key);
      if (alt) {
        alt.trefferBegriffe.add(e.value.begriff);
        alt.punkte = Math.max(alt.punkte, p) + 5; // passt zu mehreren Begriffen
      } else {
        kandidaten.set(key, { stelle: s, punkte: p, trefferBegriffe: new Set([e.value.begriff]) });
      }
    }
  }

  // Duplikate nach Titel + Firma innerhalb des Laufs entfernen (beste behalten)
  const nachKey = new Map<string, Kandidat>();
  for (const k of kandidaten.values()) {
    const key = dedupeKey(k.stelle.stellenangebotsTitel, k.stelle.firma ?? "");
    const alt = nachKey.get(key);
    if (!alt || alt.punkte < k.punkte) nachKey.set(key, k);
  }
  const sortiert = [...nachKey.values()].sort((a, b) => b.punkte - a.punkte);

  // 3. Abgleich mit dem Bestand (alle Status, auch ausgeblendet)
  const { data: bestand, error } = await supabase
    .from("funde")
    .select("id, ref, link, dedupe_key, status, suchprofil_id");
  if (error) throw new Error(error.message);
  const alle = (bestand ?? []) as Pick<Fund, "id" | "ref" | "link" | "dedupe_key" | "status" | "suchprofil_id">[];
  const byRef = new Map(alle.filter((f) => f.ref).map((f) => [f.ref!, f]));
  const byLink = new Map(alle.filter((f) => f.link).map((f) => [f.link!, f]));
  const byKey = new Map(alle.map((f) => [f.dedupe_key, f]));

  const neue: Record<string, unknown>[] = [];
  const rangUpdates: { id: string; rang: number }[] = [];
  const gesehenNeu = new Set<string>();

  for (const k of sortiert) {
    if (neue.length >= TREFFER_PRO_LAUF) break;
    const s = k.stelle;
    const link = detailLink(s.referenznummer);
    const vorhanden =
      byRef.get(s.referenznummer) ?? byLink.get(link) ?? byKey.get(dedupeKey(s.stellenangebotsTitel, s.firma ?? ""));
    const rang = Math.round(k.punkte);
    if (vorhanden) {
      // Nie überschreiben; nur bei Status "neu" den Rang auffrischen
      if (vorhanden.status === "neu" && (vorhanden.suchprofil_id === profil.id || !vorhanden.suchprofil_id)) {
        gesehenNeu.add(vorhanden.id);
        rangUpdates.push({ id: vorhanden.id, rang });
      }
      continue;
    }
    const lok = s.stellenlokationen?.[0]?.adresse;
    neue.push({
      quelle: "arbeitsagentur",
      suchprofil_id: profil.id,
      ref: s.referenznummer,
      titel: s.stellenangebotsTitel,
      dedupe_key: dedupeKey(s.stellenangebotsTitel, s.firma ?? ""),
      firma: s.firma ?? "",
      ort: [lok?.plz, lok?.ort].filter(Boolean).join(" "),
      link,
      gehalt: gehaltAusAnzeige(s),
      gehalt_geschaetzt: false,
      rang,
      status: "neu",
      info: {
        begriffe: [...k.trefferBegriffe],
        hauptberuf: s.hauptberuf ?? null,
        entfernung_km: s.entfernung ?? null,
        homeoffice: s.homeofficemoeglich ?? false,
        vertragsdauer: s.vertragsdauer ?? null,
        externe_url: s.externeURL ?? null,
        veroeffentlicht: s.datumErsteVeroeffentlichung ?? null,
      },
    });
  }

  // 4. Alte "neu"-Treffer, die nicht mehr auftauchen, löschen
  const veraltet = alle
    .filter((f) => f.status === "neu" && (f.suchprofil_id === profil.id || !f.suchprofil_id) && !gesehenNeu.has(f.id))
    .map((f) => f.id);
  if (veraltet.length) {
    const { error: e } = await supabase.from("funde").delete().in("id", veraltet);
    if (e) throw new Error(e.message);
  }
  for (const u of rangUpdates) {
    await supabase.from("funde").update({ rang: u.rang, suchprofil_id: profil.id }).eq("id", u.id).eq("status", "neu");
  }
  if (neue.length) {
    const { error: e } = await supabase.from("funde").insert(neue);
    if (e) throw new Error(e.message);
  }

  return { neu: neue.length, behalten: rangUpdates.length, geloescht: veraltet.length, teilfehler: fehler.length };
}
