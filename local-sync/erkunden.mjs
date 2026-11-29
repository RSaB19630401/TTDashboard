// Einmalige Erkundung: meldet sich bei click-TT an, listet alle Links unter "Downloads"
// (Hauptseite und Saisonseite) und lädt Q-TTR-Liste und Mannschaftsmeldung als PDF nach
// out/erkundung/ (nicht im Repo, siehe .gitignore). Zusätzlich wird der Textaufbau der
// ersten Zeilen jeder PDF nach out/erkundung/aufbau.txt geschrieben.
// Spielcode- und PIN-PDFs werden hier bewusst NICHT geladen.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { laden, ladenOptional } from './lib/zugang.mjs';
import { anmelden } from './lib/login.mjs';
import { aktuelleSaison } from './lib/saison.mjs';
import { pdfZuZeilen } from './lib/pdf.mjs';

const START = process.env.TT_START || 'https://battv.click-tt.de/';
const saison = process.argv.find((a) => a.startsWith('--saison='))?.split('=')[1] || aktuelleSaison();
const ZIEL = new URL('./out/erkundung/', import.meta.url);
const GESUCHT = /Q-?TTR|Meldung|Aufstellung|Mannschaftsmeldung|Spielberechtigung/i;
const TABU = /Spielcodes|Spiel-PINs/i;

await mkdir(ZIEL, { recursive: true });
const bericht = [];
const log = (s) => { console.log(s); bericht.push(s); };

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

  const linksAuflisten = async (titel) => {
    log(`\n== Links auf ${titel} ==`);
    const texte = await page.locator('a').evaluateAll((as) => as.map((a) => a.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean));
    for (const t of [...new Set(texte)]) log(`  ${t}`);
  };

  // Erst alle passenden Links (Text + Adresse) einsammeln, dann ohne Klick auf der Seite laden,
  // damit Menüpunkte wie „Meldung“ die Seite nicht wechseln.
  const pdfsLaden = async (titel) => {
    const kandidaten = (await page.locator('a[href]').evaluateAll((as) => as.map((a) => ({
      text: a.textContent.replace(/\s+/g, ' ').trim(), href: a.href,
    })))).filter((k) => GESUCHT.test(k.text) && !TABU.test(k.text) && /pdf/i.test(k.text));
    let i = 0;
    for (const { text, href } of kandidaten) {
      i++;
      let daten = await context.request.get(href).then((r) => r.body()).catch(() => Buffer.alloc(0));
      if (daten.subarray(0, 4).toString() !== '%PDF') {
        const neben = await context.newPage();
        try {
          const [dl] = await Promise.all([neben.waitForEvent('download', { timeout: 15000 }), neben.goto(href).catch(() => {})]);
          const teile = []; for await (const t of await dl.createReadStream()) teile.push(t);
          daten = Buffer.concat(teile);
        } catch { /* kein Download */ } finally { await neben.close(); }
      }
      if (daten.subarray(0, 4).toString() !== '%PDF') { log(`  (${text}: kein PDF)`); continue; }
      const name = `${titel}-${i}-${text.replace(/[^\w-]+/g, '_')}.pdf`;
      await writeFile(new URL(name, ZIEL), daten);
      const zeilen = await pdfZuZeilen(daten);
      log(`\n== ${text} (${name}, ${zeilen.length} Zeilen) – erste 40 Zeilen ==`);
      for (const z of zeilen.slice(0, 40)) log(`  ${z}`);
    }
    if (!kandidaten.length) log(`  (keine passenden PDF-Links auf ${titel})`);
  };

  await page.getByRole('link', { name: /^\s*Downloads\s*$/ }).first().click();
  await page.waitForLoadState('domcontentloaded');
  await linksAuflisten('Downloads');
  await pdfsLaden('downloads');

  await page.getByRole('link', { name: saison, exact: true }).first().click();
  await page.waitForLoadState('domcontentloaded');
  await linksAuflisten(`Downloads ${saison}`);
  await pdfsLaden('saison');

  await writeFile(new URL('aufbau.txt', ZIEL), bericht.join('\n'));
  console.log(`\nFertig. Bericht: local-sync/out/erkundung/aufbau.txt`);
} catch (e) {
  console.error(`Erkundung fehlgeschlagen: ${e.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
