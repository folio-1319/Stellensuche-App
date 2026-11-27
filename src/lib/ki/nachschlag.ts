import { z } from "zod";
import type { Suchprofil } from "../types";

export const NachschlagSchema = z.object({
  thema: z.string().describe("Thema-Cluster in 1 bis 4 Wörtern"),
  beschreibung: z.string().describe("Worum es in der Stelle geht, 2 bis 3 Sätze"),
  aufgaben: z.array(z.string()),
  anforderungen: z.array(z.string()),
  benefits: z.array(z.string()),
  gehalt: z.object({
    wert: z.string().describe("z. B. '85.000 – 95.000 € / Jahr'"),
    geschaetzt: z.boolean().describe("true, wenn nicht aus der Anzeige, sondern geschätzt"),
    begruendung: z.string().describe("Tarif, Ebene, Region, Branche"),
  }),
  phrasen: z.array(z.string()).describe("3 bis 6 Formulierungen für eigene Unterlagen"),
  skills: z.array(z.string()),
  luecken: z.array(z.string()).describe("ehrliche Lücken gegenüber Person und Unterlagen"),
  einschaetzung: z.string().describe("Einschätzung in 1 bis 2 Sätzen"),
});
export type Nachschlag = z.infer<typeof NachschlagSchema>;

export const NACHSCHLAG_SYSTEM = `Du bereitest deutsche Stellenanzeigen für eine persönliche Stellensuche auf.
Antworte auf Deutsch, sachlich und knapp. Erfinde keine Fakten über die Anzeige.
Gehalt: Nennt die Anzeige eins, übernimm es (geschaetzt = false). Sonst schätze ein realistisches
Jahresbrutto nach Tarif, Führungsebene, Branche und Region und setze geschaetzt = true.
Lücken: Nenne ehrlich, was der Person laut Unterlagen gegenüber den Anforderungen fehlt oder unklar ist.`;

export function nachschlagPrompt(p: {
  titel: string; firma: string; ort: string; gehaltAnzeige: string | null; volltext: string;
  suchprofil: Suchprofil | null; ueberMich: string; unterlagen: string;
}) {
  const sp = p.suchprofil
    ? `Karriereweg: ${p.suchprofil.name}. ${p.suchprofil.beschreibung}
Suchbegriffe: ${p.suchprofil.begriffe.join(", ")}
Gehaltsziel: ${p.suchprofil.gehalt_ziel ? p.suchprofil.gehalt_ziel.toLocaleString("de-DE") + " € / Jahr" : "–"}`
    : "(kein Suchprofil zugeordnet)";
  return `<person>
${p.ueberMich || "(keine Zusammenfassung)"}
${sp}
</person>

<unterlagen>
${p.unterlagen || "(keine Unterlagen)"}
</unterlagen>

<stelle>
Titel: ${p.titel}
Firma: ${p.firma}
Ort: ${p.ort}
Gehalt laut Anzeige: ${p.gehaltAnzeige ?? "keine Angabe"}

${p.volltext}
</stelle>

Bereite die Stelle auf: Thema-Cluster, Beschreibung, Aufgaben, Anforderungen, Benefits, Gehalt
(aus der Anzeige oder als geschätzt gekennzeichnet, mit Begründung), 3 bis 6 Phrasen für eigene
Unterlagen, passende Skills, ehrliche Lücken und eine Einschätzung in 1 bis 2 Sätzen.`;
}
