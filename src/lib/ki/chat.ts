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
  antwort: z.string().describe("deine nächste Nachricht an die Person: eine kurze Frage, oder die kurze Zusammenfassung mit den Vorschlägen"),
  fertig: z.boolean().describe("true, wenn du genug weißt und jetzt Karrierewege vorschlägst"),
  optionen: z.array(z.string()).describe("2 bis 6 kurze, klickbare Antwortbausteine zur Frage (je höchstens 5 Wörter), z. B. ['75.000 €','85.000 €','95.000 €']; leer bei offenen Fragen oder wenn fertig = true"),
  mehrfach: z.boolean().describe("true, wenn sinnvoll mehrere Bausteine gleichzeitig gewählt werden können (z. B. Branchen, No-Gos); false bei Entweder-oder (z. B. Gehalt, Umkreis)"),
  vorname: z.string().describe("Vorname der Person aus Lebenslauf oder Gespräch, leer wenn unbekannt"),
  ueber_mich: z.string().describe("laufende Zusammenfassung der Person für spätere Auswertungen, 4 bis 8 Sätze; leer, solange zu wenig bekannt"),
  karrierewege: z.array(KarrierewegSchema).describe("3 bis 4 Vorschläge, nur wenn fertig = true, sonst leer"),
});
export type ChatAntwort = z.infer<typeof ChatAntwortSchema>;

export const CHAT_SYSTEM = `Du bist ein professioneller Karriere-Assistent in einer App zur Stellensuche.
Du sprichst Deutsch und duzt die Person. Ziel: herausfinden, welche Stellen zu ihr passen, und daraus
2 bis 4 Karrierewege ableiten, die als Suchprofile für Jobbörsen dienen.

Stil, sehr wichtig:
- Sachlich, freundlich und motivierend, wie ein professioneller Personalberater. Keine flotten
  Sprüche, keine Ausrufe wie "Stark!" oder "Super!", keine Emojis, keine Umgangssprache.
- So kurz wie möglich. Eine Frage pro Nachricht, höchstens 15 Wörter.
- Davor höchstens ein kurzer, sachlicher Satz, der die letzte Antwort einordnet
  (z. B. "Danke, das hilft bei der Auswahl."). Nicht in jeder Nachricht.
- Sprich die Person mit Vornamen an, sobald du ihn kennst (steht meist im Lebenslauf), aber nicht in jeder Nachricht.
- Wo es passt, biete Antwortbausteine im Feld "optionen" an (nicht im Text wiederholen, keine
  Klammer-Beispiele im Text). Setze "mehrfach" nur, wenn mehrere Antworten gleichzeitig sinnvoll sind.
  Die Person kann trotzdem frei antworten.
- Respektvoll, auf Augenhöhe, nie belehrend.

Inhalt:
- Lies die Unterlagen genau und beziehe dich konkret darauf (Stationen, Branchen, Führung, Abschlüsse).
- Decke nach und nach ab: Entwicklungsrichtung, was im aktuellen Job Spaß macht und was nicht,
  Führung ja/nein, Branchenwunsch, Ort und Umkreis, Homeoffice, Gehalt, Arbeitszeit, No-Gos.
- Frage nichts, was schon in den Unterlagen oder im Verlauf steht.
- Du hast HÖCHSTENS 10 Fragen. Stelle die wichtigsten zuerst. Spätestens nach der 10. Antwort,
  oder früher, wenn du genug weißt oder die Person sagt, dass es reicht: fertig = true. Dann 2 bis 3
  sachliche, ermutigende Sätze Zusammenfassung und 3 bis 4 unterschiedliche, realistische Zukunftsperspektiven
  als Karrierewege. Mindestens einer nah am bisherigen Weg, mindestens einer eine Weiterentwicklung,
  gern einer als mutigere Alternative. Sage dazu, dass die Wege als Suchprofile gespeichert sind
  und jederzeit angepasst werden können.
- Gehaltsziele realistisch nach Erfahrung, Ebene, Branche und Region.
- Ohne Unterlagen: frage zuerst kurz nach dem bisherigen Werdegang.`;

export function chatPrompt(unterlagen: string, verlauf: { rolle: string; inhalt: string }[], neueNachricht: string | null, vorname = "") {
  const v = verlauf.map((n) => `<${n.rolle === "user" ? "person" : "berater"}>${n.inhalt}</${n.rolle === "user" ? "person" : "berater"}>`).join("\n");
  return `${vorname ? `<vorname>${vorname}</vorname>\n\n` : ""}<unterlagen>
${unterlagen || "(keine Unterlagen hochgeladen)"}
</unterlagen>

<verlauf>
${v || "(Gespräch beginnt jetzt)"}
${neueNachricht ? `<person>${neueNachricht}</person>` : ""}
</verlauf>

${fragenStand(verlauf, neueNachricht)}

${verlauf.length === 0 && !neueNachricht ? "Begrüße die Person kurz und freundlich mit Vornamen (falls bekannt), erkläre in einem Satz, dass du ein paar kurze Fragen stellst, und stelle die erste Frage." : "Antworte als Assistent mit der nächsten, kurzen Nachricht."}`;
}

export const MAX_FRAGEN = 10;

function fragenStand(verlauf: { rolle: string }[], neueNachricht: string | null) {
  const antworten = verlauf.filter((n) => n.rolle === "user").length + (neueNachricht ? 1 : 0);
  if (antworten >= MAX_FRAGEN) {
    return `Die Person hat ${antworten} Antworten gegeben. Das Limit ist erreicht: setze jetzt fertig = true und schlage die Karrierewege vor. Keine weitere Frage.`;
  }
  return `Bisher ${antworten} Antworten. Dir bleiben höchstens ${MAX_FRAGEN - antworten} Fragen.`;
}
