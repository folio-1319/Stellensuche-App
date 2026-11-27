"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient, createHintergrundClient, getUser } from "@/lib/supabase/server";
import { aktualisiereRadar, dedupeKey } from "@/lib/radar";
import { sichereVolltext, bereiteAuf } from "@/lib/nachschlag";
import { kiAktiv, frage, kontingentBuchen } from "@/lib/ki";
import { CHAT_SYSTEM, ChatAntwortSchema, chatPrompt } from "@/lib/ki/chat";
import { erkenneText, MAX_BYTES, unterlagenText } from "@/lib/unterlagen";
import { holeAnzeige, pruefeUrl } from "@/lib/anzeige";
import { DOKUMENT_ARTEN, STATUS, type ChatNachricht, type DokumentArt, type Karriereweg, type Status, type Suchprofil } from "@/lib/types";

function liste(wert: FormDataEntryValue | null): string[] {
  return String(wert ?? "").split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
}
async function angemeldet() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}
const fehlertext = (e: unknown) => (e instanceof Error ? e.message : String(e));

// Login ----------------------------------------------------------------------
export async function sendeLoginLink(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) redirect("/login?fehler=email");
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || h.get("origin") || `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback` } });
  if (error) redirect(`/login?fehler=${encodeURIComponent(error.message)}`);
  redirect("/login?gesendet=1");
}

export async function abmelden() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// Unterlagen -------------------------------------------------------------------
export async function dokumenteHochladen(formData: FormData): Promise<{ fehler?: string; anzahl?: number }> {
  const { supabase, user } = await angemeldet();
  const artRoh = String(formData.get("art") ?? "sonstiges");
  const art: DokumentArt = artRoh in DOKUMENT_ARTEN ? (artRoh as DokumentArt) : "sonstiges";
  const dateien = formData.getAll("dateien").filter((d): d is File => d instanceof File && d.size > 0);
  if (!dateien.length) return { fehler: "Bitte mindestens eine Datei auswählen." };
  let anzahl = 0;
  for (const datei of dateien) {
    if (datei.size > MAX_BYTES) return { fehler: `${datei.name} ist größer als 10 MB.` };
    // Storage-Schlüssel dürfen nur ASCII enthalten: Umlaute umschreiben, Rest ersetzen
    const sicher = datei.name
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss")
      .normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-100) || "datei";
    const pfad = `${user.id}/${crypto.randomUUID()}-${sicher}`;
    const { error: upErr } = await supabase.storage.from("unterlagen").upload(pfad, datei, { contentType: datei.type || undefined });
    if (upErr) {
      console.error("[upload] storage", pfad, upErr);
      return { fehler: `Upload von ${datei.name} fehlgeschlagen: ${upErr.message}` };
    }
    const text = await erkenneText(datei);
    const { error } = await supabase.from("dokumente").insert({
      art, dateiname: datei.name, pfad, groesse: datei.size, text,
    });
    if (error) {
      console.error("[upload] dokumente", error);
      return { fehler: `Speichern von ${datei.name} fehlgeschlagen: ${error.message}` };
    }
    anzahl++;
  }
  revalidatePath("/", "layout");
  return { anzahl };
}

export async function dokumentLoeschen(formData: FormData) {
  const { supabase } = await angemeldet();
  const id = String(formData.get("id"));
  const { data } = await supabase.from("dokumente").select("pfad").eq("id", id).maybeSingle();
  if (data?.pfad) await supabase.storage.from("unterlagen").remove([data.pfad]);
  await supabase.from("dokumente").delete().eq("id", id);
  revalidatePath("/", "layout");
}

export async function dokumentArtAendern(formData: FormData) {
  const { supabase } = await angemeldet();
  const art = String(formData.get("art"));
  if (!(art in DOKUMENT_ARTEN)) return;
  await supabase.from("dokumente").update({ art }).eq("id", String(formData.get("id")));
  revalidatePath("/unterlagen");
}

// Karriere-Chat ------------------------------------------------------------------
export async function chatSenden(text: string | null): Promise<{ nachrichten?: ChatNachricht[]; fehler?: string }> {
  const { supabase, user } = await angemeldet();
  if (!kiAktiv()) return { fehler: "Die KI ist ausgeschaltet (KI_MODUS)." };
  const nachricht = text?.trim() || null;
  const { data: verlauf } = await supabase.from("chat_nachrichten").select("rolle, inhalt").order("id");
  if (!nachricht && (verlauf?.length ?? 0) > 0) return { fehler: "Bitte eine Nachricht eingeben." };

  // Ein ganzes Gespräch zählt als eine Einheit; gebucht wird beim Start.
  if (!verlauf?.length) {
    const sperre = await kontingentBuchen(supabase);
    if (sperre) return { fehler: sperre };
  } else if (verlauf.length > 60) {
    return { fehler: "Das Gespräch ist sehr lang geworden. Bitte unter „Unterlagen“ neu beginnen." };
  }

  try {
    const unterlagen = await unterlagenText(supabase);
    const bekannt = String(user.user_metadata?.vorname ?? "");
    const r = await frage(CHAT_SYSTEM, chatPrompt(unterlagen, verlauf ?? [], nachricht, bekannt), ChatAntwortSchema);
    const vorname = r.vorname.trim().split(/\s+/)[0]?.slice(0, 40) ?? "";
    if (vorname && vorname !== bekannt) await supabase.auth.updateUser({ data: { vorname } });
    if (nachricht) await supabase.from("chat_nachrichten").insert({ rolle: "user", inhalt: nachricht });
    // Vorgeschlagene Wege gleich als Suchprofile speichern (gleichnamige nicht doppelt).
    let wege: Karriereweg[] | null = null;
    if (r.fertig && r.karrierewege.length) {
      const { data: da } = await supabase.from("suchprofile").select("id, name");
      const vorhanden = new Map((da ?? []).map((p) => [p.name.trim().toLowerCase(), p.id as string]));
      wege = [];
      for (const w of r.karrierewege) {
        const id = vorhanden.get(w.name.trim().toLowerCase()) ?? (await karrierewegUebernehmen(w)).id;
        wege.push({ ...w, id });
      }
    }
    const optionen = r.optionen.map((o) => o.trim()).filter(Boolean).slice(0, 8);
    const vorschlaege = wege ?? (!r.fertig && optionen.length >= 2 ? { optionen, mehrfach: r.mehrfach } : null);
    await supabase.from("chat_nachrichten").insert({ rolle: "assistant", inhalt: r.antwort, vorschlaege });
    if (r.ueber_mich.trim()) {
      await supabase.from("profiles").upsert({ user_id: user.id, ueber_mich: r.ueber_mich.trim() }, { onConflict: "user_id" });
    }
  } catch (e) {
    return { fehler: "Die KI konnte nicht antworten: " + fehlertext(e) };
  }
  const { data } = await supabase.from("chat_nachrichten").select("*").order("id");
  return { nachrichten: (data ?? []) as ChatNachricht[] };
}

export async function chatNeuStarten() {
  const { supabase } = await angemeldet();
  await supabase.from("chat_nachrichten").delete().gt("id", 0);
  revalidatePath("/", "layout");
}

export async function karrierewegUebernehmen(weg: Karriereweg): Promise<{ id?: string; fehler?: string }> {
  const { supabase } = await angemeldet();
  const { data, error } = await supabase
    .from("suchprofile")
    .insert({
      name: weg.name.slice(0, 120),
      beschreibung: weg.beschreibung ?? "",
      begruendung: weg.begruendung ?? "",
      begriffe: (weg.begriffe ?? []).slice(0, 12),
      ort: weg.ort ?? "",
      umkreis_km: Math.min(Math.max(Math.round(weg.umkreis_km ?? 50), 0), 200),
      remote: !!weg.remote,
      gehalt_ziel: weg.gehalt_ziel ?? null,
      ausschluesse: weg.ausschluesse ?? [],
    })
    .select("id")
    .single();
  if (error) return { fehler: error.message };
  revalidatePath("/", "layout");
  return { id: data.id };
}

// Suchprofile ----------------------------------------------------------------------
export async function suchprofilSpeichern(formData: FormData) {
  const { supabase } = await angemeldet();
  const id = String(formData.get("id") ?? "");
  const ziel = parseInt(String(formData.get("gehalt_ziel") ?? "").replace(/\D/g, ""), 10);
  const umkreis = parseInt(String(formData.get("umkreis_km") ?? "50"), 10);
  const werte = {
    name: String(formData.get("name") ?? "").trim() || "Suchprofil",
    beschreibung: String(formData.get("beschreibung") ?? "").trim(),
    ort: String(formData.get("ort") ?? "").trim(),
    umkreis_km: Number.isFinite(umkreis) ? Math.min(Math.max(umkreis, 0), 200) : 50,
    remote: formData.get("remote") === "on",
    begriffe: liste(formData.get("begriffe")),
    gehalt_ziel: Number.isFinite(ziel) ? ziel : null,
    ausschluesse: liste(formData.get("ausschluesse")),
    aktiv: formData.get("aktiv") !== "aus",
  };
  // Neue Suchprofile entstehen nur über den Assistenten; hier wird nur überarbeitet.
  if (!id) redirect("/start");
  const { data, error } = await supabase.from("suchprofile").update(werte).eq("id", id).select("id").single();
  if (error) redirect(`/profile?fehler=${encodeURIComponent(error.message)}`);
  revalidatePath("/", "layout");
  redirect(`/profile?gespeichert=${data.id}`);
}

export async function suchprofilLoeschen(formData: FormData) {
  const { supabase } = await angemeldet();
  await supabase.from("suchprofile").delete().eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
  redirect("/profile");
}

// Radar ------------------------------------------------------------------------------
export async function radarAktualisieren(formData: FormData) {
  const { supabase } = await angemeldet();
  const auswahl = String(formData.get("suchprofil") ?? "alle");
  let q = supabase.from("suchprofile").select("*").eq("aktiv", true);
  if (auswahl !== "alle") q = q.eq("id", auswahl);
  const { data: profile } = await q;
  if (!profile?.length) redirect("/profile?fehler=" + encodeURIComponent("Bitte zuerst ein Suchprofil anlegen."));

  const teile: string[] = [];
  for (const p of profile as Suchprofil[]) {
    try {
      const r = await aktualisiereRadar(supabase, p);
      teile.push(`${p.name}: ${r.neu} neu${r.geloescht ? `, ${r.geloescht} veraltet entfernt` : ""}${r.teilfehler ? `, ${r.teilfehler} Anfragen fehlgeschlagen` : ""}`);
    } catch (e) {
      teile.push(`${p.name}: Fehler – ${fehlertext(e)}`);
    }
  }
  revalidatePath("/");
  redirect(`/?profil=${auswahl}&meldung=${encodeURIComponent(teile.join(" · "))}`);
}

export async function linkImportieren(formData: FormData) {
  const { supabase, user } = await angemeldet();
  const link = String(formData.get("link") ?? "").trim();
  const sp = String(formData.get("suchprofil") ?? "");
  const zurueck = String(formData.get("zurueck") ?? "/");
  try {
    let hinweis = "";
    let a;
    try {
      a = await holeAnzeige(link);
    } catch (e) {
      // Portal blockt den Abruf: Stelle trotzdem mit Link speichern
      const url = pruefeUrl(link);
      hinweis = fehlertext(e);
      a = { titel: String(formData.get("titel") ?? "").trim() || `Anzeige auf ${url.hostname.replace(/^www\./, "")}`, firma: "", ort: "", beschreibung: "", gehalt: null, quelle: url.hostname.replace(/^www\./, "") };
    }
    const { data: fund, error } = await supabase
      .from("funde")
      .insert({
        quelle: a.quelle,
        suchprofil_id: sp && sp !== "alle" ? sp : null,
        titel: a.titel.slice(0, 300),
        firma: a.firma,
        ort: a.ort,
        link,
        gehalt: a.gehalt,
        status: "gemerkt",
        rang: 0,
        dedupe_key: dedupeKey(a.titel, a.firma || a.quelle),
        info: { importiert: true, portal: a.quelle },
      })
      .select("id")
      .single();
    if (error) {
      const msg = error.code === "23505" ? "Diese Stelle ist schon in deiner Liste." : error.message;
      redirect(`${zurueck}${zurueck.includes("?") ? "&" : "?"}meldung=${encodeURIComponent(msg)}`);
    }
    if (a.beschreibung) {
      await supabase.from("nachschlag").upsert({ fund_id: fund.id, user_id: user.id, volltext: a.beschreibung, stand: new Date().toISOString() });
    }
    revalidatePath("/", "layout");
    redirect(`/stelle/${fund.id}${hinweis ? `?hinweis=${encodeURIComponent(hinweis)}` : ""}`);
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect durchreichen
    redirect(`${zurueck}${zurueck.includes("?") ? "&" : "?"}meldung=${encodeURIComponent("Import fehlgeschlagen: " + fehlertext(e))}`);
  }
}

// Merkliste ----------------------------------------------------------------------------
export async function setzeStatus(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as Status;
  if (!STATUS.includes(status)) return;
  const { supabase, user } = await angemeldet();
  await supabase.from("funde").update({ status }).eq("id", id);
  if (status === "interessant") {
    // Anzeigen verschwinden schnell: Volltext sofort sichern, KI danach im Hintergrund.
    await sichereVolltext(supabase, user.id, id);
    if (kiAktiv()) {
      const { data: n } = await supabase.from("nachschlag").select("ki_ausgewertet").eq("fund_id", id).maybeSingle();
      if (n && !n.ki_ausgewertet) {
        const hintergrund = await createHintergrundClient();
        after(() => bereiteAuf(hintergrund, user.id, id));
      }
    }
  }
  revalidatePath("/", "layout");
}

export async function speichereNotiz(formData: FormData) {
  const id = String(formData.get("id"));
  const zahl = (k: string) => {
    const v = String(formData.get(k) ?? "");
    if (v === "") return null;
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, 0), 5) : null;
  };
  const supabase = await createClient();
  await supabase.from("funde").update({ notiz: String(formData.get("notiz") ?? ""), passung: zahl("passung"), reiz: zahl("reiz") }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function volltextNeuLaden(formData: FormData) {
  const id = String(formData.get("id"));
  const { supabase, user } = await angemeldet();
  await sichereVolltext(supabase, user.id, id, true);
  revalidatePath(`/stelle/${id}`);
}

export async function kiAufbereiten(formData: FormData) {
  const id = String(formData.get("id"));
  const { supabase, user } = await angemeldet();
  await bereiteAuf(supabase, user.id, id);
  revalidatePath(`/stelle/${id}`);
}
