// Einmalige Kalibrierung: Öffnet einen sichtbaren Browser. Ralf meldet sich SELBST an
// und klickt sich bis zum Download des Spielcode-PDFs durch. Aufgezeichnet werden nur
// besuchte Seiten und angeklickte Elemente (Text, ID, Name) – niemals Eingabewerte.
// Ergebnis: out/kalibrierung.json (zum Weitergeben) und das PDF in out/ (bleibt lokal).
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { bereinigeSchritt } from './lib/protokoll.mjs';

const START = process.argv[2] || 'https://battv.click-tt.de/';
const schritte = [];
await mkdir('out', { recursive: true });

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ acceptDownloads: true });
await context.exposeBinding('__ttSchritt', (_src, s) => schritte.push(bereinigeSchritt(s)));
await context.addInitScript(() => {
  const info = (el) => ({
    tag: el.tagName, id: el.id, name: el.getAttribute('name'), inputTyp: el.getAttribute('type'),
    rolle: el.getAttribute('role'), text: (el.innerText || el.value && el.type === 'submit' && el.value || '').trim(),
    href: el.closest('a')?.href,
  });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a,button,input,[role=button]') || e.target;
    window.__ttSchritt({ typ: 'klick', ...info(el) });
  }, true);
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('input,select,textarea')) window.__ttSchritt({ typ: 'eingabe', ...info(el), text: '' });
  }, true);
});

const page = await context.newPage();
page.on('framenavigated', (f) => { if (f === page.mainFrame()) schritte.push(bereinigeSchritt({ typ: 'seite', url: f.url() })); });
page.on('download', async (d) => {
  const ziel = `out/${d.suggestedFilename()}`;
  await d.saveAs(ziel);
  schritte.push(bereinigeSchritt({ typ: 'download', url: d.url(), text: d.suggestedFilename() }));
  console.log(`PDF gespeichert: ${ziel}`);
});

console.log('Bitte im Browser anmelden und das Spielcode-PDF herunterladen. Danach das Browserfenster schließen.');
await page.goto(START);
await new Promise((r) => browser.on('disconnected', r));
await writeFile('out/kalibrierung.json', JSON.stringify(schritte, null, 2));
console.log('Fertig: out/kalibrierung.json (enthält keine Passwörter oder Eingaben).');
