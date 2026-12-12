// Automatischer Abruf: click-TT-Login, Spielcode- und PIN-PDFs aller Mannschaften der
// aktuellen Saison laden, einlesen und verschlüsselt zum PIN-Dienst hochladen.
// Die PDFs bleiben nur im Arbeitsspeicher und werden nicht auf die Festplatte geschrieben.
// Zusätzlich: Q-TTR-Liste (Downloads-Übersicht) und vereinsweite Mannschaftsmeldung Vor-/Rückrunde.
// Danach: tagesaktueller TTR aus myTischtennis mit der gespeicherten Sitzung (lib/mytt-ttr.mjs).
// Optionen: --nur-pruefen (kein Upload), --sichtbar (Browser anzeigen), --saison=2026/27,
//           --ohne-ttr (myTischtennis auslassen), --ttr-sichtbar (myTischtennis-Abruf im Fenster)
import { chromium } from 'playwright';
import { laden, ladenOptional } from './lib/zugang.mjs';
import { anmelden } from './lib/login.mjs';
import { aktuelleSaison } from './lib/saison.mjs';
import { pdfZuZeilen, zeilenAuswerten, zusammenfuehren } from './lib/pdf.mjs';
import { hochladen } from './lib/upload.mjs';
import { clickttSeitenAbgleichen } from './lib/clicktt-seiten.mjs';
import { qttrListeAuswerten } from './lib/qttr.mjs';
import { meldungAuswerten } from './lib/meldung-pdf.mjs';
import { ttrAbrufen } from './lib/mytt-ttr.mjs';

// Lädt eine PDF über ihre Adresse; Fallback: in eigenem Tab öffnen und Download abfangen.
async function ladePdf(context, href) {
  let daten = await context.request.get(href).then((r) => r.body()).catch(() => Buffer.alloc(0));
  if (daten.subarray(0, 4).toString() === '%PDF') return daten;
  const neben = await context.newPage();
  try {
    const [dl] = await Promise.all([neben.waitForEvent('download', { timeout: 20000 }), neben.goto(href).catch(() => {})]);
    const teile = []; for await (const t of await dl.createReadStream()) teile.push(t);
    daten = Buffer.concat(teile);
  } catch { /* kein Download */ } finally { await neben.close(); }
  if (daten.subarray(0, 4).toString() !== '%PDF') throw new Error(`Kein PDF unter ${new URL(href).pathname}`);
  return daten;
}
// Erster Link mit genau diesem Text (die Vereins-PDF steht vor den Staffel-PDFs).
async function ersterLink(page, text) {
  const l = page.getByRole('link', { name: text, exact: true }).first();
  if (!(await l.count())) return null;
  return new URL(await l.getAttribute('href'), page.url()).toString();
}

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

  const spielerDaten = { saison, meldungen: {} };
  const qttrHref = await ersterLink(page, 'Q-TTR-Liste (pdf)');
  if (qttrHref) {
    const q = qttrListeAuswerten(await pdfZuZeilen(await ladePdf(context, qttrHref)));
    spielerDaten.qttr = { stichtage: q.stichtage, spieler: q.spieler };
    console.log(`Q-TTR-Liste: ${q.spieler.length} Spieler, Stichtage ${q.stichtage.join(', ')}`);
    for (const z of q.unerkannt) console.log(`    nicht erkannt (Q-TTR): ${z.slice(0, 60)}`);
  } else console.log('Hinweis: Link „Q-TTR-Liste (pdf)“ nicht gefunden.');
  // Exakter Linktext, damit nicht "Pokal 2026/27" getroffen wird.
  await page.getByRole('link', { name: saison, exact: true }).first().click();
  await page.waitForLoadState('domcontentloaded');
  console.log(`Downloads ${saison} geöffnet.`);

  for (const [runde, text] of [['vorrunde', 'Mannschaftsmeldung Vorrunde (pdf)'], ['rueckrunde', 'Mannschaftsmeldung Rückrunde (pdf)']]) {
    const href = await ersterLink(page, text);
    if (!href) { console.log(`Hinweis: „${text}“ (noch) nicht vorhanden.`); continue; }
    try {
      const m = meldungAuswerten(await pdfZuZeilen(await ladePdf(context, href)));
      spielerDaten.meldungen[runde] = m.gruppen;
      for (const g of m.gruppen) {
        console.log(`Meldung ${runde} ${g.klasse}: ${g.mannschaften.map((t) => `${t.name} (${t.spieler.length})`).join(', ')}`);
      }
    } catch (e) { console.log(`Meldung ${runde} nicht gelesen: ${e.message}`); }
  }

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
    if (spielerDaten.qttr || Object.keys(spielerDaten.meldungen).length) {
      const r2 = await hochladen(spielerDaten, '/api/admin/spieler');
      console.log(r2.ok ? 'Q-TTR und Meldungen hochgeladen.' : `Q-TTR/Meldungen nicht hochgeladen: ${r2.grund}`);
    }
    // Spielplan, Tabellen und Spielberichte fürs Dashboard (click-TT sperrt den Abruf aus der Cloud).
    try {
      const r3 = await clickttSeitenAbgleichen(context);
      console.log(r3.ok ? `Spiele aktualisiert: ${r3.ergebnis.spiele} Spiele, ${r3.ergebnis.berichte} Spielberichte (${r3.seiten} Seiten).`
        : `Spiele nicht aktualisiert: ${r3.grund}`);
      for (const h of r3.ergebnis?.hinweise || []) console.log(`    Hinweis: ${h}`);
    } catch (e) { console.log(`Spiele nicht aktualisiert: ${e.message}`); process.exitCode = 1; }
  }
} catch (e) {
  console.error(`Abruf fehlgeschlagen: ${e.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}

// Tagesaktueller TTR (myTischtennis Premium). Läuft auch, wenn click-TT oben fehlschlug.
// Ist die Sitzung abgelaufen, bleibt der letzte TTR-Stand im Dashboard und es zeigt einen Hinweis.
// Das bricht den Sync nicht ab (Exit-Code bleibt), denn neu anmelden kann nur Ralf selbst (Captcha).
if (!process.argv.includes('--ohne-ttr')) {
  const t = await ttrAbrufen(chromium, { sichtbar: process.argv.includes('--ttr-sichtbar') });
  if (t.status === 'ok') console.log(`TTR: ${t.spieler.length} Spieler aus myTischtennis gelesen.`);
  else if (t.status === 'abgelaufen') console.log('TTR übersprungen: myTischtennis-Sitzung abgelaufen. Bitte am PC „npm run mytt-sitzung“ ausführen und das Captcha selbst klicken.');
  else console.log(`TTR übersprungen: ${t.grund}`);
  if (nurPruefen) console.log('Nur geprüft, TTR nicht hochgeladen.');
  else {
    const r = t.status === 'ok'
      ? await hochladen({ spieler: t.spieler }, '/api/admin/ttr')
      : await hochladen({ status: t.status, grund: t.grund }, '/api/admin/ttr-status');
    if (t.status === 'ok') console.log(r.ok ? 'TTR hochgeladen.' : `TTR nicht hochgeladen: ${r.grund}`);
    else if (!r.ok) console.log(`Hinweis fürs Dashboard nicht gesendet: ${r.grund}`);
  }
}
