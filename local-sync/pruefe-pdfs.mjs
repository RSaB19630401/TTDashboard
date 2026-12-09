// Prüft lokal gespeicherte PDFs (z. B. aus out/erkundung/) ohne Login und ohne Upload.
// Aufruf: npm run pruefe-pdfs -- <ordner>
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pdfZuZeilen } from './lib/pdf.mjs';
import { qttrListeAuswerten } from './lib/qttr.mjs';
import { meldungAuswerten } from './lib/meldung-pdf.mjs';

const ordner = process.argv[2] || 'out/erkundung';
for (const f of (await readdir(ordner)).filter((n) => n.endsWith('.pdf')).sort()) {
  const zeilen = await pdfZuZeilen(await readFile(join(ordner, f)));
  if (zeilen.includes('Q-TTR-Liste')) {
    const q = qttrListeAuswerten(zeilen);
    const kandidaten = zeilen.filter((z) => /\(\d{4}\/[mw]\)/.test(z)).length;
    console.log(`${f}: Q-TTR-Liste, ${q.spieler.length} von ${kandidaten} Spielerzeilen erkannt, Stichtage ${q.stichtage.join(', ')}`);
    for (const z of q.unerkannt) console.log(`   nicht erkannt: ${z}`);
  } else if (zeilen.some((z) => /^Mannschaftsmeldung \((Vorrunde|Rückrunde)\)$/.test(z)) && zeilen.some((z) => /\| Seite 1 von/.test(z))) {
    const m = meldungAuswerten(zeilen);
    const positionen = zeilen.join(' ').match(/\b\d{1,2}\.\d{1,2}\s+(?:\d+\*?|-)\s+[^()]+?\(\d{4}/g)?.length ?? 0;
    const erkannt = m.gruppen.reduce((n, g) => n + g.mannschaften.reduce((k, t) => k + t.spieler.length, 0), 0);
    console.log(`${f}: Meldung ${m.runde}, ${erkannt} Spieler erkannt (${positionen} Positionsangaben im Text)`);
    for (const g of m.gruppen) for (const t of g.mannschaften) {
      console.log(`   ${t.name}: ${t.spieler.map((s) => `${s.qttr ?? '-'}${s.vermerke.length ? `[${s.vermerke.join(',')}]` : ''}`).join(' ')}`);
    }
  } else console.log(`${f}: übersprungen`);
}
