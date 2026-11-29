// Liest Spielcode- und PIN-PDFs ein und lädt sie verschlüsselt zum PIN-Dienst hoch.
// Aufruf: npm run einlesen -- <pdf> [<pdf> ...]   (Option --nur-pruefen: kein Upload)
import { readFile } from 'node:fs/promises';
import { pdfZuZeilen, zeilenAuswerten, zusammenfuehren } from './lib/pdf.mjs';
import { laden } from './lib/zugang.mjs';

const args = process.argv.slice(2);
const nurPruefen = args.includes('--nur-pruefen');
const dateien = args.filter((a) => !a.startsWith('--'));
if (!dateien.length) { console.error('Bitte PDF-Dateien angeben.'); process.exit(1); }

const docs = [];
for (const f of dateien) {
  const d = zeilenAuswerten(await pdfZuZeilen(await readFile(f)));
  console.log(`${f}: ${d.mannschaft}, ${d.spiele.length} ${d.art === 'pin' ? 'PINs' : 'Spielcodes'}`);
  docs.push(d);
}
const daten = zusammenfuehren(...docs);
if (nurPruefen) { console.log('Nur geprüft, nichts hochgeladen.'); process.exit(0); }

// Adresse und Upload-Token des PIN-Dienstes liegen ebenfalls in der Anmeldeinformationsverwaltung.
const { benutzer: dienstUrl, passwort: token } = laden('pindienst');
const res = await fetch(new URL('/api/admin/pins', dienstUrl), {
  method: 'PUT',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify(daten),
});
if (!res.ok) { console.error(`Upload fehlgeschlagen: HTTP ${res.status}`); process.exit(1); }
console.log(`Hochgeladen: ${Object.keys(daten).join(', ')}`);
