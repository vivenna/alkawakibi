# Website Alkawakibi e. V.

Website des **Alkawakibi Verein e. V.** – deutsch-syrischer Verein für
Demokratie und Menschenrechte, Berlin.

Reines HTML, CSS und JavaScript, kein Framework, kein Build-Schritt.

## Aufbau

```
*.html          die Seiten der Website (index.html = Startseite)
assets/css/     Gestaltung (stil.css)
assets/js/      Verhalten (haupt.js) und Einstellungen (konfiguration.js)
assets/bilder/  Bilder, Logos, Favicons
assets/schriften/  lokal ausgelieferte Schriften
assets/dokumente/  Mitgliedsanträge (PDF/DOCX)
backend/        Kontaktformular: Google Apps Script + Supabase
```

## Lokal ansehen

```
python3 -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Veröffentlichen (GitHub Pages)

Einmalig im Repository auf GitHub:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

Danach wird jeder Push auf `main` automatisch veröffentlicht
(`.github/workflows/pages.yml`). Die Website liegt dann direkt im Stamm der
Domain, z. B. `https://alkawakibi.org/`. Nur die Website-Dateien werden
veröffentlicht, `backend/` bleibt privat im Repository.

Eigene Domain: unter **Settings → Pages → Custom domain** `alkawakibi.org`
eintragen und beim Domain-Anbieter die DNS-Einträge setzen, die GitHub dort
anzeigt. Danach **Enforce HTTPS** aktivieren.

## Kontaktformular

Einrichtung Schritt für Schritt: [`backend/README.md`](backend/README.md).
Solange in `assets/js/konfiguration.js` kein Endpunkt eingetragen ist, bietet
das Formular den Versand über das E-Mail-Programm an.
