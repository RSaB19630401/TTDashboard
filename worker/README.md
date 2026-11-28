# PIN-Dienst (Cloudflare Worker)

- Anmeldung über Cloudflare Access (E-Mail-Einmalcode); der Worker prüft das signierte Access-Token selbst.
- Rechte in KV: `user:<email>` = `{"role":"admin"}` oder `{"role":"captain","teams":["Herren I"]}`.
  Mannschaftsführer sehen nur ihre Mannschaften, Admins alle.
- PINs liegen AES-GCM-verschlüsselt in KV (`pins:<Mannschaft>`), Schlüssel als Secret `PIN_KEY`.
- Jeder Abruf wird 90 Tage protokolliert (`log:<Zeit>:<email>`).
- Der lokale Sync lädt per `PUT /api/admin/pins` mit Secret `UPLOAD_TOKEN` hoch.

Einrichtung (einmalig): `wrangler kv namespace create TT`, IDs in `wrangler.toml`,
`openssl rand -base64 32 | wrangler secret put PIN_KEY`, `openssl rand -hex 32 | wrangler secret put UPLOAD_TOKEN`,
Access-Anwendung für die Domain anlegen und AUD eintragen, dann `wrangler deploy`.
