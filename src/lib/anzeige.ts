// Einzelne Stellenanzeige von einer beliebigen Jobseite übernehmen (Link-Import).
// Liest Überschrift und Beschreibung aus den strukturierten Daten der Seite
// (schema.org JobPosting), sonst aus Meta-Tags bzw. dem sichtbaren Text.
import "server-only";

export type Anzeige = {
  titel: string;
  firma: string;
  ort: string;
  beschreibung: string;
  gehalt: string | null;
  quelle: string; // Hostname, z. B. stepstone.de
};

const PRIVAT = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?)/i;

export function pruefeUrl(roh: string): URL {
  let url: URL;
  try {
    url = new URL(roh.trim());
  } catch {
    throw new Error("Das ist kein gültiger Link.");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("Nur http- und https-Links sind erlaubt.");
  if (PRIVAT.test(url.hostname)) throw new Error("Dieser Link ist nicht erlaubt.");
  return url;
}

function entities(s: string) {
  return s
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

export function htmlZuText(html: string) {
  return entities(
    html
      .replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*/g, "\n\n")
    .trim();
}

function meta(html: string, name: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`, "i");
  return entities((html.match(re) ?? html.match(re2))?.[1] ?? "").trim();
}

type JobPosting = {
  "@type"?: string | string[];
  title?: string;
  description?: string;
  hiringOrganization?: { name?: string } | string;
  jobLocation?: { address?: { addressLocality?: string; postalCode?: string } } | { address?: { addressLocality?: string } }[];
  baseSalary?: { currency?: string; value?: { minValue?: number; maxValue?: number; value?: number; unitText?: string } };
};

function findeJobPosting(html: string): JobPosting | null {
  const bloecke = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const b of bloecke) {
    try {
      const json = JSON.parse(b[1].trim());
      const kandidaten: unknown[] = Array.isArray(json) ? json : json["@graph"] ? json["@graph"] : [json];
      for (const k of kandidaten) {
        const t = (k as JobPosting)["@type"];
        if (t === "JobPosting" || (Array.isArray(t) && t.includes("JobPosting"))) return k as JobPosting;
      }
    } catch {
      // ungültiges JSON-LD überspringen
    }
  }
  return null;
}

function gehaltText(jp: JobPosting): string | null {
  const v = jp.baseSalary?.value;
  if (!v) return null;
  const f = (n: number) => n.toLocaleString("de-DE") + " €";
  const einheit = v.unitText === "MONTH" ? " / Monat" : v.unitText === "HOUR" ? " / Std." : " / Jahr";
  if (v.minValue && v.maxValue && v.minValue !== v.maxValue) return `${f(v.minValue)} – ${f(v.maxValue)}${einheit}`;
  const w = v.value ?? v.minValue ?? v.maxValue;
  return w ? f(w) + einheit : null;
}

export async function holeAnzeige(link: string): Promise<Anzeige> {
  const url = pruefeUrl(link);
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Accept-Language": "de-DE,de;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Die Seite antwortete mit HTTP ${res.status}. Manche Portale sperren automatische Abrufe.`);
  const html = (await res.text()).slice(0, 3_000_000);
  const quelle = url.hostname.replace(/^www\./, "");

  const jp = findeJobPosting(html);
  if (jp?.title) {
    const org = typeof jp.hiringOrganization === "string" ? jp.hiringOrganization : jp.hiringOrganization?.name;
    const loc = Array.isArray(jp.jobLocation) ? jp.jobLocation[0] : jp.jobLocation;
    const adr = loc?.address as { addressLocality?: string; postalCode?: string } | undefined;
    return {
      titel: entities(jp.title).trim(),
      firma: entities(org ?? "").trim(),
      ort: [adr?.postalCode, adr?.addressLocality].filter(Boolean).join(" "),
      beschreibung: htmlZuText(entities(jp.description ?? "")).slice(0, 40000),
      gehalt: gehaltText(jp),
      quelle,
    };
  }

  const titel = meta(html, "og:title") || entities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html.match(/<body[\s\S]*<\/body>/i)?.[0] ?? html;
  return {
    titel: titel || "Stellenanzeige",
    firma: "",
    ort: "",
    beschreibung: (htmlZuText(main) || meta(html, "og:description")).slice(0, 40000),
    gehalt: null,
    quelle,
  };
}
