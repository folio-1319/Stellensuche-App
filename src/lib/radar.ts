// Radar: sucht über alle Begriffe des Profils, bewertet nach Passung,
// entfernt Duplikate und schreibt das Ergebnis in die Tabelle funde.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  sucheStellen, detailLink, gehaltAusAnzeige, gehaltJahrMax, type BaStelle,
} from "./arbeitsagentur";
import { adzunaAktiv, sucheAdzuna, koordinaten, entfernungKm, ohneHtml, type AdzunaStelle } from "./adzuna";
import type { Fund, Suchprofil } from "./types";

/** Einheitliche Form für Treffer aus allen Quellen. */
type Stelle = {
  quelle: "arbeitsagentur" | "adzuna";
  ref: string;
  titel: string;
  firma: string;
  ort: string;
  link: string;
  berufe: string[];
  entfernung?: number;
  homeoffice: boolean;
  vollzeit: boolean;
  gehaltText: string | null;
  gehaltMax: number | null;
  gehaltGeschaetzt: boolean;
  info: Record<string, unknown>;
};

function vonBa(s: BaStelle): Stelle {
  const lok = s.stellenlokationen?.[0]?.adresse;
  return {
    quelle: "arbeitsagentur",
    ref: s.referenznummer,
    titel: s.stellenangebotsTitel,
    firma: s.firma ?? "",
    ort: [lok?.plz, lok?.ort].filter(Boolean).join(" "),
    link: detailLink(s.referenznummer),
    berufe: [s.hauptberuf ?? "", ...(s.alleBerufe ?? [])],
    entfernung: s.entfernung,
    homeoffice: !!s.homeofficemoeglich,
    vollzeit: !!s.arbeitszeitVollzeit,
    gehaltText: gehaltAusAnzeige(s),
    gehaltMax: gehaltJahrMax(s),
    gehaltGeschaetzt: false,
    info: {
      hauptberuf: s.hauptberuf ?? null,
      vertragsdauer: s.vertragsdauer ?? null,
      externe_url: s.externeURL ?? null,
      veroeffentlicht: s.datumErsteVeroeffentlichung ?? null,
    },
  };
}

function vonAdzuna(a: AdzunaStelle, mitte: { lat: number; lon: number } | null): Stelle {
  const beschreibung = ohneHtml(a.description ?? "");
  const geschaetzt = String(a.salary_is_predicted ?? "0") === "1";
  const f = (n: number) => Math.round(n).toLocaleString("de-DE") + " €";
  const gehaltText = a.salary_min && a.salary_max && Math.round(a.salary_min) !== Math.round(a.salary_max)
    ? `${f(a.salary_min)} – ${f(a.salary_max)} / Jahr`
    : a.salary_max || a.salary_min ? `${f((a.salary_max || a.salary_min)!)} / Jahr` : null;
  return {
    quelle: "adzuna",
    ref: String(a.id),
    titel: ohneHtml(a.title),
    firma: a.company?.display_name ?? "",
    ort: a.location?.display_name ?? "",
    link: a.redirect_url,
    berufe: [a.category?.label ?? ""],
    entfernung: mitte && typeof a.latitude === "number" && typeof a.longitude === "number"
      ? entfernungKm(mitte, { lat: a.latitude, lon: a.longitude }) : undefined,
    homeoffice: /home.?office|remote|mobiles arbeiten/i.test(a.title + " " + beschreibung),
    vollzeit: a.contract_time === "full_time",
    gehaltText,
    gehaltMax: a.salary_max ?? a.salary_min ?? null,
    gehaltGeschaetzt: geschaetzt,
    info: { beschreibung: beschreibung.slice(0, 1500), veroeffentlicht: a.created ?? null, portal: "Adzuna" },
  };
}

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

type Kandidat = { stelle: Stelle; punkte: number; trefferBegriffe: Set<string> };

function bewerte(s: Stelle, profil: Suchprofil, begriff: string): number | null {
  const text = [s.titel, ...s.berufe].join(" ").toLowerCase();
  const titel = s.titel.toLowerCase();

  // Ausschlüsse: Stichwort in Titel, Beruf oder Firma -> raus
  const firma = s.firma.toLowerCase();
  for (const a of profil.ausschluesse) {
    const x = a.trim().toLowerCase();
    if (x && (text.includes(x) || firma.includes(x))) return null;
  }

  // Klar unter dem Gehaltsziel (mehr als 10 % darunter) -> raus
  const max = s.gehaltGeschaetzt ? null : s.gehaltMax;
  if (profil.gehalt_ziel && max && max < profil.gehalt_ziel * 0.9) return null;

  let punkte = 0;
  const woerter = begriff.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  if (titel.includes(begriff.toLowerCase())) punkte += 40;
  else punkte += 25 * (woerter.filter((w) => titel.includes(w)).length / Math.max(woerter.length, 1));
  if (text.includes(begriff.toLowerCase())) punkte += 10;
  if (FUEHRUNG.some((f) => titel.includes(f))) punkte += 15;
  if (max && profil.gehalt_ziel && max >= profil.gehalt_ziel) punkte += 10;
  if (s.vollzeit) punkte += 3;
  if (s.homeoffice) punkte += profil.remote ? 8 : 2;
  if (typeof s.entfernung === "number" && profil.umkreis_km > 0)
    punkte += 10 * Math.max(0, 1 - s.entfernung / profil.umkreis_km);
  return punkte;
}

export async function aktualisiereRadar(supabase: SupabaseClient, profil: Suchprofil) {
  const begriffe = profil.begriffe.map((b) => b.trim()).filter(Boolean);
  if (begriffe.length === 0) throw new Error("Bitte im Suchprofil mindestens einen Suchbegriff eintragen.");

  // 1. Suchen: pro Begriff in der Region, bei Remote zusätzlich bundesweit; Arbeitsagentur und Adzuna
  const ort = profil.ort.trim();
  const mitAdzuna = adzunaAktiv();
  const mitte = mitAdzuna && ort ? await koordinaten(ort) : null;
  const anfragen: Promise<{ begriff: string; liste: Stelle[]; remote: boolean }>[] = [];
  const dazu = (begriff: string, remote: boolean) => {
    const wo = remote ? undefined : ort;
    anfragen.push(
      sucheStellen({ was: begriff, wo, umkreis: profil.umkreis_km }).then((l) => ({ begriff, remote, liste: l.map(vonBa) })),
    );
    if (mitAdzuna) {
      anfragen.push(
        sucheAdzuna({ was: begriff, wo, umkreis: profil.umkreis_km }).then((l) => ({ begriff, remote, liste: l.map((a) => vonAdzuna(a, mitte)) })),
      );
    }
  };
  for (const begriff of begriffe) {
    if (ort) dazu(begriff, false);
    if (profil.remote || !ort) dazu(begriff, true);
  }
  const ergebnisse = await Promise.allSettled(anfragen);
  const fehler = ergebnisse.filter((e) => e.status === "rejected");
  for (const f of fehler) console.error("[radar]", (f as PromiseRejectedResult).reason);
  if (fehler.length === ergebnisse.length) {
    throw new Error("Die Jobbörsen haben auf keine Anfrage geantwortet. Bitte später erneut versuchen.");
  }

  // 2. Bewerten und innerhalb des Laufs zusammenführen
  const kandidaten = new Map<string, Kandidat>();
  for (const e of ergebnisse) {
    if (e.status !== "fulfilled") continue;
    for (const s of e.value.liste) {
      // Bundesweite Treffer nur, wenn Homeoffice möglich ist (oder kein Ort gesetzt)
      if (e.value.remote && ort && !s.homeoffice) continue;
      const p = bewerte(s, profil, e.value.begriff);
      if (p === null) continue;
      const key = s.quelle + ":" + s.ref;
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
    const key = dedupeKey(k.stelle.titel, k.stelle.firma);
    const alt = nachKey.get(key);
    // Bei Gleichstand die Arbeitsagentur bevorzugen (Volltext direkt verfügbar)
    if (!alt || alt.punkte < k.punkte || (alt.punkte === k.punkte && k.stelle.quelle === "arbeitsagentur")) nachKey.set(key, k);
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
    const vorhanden = byRef.get(s.ref) ?? byLink.get(s.link) ?? byKey.get(dedupeKey(s.titel, s.firma));
    const rang = Math.round(k.punkte);
    if (vorhanden) {
      // Nie überschreiben; nur bei Status "neu" den Rang auffrischen
      if (vorhanden.status === "neu" && (vorhanden.suchprofil_id === profil.id || !vorhanden.suchprofil_id)) {
        gesehenNeu.add(vorhanden.id);
        rangUpdates.push({ id: vorhanden.id, rang });
      }
      continue;
    }
    neue.push({
      quelle: s.quelle,
      suchprofil_id: profil.id,
      ref: s.ref,
      titel: s.titel,
      dedupe_key: dedupeKey(s.titel, s.firma),
      firma: s.firma,
      ort: s.ort,
      link: s.link,
      gehalt: s.gehaltText,
      gehalt_geschaetzt: s.gehaltGeschaetzt,
      rang,
      status: "neu",
      info: {
        begriffe: [...k.trefferBegriffe],
        entfernung_km: s.entfernung ?? null,
        homeoffice: s.homeoffice,
        ...s.info,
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
