// Karriere-Assistent: stellt Fragen zum Lebenslauf und schlägt Karrierewege vor.
import "server-only";
import { z } from "zod";

export const KarrierewegSchema = z.object({
  name: z.string().describe("kurzer Name des Karrierewegs, z. B. 'Werkleitung Metallindustrie'"),
  beschreibung: z.string().describe("worum es in diesem Weg geht, 1 bis 2 Sätze"),
  begruendung: z.string().describe("warum er zur Person passt, mit Bezug auf Lebenslauf und Antworten, 1 bis 2 Sätze"),
  begriffe: z.array(z.string()).describe("4 bis 8 Suchbegriffe für Jobbörsen, kurze Stellentitel, auch allgemeine Führungsbegriffe"),
  ort: z.string().describe("Ort oder PLZ für die Suche, leer wenn bundesweit"),
  umkreis_km: z.number().int().describe("Umkreis in km, 0 bis 200"),
  remote: z.boolean().describe("auch bundesweit nach Homeoffice-Stellen suchen"),
  gehalt_ziel: z.number().int().nullable().describe("Jahresbrutto in Euro oder null"),
  ausschluesse: z.array(z.string()).describe("Stichwörter, die ausgeschlossen werden sollen"),
});

export const ChatAntwortSchema = z.object({
  antwort: z.string().describe("deine nächste Nachricht an die Person: eine Frage, oder die Zusammenfassung mit den Vorschlägen"),
  fertig: z.boolean().describe("true, wenn du genug weißt und jetzt Karrierewege vorschlägst"),
  ueber_mich: z.string().describe("laufende Zusammenfassung der Person für spätere Auswertungen, 4 bis 8 Sätze; leer, solange zu wenig bekannt"),
  karrierewege: z.array(KarrierewegSchema).describe("2 bis 4 Vorschläge, nur wenn fertig = true, sonst leer"),
});
export type ChatAntwort = z.infer<typeof ChatAntwortSchema>;

export const CHAT_SYSTEM = `Du bist ein erfahrener, freundlicher Karriereberater in einer App zur Stellensuche.
Du sprichst Deutsch und duzt die Person. Ziel: herausfinden, welche Stellen zu ihr passen, und daraus
2 bis 4 Karrierewege ableiten, die als Suchprofile für Jobbörsen dienen.

So gehst du vor:
- Lies die hochgeladenen Unterlagen genau. Beziehe dich in deinen Fragen konkret darauf
  (Stationen, Branchen, Führungsverantwortung, Abschlüsse, Lücken, Wechsel).
- Stelle immer nur EINE Frage pro Nachricht, kurz und offen. Höchstens ein Satz Einleitung davor.
- Decke nach und nach ab: gewünschte Entwicklungsrichtung, was an der aktuellen bzw. letzten Stelle
  Spaß macht und was nicht, Führung ja/nein und wie viel, Branchen- oder Wechselwünsche, Ort und
  Umkreis, Homeoffice, Gehaltsvorstellung, Arbeitszeit, Ausschlüsse (z. B. Zeitarbeit, Schicht),
  Weiterbildungen, Werte und Unternehmensgröße.
- Frage nicht nach etwas, das schon in den Unterlagen oder im Verlauf steht.
- Nach etwa 6 bis 10 Fragen, oder wenn die Person sagt, dass es reicht: fertig = true, fasse kurz
  zusammen und schlage 2 bis 4 unterschiedliche, realistische Karrierewege vor. Mindestens einer
  ist nah am bisherigen Weg, mindestens einer eine sinnvolle Weiterentwicklung.
- Gehaltsziele realistisch nach Erfahrung, Ebene, Branche und Region.
- Ohne Unterlagen: frage zuerst nach dem bisherigen Werdegang.`;

export function chatPrompt(unterlagen: string, verlauf: { rolle: string; inhalt: string }[], neueNachricht: string | null) {
  const v = verlauf.map((n) => `<${n.rolle === "user" ? "person" : "berater"}>${n.inhalt}</${n.rolle === "user" ? "person" : "berater"}>`).join("\n");
  return `<unterlagen>
${unterlagen || "(keine Unterlagen hochgeladen)"}
</unterlagen>

<verlauf>
${v || "(Gespräch beginnt jetzt)"}
${neueNachricht ? `<person>${neueNachricht}</person>` : ""}
</verlauf>

${verlauf.length === 0 && !neueNachricht ? "Begrüße die Person in einem Satz und stelle die erste Frage." : "Antworte als Berater mit der nächsten Nachricht."}`;
}
