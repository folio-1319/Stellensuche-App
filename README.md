# Stellenradar

Web-App für die Online-Stellensuche über die Jobbörse der Bundesagentur für Arbeit.
Mehrere Personen können sie nutzen, Login per E-Mail-Link, jede Person sieht nur ihre eigenen Daten.

**Funktionen (Version 1)**

- Login per E-Mail-Link ohne Passwort (Supabase Auth)
- Suchprofil: Ort/PLZ, Umkreis, Remote, mehrere Suchbegriffe, Gehaltsziel, Ausschlüsse, Kurzbeschreibung
- Radar: „Aktualisieren“ sucht über alle Begriffe, sortiert nach Passung, max. 25 neue Treffer pro Lauf.
  Duplikate werden nach Referenznummer, Link oder Titel + Firma entfernt, auch gegen ausgeblendete Stellen.
  Gemerkte und ausgeblendete Treffer werden nie überschrieben, veraltete Treffer mit Status „neu“ werden gelöscht.
- Merkliste mit den Stufen neu, gemerkt, interessant, beworben, ausgeblendet, Notiz und Bewertung für Passung und Reiz (0–5)
- Beim Markieren als „interessant“ wird der Volltext der Anzeige sofort gesichert
- Nachschlagewerk mit KI-Auswertung (optional, siehe unten)

## Technik

Next.js 16 (App Router, TypeScript), Supabase (Auth + Postgres mit Row Level Security), Hosting auf Vercel.

Stellenquelle: `https://rest.arbeitsagentur.de/jobboerse/jobsuche-service`, Header `X-API-Key: jobboerse-jobsuche`.
Am 27.11.2026 live geprüft: Die Suche läuft nur noch über **`/pc/v6/jobs`** (v4 antwortet mit 403),
der Volltext über `/pc/v4/jobdetails/{Base64(Referenznummer)}`. Aufrufe laufen nur auf dem Server (`src/lib/arbeitsagentur.ts`).

## Einrichtung

1. **Supabase-Projekt anlegen** (kostenlose Stufe reicht).
   - Im SQL Editor den Inhalt von `supabase/schema.sql` ausführen (kann gefahrlos wiederholt werden).
   - Authentication → URL Configuration: *Site URL* auf die App-Adresse setzen und
     `http://localhost:3000/auth/callback` sowie `https://<deine-app>.vercel.app/auth/callback` als Redirect-URLs eintragen.
2. **Lokal starten**
   ```bash
   cp .env.example .env.local   # Werte eintragen
   npm install
   npm run dev
   ```
3. **Vercel**: Repo importieren, dieselben Umgebungsvariablen setzen (`NEXT_PUBLIC_SITE_URL` = Vercel-Adresse).

## KI-Auswertung

Austauschbarer Anbieter in `src/lib/ki/`, gesteuert über `KI_MODUS`:

| Modus | Was passiert | Wo |
|---|---|---|
| `lokal` | ruft `claude -p` (Claude Code) auf dem eigenen Rechner auf und nutzt das dort angemeldete Claude-Abo | nur lokal mit `npm run dev`, nur für den eigenen Gebrauch |
| `api` | Anthropic-API mit `ANTHROPIC_API_KEY` (nur als Umgebungsvariable, nie im Repo) | Vercel, für alle Nutzer |
| `aus` | keine KI; Suche, Filter, Merkliste und Volltext funktionieren trotzdem | überall |

Ohne `KI_MODUS` gilt: `api`, wenn ein Schlüssel gesetzt ist, sonst `aus`.

Für jede als interessant markierte Stelle wird nach dem Sichern des Volltexts im Hintergrund aufbereitet:
Thema-Cluster, Beschreibung, Aufgaben, Anforderungen, Benefits, Gehalt (aus der Anzeige oder als „geschätzt“ markiert, mit Begründung),
Phrasen für eigene Unterlagen, Skills, ehrliche Lücken gegenüber dem Profil und eine kurze Einschätzung.

**Tageslimit:** pro Person und Tag, Standard 10. Ändern im SQL Editor:
`update app_config set wert = '20' where schluessel = 'ki_tageslimit';`
Gezählt wird über die Datenbankfunktion `ki_verbrauch_buchen()`; Nutzer können ihren Zähler nur lesen.

## Nicht in Version 1

Lebenslauf, Mappen, Anschreiben, Reviewer. StepStone, Indeed, LinkedIn und XING (keine offene Schnittstelle).
