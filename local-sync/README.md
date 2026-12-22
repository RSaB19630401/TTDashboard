# Lokaler Sync (nur auf Ralfs Windows-PC)

Zugangsdaten liegen ausschließlich in der **Windows-Anmeldeinformationsverwaltung**
(Dienst „TTDashboard“), nie in Dateien, Code oder Repo.

## Einrichtung (einmalig)
1. Node.js 22 installieren (https://nodejs.org).
2. In diesem Ordner: `npm install` und `npx playwright install chromium`
3. `npm run zugang`: fragt Benutzername und Passwort für click-TT und myTischtennis ab, außerdem
   für „pindienst“ die Adresse des PIN-Dienstes (als Benutzername) und das Upload-Token (als Passwort)
   (Passwort-Eingabe unsichtbar) und speichert sie in der Anmeldeinformationsverwaltung.

## Kalibrierung (einmalig)
`npm run kalibrieren`: Ein Browser öffnet sich. Melde dich **selbst** an und lade das
Spielcode-PDF herunter, dann Browser schließen. Es entsteht `out/kalibrierung.json` mit
den besuchten Seiten und angeklickten Elementen, aber **ohne Eingabewerte**.
Diese Datei (nicht das PDF!) an Claude weitergeben; daraus wird der automatische Ablauf gebaut.

## PDFs einlesen (funktioniert schon jetzt)
`npm run einlesen -- Spielcodes.pdf PINs.pdf`: liest die nuLiga-PDFs „Spiel-Erfassungs-Codes“ und
„Spiel-PINs“ und lädt sie verschlüsselt hoch. Mit `--nur-pruefen` wird nur gelesen. Die PDFs nie ins Repo legen.

## myTischtennis-Sitzung (bei Bedarf)
`npm run mytt-sitzung`: Browser öffnet sich, E-Mail und Passwort werden eingetragen, **das Captcha klickst du selbst**.
Die Sitzung bleibt im Ordner `profil/` (nie ins Repo) und wird wiederverwendet, bis myTischtennis sie beendet.

## Automatischer Abruf
`npm run sync -- --nur-pruefen`: meldet sich bei click-TT an, öffnet Downloads → aktuelle Saison und liest
„Spielcodes (pdf)“ und „Spiel-PINs (pdf)“ aller Mannschaften (nur im Arbeitsspeicher), danach dasselbe für
Downloads → „Pokal …“. Ohne `--nur-pruefen`
wird anschließend verschlüsselt zum PIN-Dienst hochgeladen. `--sichtbar` zeigt den Browser.

## Spielplan, Tabellen, Spielberichte
Seit 11.12.2026 lehnt click-TT Abrufe aus dem Cloudflare-Worker ab (HTTP 403). `npm run sync` holt deshalb
am Ende auch die öffentlichen Seiten (Spielplan, Tabellen, Spielberichte, Spiellokale) und lädt sie hoch.
Der Worker sagt, welche Seiten fehlen; der Sync holt sie mit 1,5 s Pause. Die Seiten bleiben 3 Tage im
Worker, damit der nächtliche Lauf daraus KI-Berichte schreiben kann.

## Aktueller TTR (myTischtennis) im nächtlichen Sync
Am Ende holt `npm run sync` ohne Fenster auch den tagesaktuellen TTR aus myTischtennis, mit der gespeicherten
Sitzung aus `profil/mytischtennis`. Das Captcha wird dabei nie bearbeitet:
- Sitzung gültig: TTR wird hochgeladen, das Dashboard zeigt den neuen Stand.
- Sitzung abgelaufen: TTR wird übersprungen, der Rest des Syncs läuft normal. Die alten TTR-Werte bleiben
  stehen und das Dashboard zeigt Admins oben einen Hinweis. Dann einmal `npm run mytt-sitzung` ausführen und
  das Captcha selbst klicken (oder `npm run ttr`, das gleich hochlädt). Ab der nächsten Nacht läuft es wieder mit.
- `--ohne-ttr` lässt den Schritt aus, `--ttr-sichtbar` zeigt dabei das Browserfenster (zur Fehlersuche).
Hinweis: Während `npm run mytt-sitzung` oder `npm run ttr` offen ist, ist das Profil belegt und der Sync überspringt den TTR.

## Täglich automatisch (Windows-Aufgabenplanung)
Einmal im Ordner `local-sync` ausführen:

    npm run aufgabe-einrichten -- -Uhrzeit 07:00 -Jetzt

Das legt die Aufgabe „TTDashboard Sync“ an, die täglich zur angegebenen Uhrzeit `node sync.mjs` startet
(`-Jetzt` startet sie zum Test sofort einmal). Eigenschaften:
- Läuft unter deinem Benutzer und nur, wenn du angemeldet bist. So kommt sie an die Zugangsdaten in der
  Anmeldeinformationsverwaltung, und Windows speichert kein Passwort.
- War der PC zur Uhrzeit aus, läuft sie nach, sobald er wieder an ist. Schlägt ein Lauf fehl, versucht sie es
  bis zu zweimal im Abstand von 15 Minuten erneut. Nach 30 Minuten wird abgebrochen.
- Protokoll jedes Laufs: `out\sync-JJJJ-MM-TT_HHMM.log` (die letzten 30 bleiben liegen).
- `npm run aufgabe-einrichten -- -Status` zeigt letzten und nächsten Lauf und das Ende des neuesten Protokolls.
- `npm run aufgabe-einrichten -- -Uhrzeit 18:30` ändert die Uhrzeit, `-- -Entfernen` löscht die Aufgabe.

Von Hand bleibt nur: Wenn das Dashboard meldet, dass die myTischtennis-Sitzung abgelaufen ist,
einmal `npm run mytt-sitzung` ausführen und das Captcha selbst klicken. Alles andere läuft weiter.
