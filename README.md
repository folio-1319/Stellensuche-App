# Stellenradar

Web-App für die Online-Stellensuche über die Jobbörse der Bundesagentur für Arbeit.
Mehrere Personen können sie nutzen, Login per E-Mail-Link, jede Person sieht nur ihre eigenen Daten.

**Neu in Version 2**

- Unterlagen hochladen (Lebenslauf, Anschreiben, Zeugnisse, Sonstiges); Text aus PDF, Word und Text wird erkannt
- Karriere-Assistent: KI-Chat stellt Fragen mit Bezug zum Lebenslauf und schlägt mehrere Karrierewege vor
- Mehrere Suchprofile (Karrierewege) pro Person, Radar pro Suchprofil oder alle zusammen
- Such-Links pro Suchprofil zu StepStone, Indeed, LinkedIn, XING und Arbeitsagentur
- Link-Import: Anzeige von beliebigem Portal übernehmen (Titel, Firma, Ort, Beschreibung aus schema.org JobPosting bzw. Seitentext), mit Link zur Anzeige
- Neues Design in Schwarz/Orange, Zurück-Knopf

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
   - Im SQL Editor nacheinander `supabase/schema.sql` und `supabase/002_version2.sql` ausführen (beide können gefahrlos wiederholt werden).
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

**Tageslimit:** gilt nur im API-Modus (lokal kostet nichts). Pro Person und Tag, Standard 10 Einheiten. Ein ganzes Assistenten-Gespräch zählt als eine Einheit, jede Stellen-Aufbereitung als eine. Ändern im SQL Editor:
`update app_config set wert = '20' where schluessel = 'ki_tageslimit';`
Gezählt wird über die Datenbankfunktion `ki_verbrauch_buchen()`; Nutzer können ihren Zähler nur lesen.

## Andere Portale

StepStone, Indeed, LinkedIn und XING haben keine offene Schnittstelle, und automatisches Durchsuchen ist dort laut Nutzungsbedingungen nicht erlaubt.

**Adzuna als zweite Quelle:** Adzuna bündelt Anzeigen vieler Jobportale und Firmenseiten und hat eine offizielle, kostenlose Schnittstelle. Mit `ADZUNA_APP_ID` und `ADZUNA_APP_KEY` in `.env.local` durchsucht das Radar Arbeitsagentur und Adzuna gemeinsam; doppelte Stellen werden zusammengeführt. Entfernungen zu Adzuna-Treffern werden über OpenStreetMap berechnet.
Die App bietet deshalb fertige Such-Links und den Import einzelner Anzeigen per Link. Manche Portale (vor allem Indeed, LinkedIn) blocken auch das;
dann wird die Stelle mit Link gespeichert, ohne Beschreibung.
