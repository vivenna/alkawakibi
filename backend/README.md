# Kontaktformular – Einrichtung

Die Website liegt auf GitHub Pages und hat keinen eigenen Server. Das
Kontaktformular schickt seine Daten deshalb an eine **Google-Apps-Script-Web-App**,
die sie in eine **Supabase-Datenbank** schreibt und optional eine
Benachrichtigung per E-Mail verschickt.

```
Formular (Browser) ──POST──▶ Apps Script ──REST──▶ Supabase (Tabelle kontaktanfragen)
                                  └──────────────▶ E-Mail an den Verein (optional)
```

- Der Supabase-Schlüssel steht nur im Apps Script, nie auf der Website.
- Das Skript nutzt den **publishable key**. Die Datenbank erlaubt diesem
  Schlüssel ausschließlich das *Einfügen* neuer Anfragen – lesen, ändern oder
  löschen kann er nichts.
- Fällt Supabase aus, geht die Anfrage vollständig per E-Mail an den Verein
  (sofern `BENACHRICHTIGUNG_AN` gesetzt ist). Es geht also nichts verloren.

Dauer: etwa 20 Minuten.

---

## Schritt 1 – Supabase-Projekt anlegen

1. Auf [supabase.com](https://supabase.com) anmelden → **New project**.
2. Organisation wählen, Name z. B. `alkawakibi`, ein sicheres
   Datenbank-Passwort vergeben (im Passwortmanager speichern),
   **Region: Central EU (Frankfurt)** – wegen DSGVO.
3. Falls angeboten, die Option zum Freigeben der Data API **eingeschaltet**
   lassen. Das automatische Freigeben neuer Tabellen ist nicht nötig, die
   Rechte setzt das SQL-Skript selbst.
4. Warten, bis das Projekt bereit ist (1–2 Minuten).

## Schritt 2 – Tabelle anlegen

1. Links **SQL Editor** → **New query**.
2. Den kompletten Inhalt von [`supabase/schema.sql`](supabase/schema.sql)
   einfügen → **Run**.
3. Erwartet: *Success. No rows returned.* Unter **Table Editor** erscheint die
   Tabelle `kontaktanfragen`.

> Falls Supabase vor dem Ausführen wegen „destructive operations" warnt:
> Das liegt an den Zeilen `revoke`/`drop policy if exists`. Die sind gewollt,
> bitte bestätigen.

## Schritt 3 – Zugangsdaten notieren

1. **Project Settings → Data API** (bzw. die Schaltfläche **Connect** oben):
   die **Project URL** kopieren, z. B. `https://abcdefghijkl.supabase.co`.
2. **Project Settings → API Keys**: den **Publishable key** kopieren
   (beginnt mit `sb_publishable_…`).

> **Nicht** den Secret key (`sb_secret_…`) verwenden. Supabase weist diesen
> bei Aufrufen aus Google Apps Script ab, und er hätte unnötig volle Rechte.
> Gibt es im Projekt nur die älteren Schlüssel, funktioniert auch der
> `anon`-Schlüssel (beginnt mit `eyJ…`). Der `service_role`-Schlüssel ist
> dagegen nicht nötig.

## Schritt 4 – Apps Script anlegen

Am besten mit einem Google-Konto des Vereins, nicht mit einem privaten Konto.

1. [script.google.com](https://script.google.com) → **Neues Projekt**.
   Oben links den Namen ändern, z. B. `Kontaktformular Alkawakibi`.
2. Den vorhandenen Inhalt von `Code.gs` vollständig löschen und den Inhalt von
   [`apps-script/Code.gs`](apps-script/Code.gs) einfügen → **Speichern**
   (Disketten-Symbol oder ⌘S).
3. Links das Zahnrad **Projekteinstellungen**:
   - *Zeitzone*: `(GMT+01:00) Berlin`.
   - Ganz unten **Skripteigenschaften → Skripteigenschaft hinzufügen**:

   | Eigenschaft | Wert |
   |---|---|
   | `SUPABASE_URL` | Project URL aus Schritt 3 |
   | `SUPABASE_KEY` | Publishable key aus Schritt 3 |
   | `BENACHRICHTIGUNG_AN` | z. B. `info@alkawakibi.org` (optional, aber empfohlen) |

   → **Skripteigenschaften speichern**.

## Schritt 5 – Testen und Berechtigungen erteilen

1. Zurück in den **Editor**. Oben in der Auswahlliste die Funktion
   **`selbsttest`** wählen → **Ausführen**.
2. Google fragt nach Berechtigungen → **Berechtigungen prüfen** → Konto wählen.
   Bei „Google hat diese App nicht überprüft" → **Erweitert** →
   **Zu Kontaktformular Alkawakibi (unsicher) wechseln** → **Zulassen**.
   (Das ist bei eigenen Skripten normal.)
3. Im Ausführungsprotokoll muss stehen:
   `OK: Testeintrag steht in Supabase` (und ggf. `OK: Test-E-Mail …`).
4. In Supabase unter **Table Editor → kontaktanfragen** den Eintrag
   „Selbsttest" prüfen und dann löschen.

Häufige Fehler im Protokoll:

| Meldung | Ursache |
|---|---|
| `SUPABASE_URL oder SUPABASE_KEY fehlt` | Skripteigenschaften falsch benannt oder nicht gespeichert |
| `401` / `Invalid API key` | falscher Schlüssel kopiert |
| `permission denied for table` / `42501` | `schema.sql` nicht (vollständig) ausgeführt |
| `404` / `PGRST205` | Tabelle fehlt oder falsche Project URL |

## Schritt 6 – Supabase wachhalten

Kostenlose Supabase-Projekte werden nach etwa einer Woche ohne Zugriff
pausiert, danach schlägt das Speichern fehl. Dagegen:

1. Funktion **`zeitplanEinrichten`** wählen → **Ausführen** (einmalig, ggf.
   erneut Berechtigungen bestätigen).
2. Protokoll: `OK: Täglicher Aufruf ist eingerichtet.` Links unter
   **Trigger** (Wecker-Symbol) steht jetzt `lebenszeichen`, täglich.

## Schritt 7 – Als Web-App bereitstellen

1. Oben rechts **Bereitstellen → Neue Bereitstellung**.
2. Zahnrad neben „Typ auswählen" → **Web-App**.
   - Beschreibung: `Kontaktformular`
   - **Ausführen als: Ich**
   - **Zugriff: Jeder** (nicht „Jeder mit Google-Konto")
3. **Bereitstellen** → die **Web-App-URL** kopieren
   (`https://script.google.com/macros/s/…/exec`).
4. Kurztest: die URL im Browser öffnen. Erwartet:
   `{"ok":true,"dienst":"Kontaktformular Alkawakibi e. V."}`

> **Wichtig bei späteren Änderungen am Code:** Bereitstellen →
> **Bereitstellungen verwalten** → Stift-Symbol → *Version: Neue Version* →
> **Bereitstellen**. So bleibt die URL gleich. Eine „Neue Bereitstellung"
> erzeugt dagegen eine neue URL, die dann wieder in die Website eingetragen
> werden müsste.

## Schritt 8 – Website verbinden

In [`../assets/js/konfiguration.js`](../assets/js/konfiguration.js) die URL
eintragen:

```js
window.ALKAWAKIBI_KONFIGURATION = {
  formularEndpunkt: 'https://script.google.com/macros/s/…/exec',
  ersatzEmail: 'info@alkawakibi.org'
};
```

Committen und auf `main` pushen. Nach ein bis zwei Minuten ist die Änderung
online.

## Schritt 9 – Echttest

1. Auf der veröffentlichten Website `kontakt.html` öffnen, Formular ausfüllen,
   senden → „Vielen Dank. Ihre Nachricht ist bei uns eingegangen …"
2. Eintrag in Supabase prüfen, Benachrichtigungs-E-Mail prüfen
   (auch im Spam-Ordner).

Klappt etwas nicht: In Apps Script links **Ausführungen** öffnen, dort steht
zu jedem Aufruf der Fehler.

---

## Anfragen bearbeiten

Supabase → **Table Editor → kontaktanfragen**. Die Spalte `status` auf
`in_bearbeitung`, `erledigt` oder `spam` setzen.

Alte Einträge löschen (erledigt/Spam, älter als zwei Jahre) im SQL Editor:

```sql
select public.kontaktanfragen_aufraeumen();
```

## Technische Details

Die Website sendet `POST` mit `Content-Type: text/plain;charset=utf-8` (so
entfällt die CORS-Vorabanfrage, die Apps Script nicht beantwortet) und diesem
JSON:

```json
{
  "name": "Beispielname",
  "email": "name@example.org",
  "telefon": "",
  "betreff": "Mitgliedschaft",
  "nachricht": "…",
  "einwilligung": true,
  "website": "",
  "quelle": "kontakt.html",
  "userAgent": "…"
}
```

Antworten: `{"ok":true}` bei Erfolg, `{"ok":false,"fehler":["email",…]}` bei
ungültigen Feldern, `{"ok":false,"fehler":["server"]}` wenn weder Speichern
noch E-Mail geklappt hat.

Schutz vor Missbrauch:
- `website` ist ein unsichtbares Lockfeld. Füllt ein Bot es aus, wird die
  Nachricht still verworfen.
- Höchstens fünf Nachrichten je E-Mail-Adresse und Stunde.
- Die Datenbank prüft Feldlängen und erlaubt nur das Einfügen mit Status `neu`.
