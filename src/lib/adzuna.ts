// Adzuna: Jobsuchmaschine, die Anzeigen vieler Jobportale und Firmenseiten bündelt.
// Offizielle Schnittstelle, kostenloser Schlüssel unter https://developer.adzuna.com
// (ADZUNA_APP_ID und ADZUNA_APP_KEY als Umgebungsvariablen). Ohne Schlüssel wird Adzuna übersprungen.
import "server-only";

export type AdzunaStelle = {
  id: string;
  title: string;
  description?: string;
  created?: string;
  redirect_url: string;
  company?: { display_name?: string };
  location?: { display_name?: string; area?: string[] };
  latitude?: number;
  longitude?: number;
  salary_min?: number;
  salary_max?: number;
  salary_is_predicted?: string | number;
  contract_time?: string;
  contract_type?: string;
  category?: { label?: string };
};

export function adzunaAktiv() {
  return !!(process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim());
}

export async function sucheAdzuna(p: { was: string; wo?: string; umkreis?: number }): Promise<AdzunaStelle[]> {
  const q = new URLSearchParams({
    app_id: process.env.ADZUNA_APP_ID!.trim(),
    app_key: process.env.ADZUNA_APP_KEY!.trim(),
    results_per_page: "50",
    what: p.was,
    max_days_old: "60",
    "content-type": "application/json",
  });
  if (p.wo) {
    q.set("where", p.wo);
    q.set("distance", String(p.umkreis ?? 50));
  }
  const res = await fetch(`https://api.adzuna.com/v1/api/jobs/de/search/1?${q}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Adzuna-Suche fehlgeschlagen (HTTP ${res.status})`);
  const json = (await res.json()) as { results?: AdzunaStelle[] };
  return json.results ?? [];
}

export const ohneHtml = (s: string) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Ort -> Koordinaten (OpenStreetMap Nominatim), um Entfernungen zu berechnen. Einmal pro Lauf. */
export async function koordinaten(ort: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const q = new URLSearchParams({ q: ort, countrycodes: "de", format: "json", limit: "1" });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, {
      headers: { "User-Agent": "Stellenradar/1.0", "Accept-Language": "de" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { lat: string; lon: string }[];
    return j[0] ? { lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon) } : null;
  } catch {
    return null;
  }
}

export function entfernungKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = (x: number) => (x * Math.PI) / 180;
  const d = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(d)));
}
