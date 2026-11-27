// Hochgeladene Unterlagen: Text erkennen und für die KI bereitstellen.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_BYTES = 10 * 1024 * 1024;

export async function erkenneText(datei: File): Promise<string | null> {
  const name = datei.name.toLowerCase();
  const daten = new Uint8Array(await datei.arrayBuffer());
  try {
    if (name.endsWith(".pdf") || datei.type === "application/pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(daten);
      const { text } = await extractText(pdf, { mergePages: true });
      return aufraeumen(text);
    }
    if (name.endsWith(".docx")) {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(daten) });
      return aufraeumen(value);
    }
    if (name.endsWith(".txt") || name.endsWith(".md") || datei.type.startsWith("text/")) {
      return aufraeumen(new TextDecoder().decode(daten));
    }
  } catch {
    return null;
  }
  return null;
}

function aufraeumen(t: string) {
  const s = t.replace(/\u0000/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return s || null;
}

/** Alle Unterlagen einer Person als Text-Block für die KI (gekürzt). */
export async function unterlagenText(supabase: SupabaseClient, maxZeichen = 30000) {
  const { data } = await supabase
    .from("dokumente")
    .select("art, dateiname, text")
    .not("text", "is", null)
    .order("art")
    .order("hochgeladen_am");
  const teile: string[] = [];
  let rest = maxZeichen;
  // Lebenslauf zuerst
  const sortiert = (data ?? []).sort((a, b) => (a.art === "lebenslauf" ? -1 : 0) - (b.art === "lebenslauf" ? -1 : 0));
  for (const d of sortiert) {
    if (rest <= 0) break;
    const text = String(d.text).slice(0, rest);
    rest -= text.length;
    teile.push(`<dokument art="${d.art}" name="${String(d.dateiname).replace(/"/g, "")}">\n${text}\n</dokument>`);
  }
  return teile.join("\n\n");
}
