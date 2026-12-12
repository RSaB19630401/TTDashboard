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
„Spielcodes (pdf)“ und „Spiel-PINs (pdf)“ aller Mannschaften (nur im Arbeitsspeicher). Ohne `--nur-pruefen`
wird anschließend verschlüsselt zum PIN-Dienst hochgeladen. `--sichtbar` zeigt den Browser.

## Spielplan, Tabellen, Spielberichte
Seit 11.12.2026 lehnt click-TT Abrufe aus dem Cloudflare-Worker ab (HTTP 403). `npm run sync` holt deshalb
am Ende auch die öffentlichen Seiten (Spielplan, Tabellen, Spielberichte, Spiellokale) und lädt sie hoch.
Der Worker sagt, welche Seiten fehlen; der Sync holt sie mit 1,5 s Pause. Die Seiten bleiben 3 Tage im
Worker, damit der nächtliche Lauf daraus KI-Berichte schreiben kann.

## Danach (folgt)
`npm run sync`: Login mit gespeicherten Zugangsdaten, PDF laden, einlesen,
verschlüsselt an den PIN-Dienst hochladen. Per Windows-Aufgabenplanung täglich.
