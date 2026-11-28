# TTDashboard – TV Brühl 1912 e.V.

Mobile Web-App (PWA) für alle Mannschaften: Spielplan, Tabellen, Aufstellungen, Q-TTR,
sowie geschützt Spielcode und Spiel-PIN.

## Aufbau
- `scraper/` – liest öffentliche click-TT-Seiten (täglich + manuell per GitHub Actions) → `data/*.json`
- `web/` – PWA für Handy und Tablet
- `local-sync/` – Login-pflichtige Daten, läuft nur lokal bei Ralf

## Sicherheit
- Keine Zugangsdaten im Repo. Spiel-PINs sind digitale Unterschriften und werden nie in `data/` abgelegt.
- Zugriff auf die App nur für freigegebene Nutzer (geplant: Cloudflare Access).
