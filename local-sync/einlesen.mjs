// Liest Spielcode- und PIN-PDFs ein und lädt sie verschlüsselt zum PIN-Dienst hoch.
// Aufruf: npm run einlesen -- <pdf> [<pdf> ...]   (Option --nur-pruefen: kein Upload)
import { readFile } from 'node:fs/promises';
import { pdfZuZeilen, zeilenAuswerten, zusammenfuehren } from './lib/pdf.mjs';
import { hochladen } from './lib/upload.mjs';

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

const r = await hochladen(daten);
if (!r.ok) { console.error(`Upload fehlgeschlagen: ${r.grund}`); process.exit(1); }
console.log(`Hochgeladen: ${Object.keys(daten).join(', ')}`);
