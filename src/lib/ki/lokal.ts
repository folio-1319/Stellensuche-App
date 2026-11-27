// Lokaler Anbieter: nutzt die installierte Claude-Code-Kommandozeile mit dem
// angemeldeten Abo. Läuft nur dort, wo "claude" installiert ist (nicht auf Vercel).
import "server-only";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { z } from "zod";
import { NachschlagSchema, type Nachschlag } from "./schema";

const BEFEHL = process.env.CLAUDE_CLI || "claude";

function rufeClaude(eingabe: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--output-format", "json"];
    if (process.env.CLAUDE_CLI_MODEL) args.push("--model", process.env.CLAUDE_CLI_MODEL);
    const kind = spawn(/*turbopackIgnore: true*/ BEFEHL, args, {
      cwd: tmpdir(), // kein Projektkontext, keine Projektdateien
      shell: process.platform === "win32", // claude.cmd unter Windows
      env: { ...process.env, ANTHROPIC_API_KEY: "" }, // sicherstellen, dass das Abo genutzt wird
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      kind.kill();
      reject(new Error("Claude-Code hat nicht innerhalb von 3 Minuten geantwortet."));
    }, 180_000);
    kind.stdout.on("data", (d) => (out += d));
    kind.stderr.on("data", (d) => (err += d));
    kind.on("error", (e) => {
      clearTimeout(timer);
      reject(new Error(`"${BEFEHL}" konnte nicht gestartet werden. Ist Claude Code installiert und angemeldet? (${e.message})`));
    });
    kind.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) reject(new Error(`Claude Code endete mit Code ${code}: ${err.slice(0, 400)}`));
      else resolve(out);
    });
    kind.stdin.end(eingabe);
  });
}

function jsonAusText(text: string): unknown {
  const ohneZaun = text.replace(/^```(?:json)?\s*/m, "").replace(/```\s*$/m, "");
  const start = ohneZaun.indexOf("{");
  const ende = ohneZaun.lastIndexOf("}");
  if (start < 0 || ende < start) throw new Error("Antwort enthielt kein JSON.");
  return JSON.parse(ohneZaun.slice(start, ende + 1));
}

export async function frageLokal(system: string, prompt: string): Promise<Nachschlag> {
  const schema = JSON.stringify(z.toJSONSchema(NachschlagSchema), null, 1);
  const eingabe = `${system}

${prompt}

Antworte ausschließlich mit einem JSON-Objekt nach diesem Schema, ohne weiteren Text:
${schema}`;
  const roh = await rufeClaude(eingabe);
  const huelle = JSON.parse(roh) as { result?: string; is_error?: boolean };
  if (huelle.is_error || !huelle.result) throw new Error("Claude Code meldete einen Fehler: " + (huelle.result ?? "keine Antwort"));
  return NachschlagSchema.parse(jsonAusText(huelle.result));
}
