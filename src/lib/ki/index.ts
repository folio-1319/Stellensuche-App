// KI-Auswertung mit austauschbarem Anbieter.
//
//   KI_MODUS=lokal  -> ruft die Claude-Code-Kommandozeile ("claude -p") auf dem eigenen Rechner auf
//                      und nutzt damit das dort angemeldete Claude-Abo. Nur für die lokale Entwicklung.
//   KI_MODUS=api    -> Anthropic-API mit ANTHROPIC_API_KEY (für Vercel).
//   KI_MODUS=aus    -> keine KI; die App funktioniert trotzdem voll (Suche, Filter, Merkliste, Volltext).
//
// Ohne KI_MODUS gilt: api, wenn ANTHROPIC_API_KEY gesetzt ist, sonst aus.
import "server-only";
import { NachschlagSchema, type Nachschlag } from "./schema";
import { SYSTEM } from "./prompt";

export type KiModus = "lokal" | "api" | "aus";

export function kiModus(): KiModus {
  const m = process.env.KI_MODUS?.trim().toLowerCase();
  if (m === "lokal" || m === "api" || m === "aus") return m;
  return process.env.ANTHROPIC_API_KEY ? "api" : "aus";
}

export function kiAktiv() {
  return kiModus() !== "aus";
}

export async function werteAus(prompt: string): Promise<Nachschlag> {
  const modus = kiModus();
  if (modus === "lokal") return (await import("./lokal")).frageLokal(SYSTEM, prompt);
  if (modus === "api") return (await import("./api")).frageApi(SYSTEM, prompt);
  throw new Error("KI-Auswertung ist ausgeschaltet.");
}

export { NachschlagSchema };
