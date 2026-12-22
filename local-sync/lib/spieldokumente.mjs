// Liest Spielcode- und PIN-PDFs von einer geöffneten click-TT-Downloadseite (Punktspiele oder Pokal).
import { pdfZuZeilen, zeilenAuswerten } from './pdf.mjs';
import { mannschaftsName } from '../../worker/src/spiele.js';

async function ladeDokument(page, context, link) {
  const href = new URL(await link.getAttribute('href'), page.url()).toString();
  let daten = await context.request.get(href).then((r) => r.body()).catch(() => Buffer.alloc(0));
  if (daten.subarray(0, 4).toString() !== '%PDF') {
    // Fallback: Link klicken und Download abfangen.
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), link.click()]);
    const teile = []; for await (const t of await dl.createReadStream()) teile.push(t);
    daten = Buffer.concat(teile);
  }
  return zeilenAuswerten(await pdfZuZeilen(daten));
}

// Mit pokal: true werden die Spiele als Pokal markiert, und ein unlesbares PDF wird nur gemeldet:
// Eine Mannschaft ohne Heimspiel im Pokal hat z. B. ein leeres Spielcode-PDF.
export async function spieldokumenteLesen(page, context, { pokal = false, log = console.log } = {}) {
  const links = page.getByRole('link', { name: /Spielcodes \(pdf\)|Spiel-PINs \(pdf\)/ });
  const anzahl = await links.count();
  const dokumente = [];
  for (let i = 0; i < anzahl; i++) {
    try {
      let d = await ladeDokument(page, context, links.nth(i));
      if (pokal) d = alsPokal(d);
      log(`  ${pokal ? 'Pokal ' : ''}${d.mannschaft}: ${d.spiele.length} ${d.art === 'pin' ? 'PINs' : 'Spielcodes'}`);
      for (const z of d.unerkannt) log(`    nicht erkannt: ${z}`);
      dokumente.push(d);
    } catch (e) {
      if (!pokal) throw e;
      log(`  Pokal, Dokument ${i + 1}: ${e.message}`);
    }
  }
  return dokumente;
}

// Öffnet Downloads → „Pokal 2026/27“ und liest die Dokumente dort.
export async function pokalLesen(page, context, saison, { log = console.log } = {}) {
  await page.getByRole('link', { name: /^\s*Downloads\s*$/ }).first().click();
  await page.waitForLoadState('domcontentloaded');
  const link = page.getByRole('link', { name: `Pokal ${saison}`, exact: true }).first();
  if (!(await link.count())) { log(`Hinweis: Link „Pokal ${saison}“ nicht gefunden.`); return []; }
  await link.click();
  await page.waitForLoadState('domcontentloaded');
  log(`Downloads Pokal ${saison} geöffnet.`);
  const dokumente = await spieldokumenteLesen(page, context, { pokal: true, log });
  if (!dokumente.length) {
    // Zur Diagnose nur Linktexte ausgeben, keine Adressen.
    const texte = (await page.getByRole('link').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
    log(`  Keine Pokal-Dokumente gelesen. Links auf der Seite: ${[...new Set(texte)].join(' | ')}`);
  }
  return dokumente;
}

// Pokal-Dokument der Mannschaft aus dem Punktspielbetrieb zuordnen ("Jungen 15 Pokal" -> "Jugend 15"),
// damit die Spiele im Dashboard in derselben Liste stehen.
export function alsPokal(d) {
  if (!/Erwachsene|Herren|Damen|Senior|(Jugend|Jungen|Mädchen|Schüler)\D*\d{2}\b/i.test(d.mannschaft)) throw new Error(`Mannschaft nicht erkannt: „${d.mannschaft}“`);
  const kopf = d.mannschaft.replace(/\S*pokal\S*/gi, ' ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  // Nummer aus dem Kopf, sonst aus unserem Mannschaftsnamen in den Spielen ("TV Brühl II").
  const unser = d.spiele.flatMap((s) => [s.heim, s.gast]).find((t) => /^TV Brühl\b/.test(t)) || '';
  const team = /\s[IVX]+$/.test(kopf) ? kopf : unser;
  return { ...d, mannschaft: mannschaftsName(kopf, team), spiele: d.spiele.map((s) => ({ ...s, wettbewerb: 'Pokal' })) };
}
