// KI mit austauschbarem Anbieter.
//
//   KI_MODUS=lokal  -> Claude-Code-Kommandozeile ("claude -p") auf dem eigenen Rechner (eigenes Claude-Abo).
//   KI_MODUS=api    -> Anthropic-API mit ANTHROPIC_API_KEY (für das Hosting).
//   KI_MODUS=aus    -> keine KI; Suche, Merkliste und Volltext funktionieren trotzdem.
//
// Ohne KI_MODUS gilt: api, wenn ANTHROPIC_API_KEY gesetzt ist, sonst aus.
import "server-only";
import type { z } from "zod";

export type KiModus = "lokal" | "api" | "aus";

export function kiModus(): KiModus {
  const m = process.env.KI_MODUS?.trim().toLowerCase();
  if (m === "lokal" || m === "api" || m === "aus") return m;
  return process.env.ANTHROPIC_API_KEY ? "api" : "aus";
}

export function kiAktiv() {
  return kiModus() !== "aus";
}

/** Stellt der KI eine Aufgabe und gibt eine Antwort nach dem Schema zurück. */
export async function frage<T extends z.ZodType>(system: string, prompt: string, schema: T): Promise<z.infer<T>> {
  const modus = kiModus();
  if (modus === "lokal") return (await import("./lokal")).frageLokal(system, prompt, schema);
  if (modus === "api") return (await import("./api")).frageApi(system, prompt, schema);
  throw new Error("Die KI ist ausgeschaltet.");
}

/**
 * Bucht eine KI-Einheit aus dem Tageslimit. Nur im API-Modus, denn nur dort entstehen Kosten.
 * Gibt null zurück, wenn es weitergehen darf, sonst einen Fehlertext.
 */
export async function kontingentBuchen(supabase: { rpc: (fn: string) => PromiseLike<{ data: unknown; error: { message: string } | null }> }): Promise<string | null> {
  if (kiModus() !== "api") return null;
  const { data: frei, error } = await supabase.rpc("ki_verbrauch_buchen");
  if (error) return "Kontingent konnte nicht geprüft werden: " + error.message;
  if (!frei) return "Das KI-Tageslimit für heute ist erreicht. Morgen geht es weiter.";
  return null;
}
