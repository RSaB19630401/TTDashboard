// Einmalige Erkundung für die Turnierbilanzen. Von Ralf SELBST auszuführen (npm run turniere-erkunden).
// Öffnet myTischtennis mit dem gespeicherten Browserprofil. Falls nötig meldest du dich selbst an
// (das Captcha klickst du selbst). Dann öffnest du nacheinander die Seiten, die das Skript nennt,
// und drückst jeweils in PowerShell Enter. Gespeichert werden Adresse, Seiteninhalt, sichtbarer Text
// und alle Datenantworten (JSON) von myTischtennis. Das Skript klickt selbst nichts an.
// Ziel: out/mytt-turniere/ oder der mit --ziel "<Ordner>" angegebene Ordner (nicht im Repo).
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { chromium } from 'playwright';
import { PROFIL, istAngemeldet } from './mytt-sitzung.mjs';

const i = process.argv.indexOf('--ziel');
const ZIEL = resolve(i > 0 && process.argv[i + 1] ? process.argv[i + 1] : 'out/mytt-turniere');
await mkdir(ZIEL, { recursive: true });

const frage = createInterface({ input: process.stdin, output: process.stdout });
const context = await chromium.launchPersistentContext(PROFIL, { headless: false });

// Alle JSON-Antworten von myTischtennis mitschneiden (die neue Seite lädt Daten oft nachträglich).
let antworten = [];
context.on('response', async (res) => {
  try {
    const url = res.url();
    if (!/mytischtennis\.de/.test(url)) return;
    const typ = res.headers()['content-type'] || '';
    if (!/json|turbo-stream|x-script/.test(typ) && !/_data=|\.data(\?|$)/.test(url)) return;
    const body = await res.text();
    if (body.length > 20) antworten.push({ url, status: res.status(), typ, body });
  } catch { /* Antwort nicht lesbar */ }
});

const page = context.pages()[0] || await context.newPage();
await page.goto('https://www.mytischtennis.de/');
await page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 1500 }).catch(() => {});
if (!(await istAngemeldet(page).catch(() => false))) {
  console.log('Du bist bei myTischtennis nicht angemeldet. Bitte im Browser selbst anmelden (Captcha selbst klicken).');
  await frage.question('Wenn du angemeldet bist, hier Enter drücken … ');
}

const schritte = [
  'DEINE EIGENE TTR-Historie öffnen (persönlicher Bereich → „Zur TTR-Historie“), Zeitraum 12 Monate, alle Spiele.',
  'Deine TTR-Historie mit Filter „nur Turniere“ (falls es den Filter gibt).',
  'Das SPIELERPROFIL eines anderen Vereinsmitglieds, das in den letzten 12 Monaten ein Turnier gespielt hat (z. B. über die Vereinsrangliste → Name → Spielerprofil).',
  'Die TTR-HISTORIE dieses anderen Vereinsmitglieds (vom Spielerprofil aus).',
  'Optional: die TTR-Historie eines Vereinsmitglieds, bei dem du KEINE Spiele siehst (falls dir eins auffällt).',
];
await page.goto('https://www.mytischtennis.de/rankings/ttr-historie?show=everything').catch(() => {});
let n = 0;
for (const s of schritte) {
  n++;
  console.log(`\nSchritt ${n}: ${s}`);
  const a = await frage.question('Wenn die Seite vollständig geladen ist, Enter drücken (oder „weiter“ zum Überspringen, „fertig“ zum Beenden): ');
  if (/^fertig/i.test(a.trim())) break;
  if (/^weiter/i.test(a.trim())) { antworten = []; continue; }
  const seite = context.pages().at(-1);
  await seite.waitForLoadState('networkidle').catch(() => {});
  const url = seite.url();
  await writeFile(join(ZIEL, `schritt-${n}.url.txt`), url + '\n');
  await writeFile(join(ZIEL, `schritt-${n}.html`), await seite.content());
  await writeFile(join(ZIEL, `schritt-${n}.text.txt`), await seite.locator('body').innerText().catch(() => ''));
  await writeFile(join(ZIEL, `schritt-${n}.daten.json`), JSON.stringify(antworten, null, 1));
  console.log(`Gespeichert: schritt-${n}.* (${url.split('?')[0]}, ${antworten.length} Datenantworten)`);
  antworten = [];
}
frage.close();
await context.close();
console.log(`Fertig. Die Dateien liegen in ${ZIEL} (nicht im Repo).`);
