// Zugriff auf die öffentliche Jobsuche-Schnittstelle der Bundesagentur für Arbeit.
// Stand 27.11.2026 live geprüft: Suche nur noch unter /pc/v6/jobs (v4 antwortet 403),
// Detailseite weiterhin unter /pc/v4/jobdetails/{Base64(Referenznummer)}.
// Läuft nur auf dem Server.
import "server-only";

const BASIS = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service";
const HEADER = { "X-API-Key": "jobboerse-jobsuche", Accept: "application/json" };

export type BaStelle = {
  referenznummer: string;
  stellenangebotsTitel: string;
  firma?: string;
  hauptberuf?: string;
  alleBerufe?: string[];
  stellenlokationen?: { adresse?: { plz?: string; ort?: string; region?: string } }[];
  entfernung?: number;
  externeURL?: string;
  homeofficemoeglich?: boolean;
  homeofficetyp?: string | null;
  verguetungsangabe?: string;
  artDerVerguetung?: string;
  gehaltsspanneVon?: number;
  gehaltsspanneBis?: number;
  festgehalt?: number;
  vertragsdauer?: string;
  arbeitszeitVollzeit?: boolean;
  datumErsteVeroeffentlichung?: string;
};

export type SuchParameter = {
  was: string;
  wo?: string;
  umkreis?: number;
  size?: number;
  page?: number;
};

export async function sucheStellen(p: SuchParameter): Promise<BaStelle[]> {
  const q = new URLSearchParams({
    was: p.was,
    size: String(p.size ?? 50),
    page: String(p.page ?? 1),
    angebotsart: "1", // Arbeit (keine Ausbildung, kein Praktikum)
    zeitarbeit: "false",
    veroeffentlichtseit: "60",
  });
  if (p.wo) {
    q.set("wo", p.wo);
    q.set("umkreis", String(p.umkreis ?? 50));
  }

  const res = await fetch(`${BASIS}/pc/v6/jobs?${q}`, { headers: HEADER, cache: "no-store" });
  if (!res.ok) throw new Error(`Arbeitsagentur-Suche fehlgeschlagen (HTTP ${res.status})`);
  const json = (await res.json()) as { ergebnisliste?: BaStelle[] };
  return json.ergebnisliste ?? [];
}

export async function holeVolltext(referenznummer: string): Promise<string | null> {
  const code = Buffer.from(referenznummer, "utf8").toString("base64");
  const res = await fetch(`${BASIS}/pc/v4/jobdetails/${code}`, { headers: HEADER, cache: "no-store" });
  if (!res.ok) return null;
  const json = (await res.json()) as { stellenangebotsBeschreibung?: string };
  return json.stellenangebotsBeschreibung?.trim() || null;
}

export function detailLink(referenznummer: string) {
  return `https://www.arbeitsagentur.de/jobsuche/jobdetail/${encodeURIComponent(referenznummer)}`;
}

export function gehaltAusAnzeige(s: BaStelle): string | null {
  const f = (n: number) => n.toLocaleString("de-DE") + " €";
  const einheit = s.verguetungsangabe === "MONATSGEHALT" ? " / Monat" : s.verguetungsangabe === "STUNDENLOHN" ? " / Std." : " / Jahr";
  if (s.festgehalt) return f(s.festgehalt) + einheit;
  if (s.gehaltsspanneVon && s.gehaltsspanneBis && s.gehaltsspanneVon !== s.gehaltsspanneBis)
    return `${f(s.gehaltsspanneVon)} – ${f(s.gehaltsspanneBis)}${einheit}`;
  if (s.gehaltsspanneVon) return f(s.gehaltsspanneVon) + einheit;
  return null;
}

/** Obere Gehaltsgrenze als Jahreswert, falls die Anzeige eine nennt. */
export function gehaltJahrMax(s: BaStelle): number | null {
  const wert = s.festgehalt ?? s.gehaltsspanneBis ?? s.gehaltsspanneVon;
  if (!wert) return null;
  if (s.verguetungsangabe === "MONATSGEHALT") return wert * 12;
  if (s.verguetungsangabe === "STUNDENLOHN") return wert * 40 * 52;
  return wert;
}
