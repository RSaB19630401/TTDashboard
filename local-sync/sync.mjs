// Automatischer Abruf: click-TT-Login, Spielcode- und PIN-PDFs aller Mannschaften der
// aktuellen Saison laden, einlesen und verschlüsselt zum PIN-Dienst hochladen.
// Die PDFs bleiben nur im Arbeitsspeicher und werden nicht auf die Festplatte geschrieben.
// Optionen: --nur-pruefen (kein Upload), --sichtbar (Browser anzeigen), --saison=2026/27
import { chromium } from 'playwright';
import { laden, ladenOptional } from './lib/zugang.mjs';
import { anmelden } from './lib/login.mjs';
import { aktuelleSaison } from './lib/saison.mjs';
import { pdfZuZeilen, zeilenAuswerten, zusammenfuehren } from './lib/pdf.mjs';
import { hochladen } from './lib/upload.mjs';

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const START = process.env.TT_START || 'https://battv.click-tt.de/';
const saison = arg('saison') || aktuelleSaison();
const nurPruefen = process.argv.includes('--nur-pruefen');

const { benutzer, passwort } = laden('clicktt');
const browser = await chromium.launch({
  headless: !process.argv.includes('--sichtbar'),
  ...(process.env.TT_CHROMIUM ? { executablePath: process.env.TT_CHROMIUM } : {}),
});
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(START);
  const ergebnis = await anmelden(page, { dienst: 'clicktt', benutzer, passwort, idZugang: ladenOptional('clicktt-id') });
  if (!['erfolgreich', 'bereits'].includes(ergebnis)) throw new Error(`Anmeldung: ${ergebnis}`);

  await page.getByRole('link', { name: /^\s*Downloads\s*$/ }).first().click();
  await page.waitForLoadState('domcontentloaded');
  // Exakter Linktext, damit nicht "Pokal 2026/27" getroffen wird.
  await page.getByRole('link', { name: saison, exact: true }).first().click();
  await page.waitForLoadState('domcontentloaded');
  console.log(`Downloads ${saison} geöffnet.`);

  const links = page.getByRole('link', { name: /Spielcodes \(pdf\)|Spiel-PINs \(pdf\)/ });
  const anzahl = await links.count();
  if (!anzahl) throw new Error(`Keine Spielcode-/PIN-Links für ${saison} gefunden.`);

  const dokumente = [];
  for (let i = 0; i < anzahl; i++) {
    const link = links.nth(i);
    const href = new URL(await link.getAttribute('href'), page.url()).toString();
    let daten = await context.request.get(href).then((r) => r.body()).catch(() => Buffer.alloc(0));
    if (daten.subarray(0, 4).toString() !== '%PDF') {
      // Fallback: Link klicken und Download abfangen.
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), link.click()]);
      const stream = await dl.createReadStream();
      const teile = []; for await (const t of stream) teile.push(t);
      daten = Buffer.concat(teile);
    }
    const d = zeilenAuswerten(await pdfZuZeilen(daten));
    console.log(`  ${d.mannschaft}: ${d.spiele.length} ${d.art === 'pin' ? 'PINs' : 'Spielcodes'}`);
    for (const z of d.unerkannt) console.log(`    nicht erkannt: ${z}`);
    dokumente.push(d);
  }
  const alle = zusammenfuehren(...dokumente);
  // Plausibilität: Jedes Spiel mit Code (Heimspiel) sollte auch eine PIN haben.
  for (const [m, spiele] of Object.entries(alle)) {
    const ohnePin = spiele.filter((s) => s.code && !s.pin);
    for (const s of ohnePin) console.log(`  Hinweis ${m}: Spiel ${s.datum} ${s.heim} – ${s.gast} hat Code, aber keine PIN.`);
  }
  console.log(`Gelesen: ${Object.keys(alle).length} Mannschaften.`);

  if (nurPruefen) console.log('Nur geprüft, nichts hochgeladen.');
  else {
    const r = await hochladen(alle);
    console.log(r.ok ? 'Hochgeladen zum PIN-Dienst.' : `Nicht hochgeladen: ${r.grund}`);
  }
} catch (e) {
  console.error(`Abruf fehlgeschlagen: ${e.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
