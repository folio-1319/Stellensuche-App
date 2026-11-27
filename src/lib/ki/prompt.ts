import type { Profil } from "../types";

export const SYSTEM = `Du bereitest deutsche Stellenanzeigen für eine persönliche Stellensuche auf.
Antworte immer auf Deutsch, sachlich und knapp. Erfinde keine Fakten über die Anzeige.
Gehalt: Wenn die Anzeige ein Gehalt nennt, übernimm es (geschaetzt = false). Sonst schätze ein
realistisches Jahresbrutto nach Tarif, Führungsebene, Branche und Region und setze geschaetzt = true.
Lücken: Nenne ehrlich, was im Profil der Person gegenüber den Anforderungen fehlt oder unklar ist.`;

export function nachschlagPrompt(p: {
  titel: string; firma: string; ort: string; gehaltAnzeige: string | null; volltext: string; profil: Profil | null;
}) {
  const profil = p.profil
    ? `Ort: ${p.profil.ort || "–"} (${p.profil.umkreis_km} km), Remote: ${p.profil.remote ? "ja" : "nein"}
Richtungen: ${p.profil.begriffe.join(", ") || "–"}
Gehaltsziel: ${p.profil.gehalt_ziel ? p.profil.gehalt_ziel.toLocaleString("de-DE") + " € / Jahr" : "–"}
Ausschlüsse: ${p.profil.ausschluesse.join(", ") || "–"}
Über die Person: ${p.profil.beschreibung || "–"}`
    : "(kein Profil hinterlegt)";

  return `<profil>
${profil}
</profil>

<stelle>
Titel: ${p.titel}
Firma: ${p.firma}
Ort: ${p.ort}
Gehalt laut Anzeige: ${p.gehaltAnzeige ?? "keine Angabe"}

${p.volltext}
</stelle>

Bereite die Stelle auf: Thema-Cluster, Beschreibung in 2 bis 3 Sätzen, Aufgaben, Anforderungen,
Benefits, Gehalt (aus der Anzeige oder als geschätzt gekennzeichnet, mit Begründung),
3 bis 6 Phrasen für eigene Unterlagen, passende Skills, ehrliche Lücken gegenüber dem Profil
und eine Einschätzung in 1 bis 2 Sätzen.`;
}
