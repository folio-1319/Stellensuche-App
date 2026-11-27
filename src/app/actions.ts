"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, createHintergrundClient, getUser } from "@/lib/supabase/server";
import { aktualisiereRadar } from "@/lib/radar";
import { sichereVolltext, bereiteAuf } from "@/lib/nachschlag";
import { kiAktiv } from "@/lib/ki";
import { after } from "next/server";
import { STATUS, type Profil, type Status } from "@/lib/types";

function liste(wert: FormDataEntryValue | null): string[] {
  return String(wert ?? "")
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Login ----------------------------------------------------------------------
export async function sendeLoginLink(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) redirect("/login?fehler=email");
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || h.get("origin") || `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) redirect(`/login?fehler=${encodeURIComponent(error.message)}`);
  redirect("/login?gesendet=1");
}

export async function abmelden() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// Profil -----------------------------------------------------------------------
export async function speichereProfil(formData: FormData) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const ziel = parseInt(String(formData.get("gehalt_ziel") ?? "").replace(/\D/g, ""), 10);
  const umkreis = parseInt(String(formData.get("umkreis_km") ?? "50"), 10);
  const profil: Profil = {
    user_id: user.id,
    ort: String(formData.get("ort") ?? "").trim(),
    umkreis_km: Number.isFinite(umkreis) ? Math.min(Math.max(umkreis, 0), 200) : 50,
    remote: formData.get("remote") === "on",
    begriffe: liste(formData.get("begriffe")),
    gehalt_ziel: Number.isFinite(ziel) ? ziel : null,
    ausschluesse: liste(formData.get("ausschluesse")),
    beschreibung: String(formData.get("beschreibung") ?? "").trim(),
  };
  const { error } = await supabase
    .from("profiles")
    .upsert({ ...profil, aktualisiert_am: new Date().toISOString() });
  if (error) redirect(`/profil?fehler=${encodeURIComponent(error.message)}`);
  revalidatePath("/profil");
  redirect("/profil?gespeichert=1");
}

// Radar ------------------------------------------------------------------------
export async function radarAktualisieren() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: profil } = await supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle();
  if (!profil) redirect("/profil?fehler=" + encodeURIComponent("Bitte zuerst das Suchprofil ausfüllen."));

  let meldung: string;
  try {
    const r = await aktualisiereRadar(supabase, profil as Profil);
    meldung = `${r.neu} neue Treffer, ${r.behalten} bestätigt, ${r.geloescht} veraltete entfernt.`;
    if (r.teilfehler) meldung += ` (${r.teilfehler} Suchanfragen fehlgeschlagen)`;
  } catch (e) {
    meldung = "Fehler: " + (e instanceof Error ? e.message : String(e));
  }
  revalidatePath("/");
  redirect("/?meldung=" + encodeURIComponent(meldung));
}

// Merkliste --------------------------------------------------------------------
export async function setzeStatus(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as Status;
  if (!STATUS.includes(status)) return;
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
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
  await supabase
    .from("funde")
    .update({ notiz: String(formData.get("notiz") ?? ""), passung: zahl("passung"), reiz: zahl("reiz") })
    .eq("id", id);
  revalidatePath("/", "layout");
}

export async function volltextNeuLaden(formData: FormData) {
  const id = String(formData.get("id"));
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  await sichereVolltext(supabase, user.id, id, true);
  revalidatePath(`/stelle/${id}`);
}

export async function kiAufbereiten(formData: FormData) {
  const id = String(formData.get("id"));
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  await bereiteAuf(supabase, user.id, id);
  revalidatePath(`/stelle/${id}`);
}
