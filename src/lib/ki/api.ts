// API-Anbieter: Anthropic-API mit ANTHROPIC_API_KEY (nur als Umgebungsvariable, nie im Repo).
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

const client = new Anthropic();
const MODELL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export async function frageApi<T extends z.ZodType>(system: string, prompt: string, schema: T): Promise<z.infer<T>> {
  const antwort = await client.messages.parse({
    model: MODELL,
    max_tokens: 16000,
    system,
    output_config: { effort: "medium", format: zodOutputFormat(schema as never) },
    messages: [{ role: "user", content: prompt }],
  });
  if (antwort.stop_reason === "refusal") throw new Error("Die KI hat die Anfrage abgelehnt.");
  if (antwort.parsed_output == null) throw new Error("Die KI-Antwort war unvollständig.");
  return antwort.parsed_output as z.infer<T>;
}
