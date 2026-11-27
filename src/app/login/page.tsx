import { sendeLoginLink } from "../actions";
import { Knopf } from "@/components/Knopf";

export default async function Login({ searchParams }: { searchParams: Promise<{ gesendet?: string; fehler?: string }> }) {
  const { gesendet, fehler } = await searchParams;
  return (
    <section className="karte schmal">
      <h1>Anmelden</h1>
      {gesendet ? (
        <p className="meldung">Der Link ist unterwegs. Öffne die E-Mail in diesem Browser und klicke auf den Link.</p>
      ) : (
        <>
          <p>Gib deine E-Mail-Adresse ein. Du bekommst einen Anmeldelink, ein Passwort brauchst du nicht.</p>
          <form action={sendeLoginLink} className="formular">
            <input type="email" name="email" required placeholder="name@beispiel.de" autoComplete="email" />
            <Knopf laeuft="Sende…" className="primaer">Link senden</Knopf>
          </form>
        </>
      )}
      {fehler && <p className="fehler">{fehler === "1" ? "Der Link war ungültig oder abgelaufen. Bitte neu anfordern." : fehler === "email" ? "Bitte eine gültige E-Mail-Adresse eingeben." : fehler}</p>}
    </section>
  );
}
