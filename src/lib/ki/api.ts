// API-Anbieter: Anthropic-API mit ANTHROPIC_API_KEY (nur als Umgebungsvariable, nie im Repo).
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NachschlagSchema, type Nachschlag } from "./schema";

const client = new Anthropic();
const MODELL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export async function frageApi(system: string, prompt: string): Promise<Nachschlag> {
  const antwort = await client.messages.parse({
    model: MODELL,
    max_tokens: 16000,
    system,
    output_config: { effort: "medium", format: zodOutputFormat(NachschlagSchema) },
    messages: [{ role: "user", content: prompt }],
  });
  if (antwort.stop_reason === "refusal") throw new Error("Die KI hat die Auswertung abgelehnt.");
  if (!antwort.parsed_output) throw new Error("Die KI-Antwort war unvollständig.");
  return antwort.parsed_output;
}
