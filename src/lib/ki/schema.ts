import { z } from "zod";

// Ergebnis der Aufbereitung einer Stellenanzeige für das Nachschlagewerk.
export const NachschlagSchema = z.object({
  thema: z.string().describe("Thema-Cluster in 1 bis 4 Wörtern, z. B. 'Werkleitung Metall'"),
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
  luecken: z.array(z.string()).describe("ehrliche Lücken gegenüber dem Profil"),
  einschaetzung: z.string().describe("Einschätzung in 1 bis 2 Sätzen"),
});
export type Nachschlag = z.infer<typeof NachschlagSchema>;
