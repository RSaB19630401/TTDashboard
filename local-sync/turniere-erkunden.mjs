// Einmalige Erkundung für die Turnierbilanzen. Von Ralf SELBST auszuführen (npm run turniere-erkunden).
// Öffnet myTischtennis mit dem gespeicherten Browserprofil. Falls nötig meldest du dich selbst an
// (das Captcha klickst du selbst). Danach läuft das Skript selbst: eigene TTR-Historie (12 Monate, nur Turniere),
// Jugend-Rangliste des Vereins, dann Spielerprofil und TTR-Historie des ersten Jugendlichen.
// Klappt ein Klick nicht, bittet es dich, ihn selbst zu machen, und wartet auf Enter.
// Gespeichert werden Adresse, Seiteninhalt, sichtbarer Text und alle Datenantworten von myTischtennis.
// Ziel: out/mytt-turniere/ oder der mit --ziel "<Ordner>" angegebene Ordner (nicht im Repo).
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { chromium } from 'playwright';
import { PROFIL, istAngemeldet } from './mytt-sitzung.mjs';

const i = process.argv.indexOf('--ziel');
const ZIEL = resolve(i > 0 && process.argv[i + 1] ? process.argv[i + 1] : 'out/mytt-turniere');
await mkdir(ZIEL, { recursive: true });
const JUGEND = 'https://www.mytischtennis.de/rankings/andro-rangliste?' + new URLSearchParams({
  continent: 'all', country: 'Deutschland', 'all-players': 'on', as: 'all', clubnr: '802', fednickname: 'BaTTV',
  gender: 'all', 'current-ranking': 'yes', 'ttr-range': '100;3000', 'birth-range': '2008;2021',
});

const frage = createInterface({ input: process.stdin, output: process.stdout });
const context = await chromium.launchPersistentContext(PROFIL, { headless: false });

// Alle Seiten- und Datenantworten von myTischtennis mitschneiden (keine Bilder, Schriften, Skripte, Werbung).
let antworten = [];
context.on('response', async (res) => {
  try {
    const url = res.url();
    if (!/^https:\/\/(www\.)?mytischtennis\.de\//.test(url)) return;
    const art = res.request().resourceType();
    if (!['document', 'xhr', 'fetch'].includes(art)) return;
    const body = await res.text();
    antworten.push({ url, art, status: res.status(), typ: res.headers()['content-type'] || '', body: body.slice(0, 400000) });
  } catch { /* Antwort nicht lesbar */ }
});

const page = context.pages()[0] || await context.newPage();
const warte = (ms) => page.waitForTimeout(ms);
const cookies = () => page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 1500 }).catch(() => {});
async function klick(beschreibung, ...kandidaten) {
  for (const k of kandidaten) {
    try { await k.first().click({ timeout: 4000 }); await page.waitForLoadState('networkidle').catch(() => {}); await warte(1500); return true; } catch { /* nächster */ }
  }
  console.log(`Konnte nicht automatisch klicken: ${beschreibung}`);
  await frage.question('Bitte im Browser selbst klicken, dann hier Enter drücken … ');
  return false;
}
async function ganzNachUnten(p = context.pages().at(-1)) {
  for (let k = 0; k < 15; k++) { await p.mouse.wheel(0, 2500); await p.waitForTimeout(400); }
  await p.waitForLoadState('networkidle').catch(() => {});
}
// Auswahl über <select> (falls die Filter Auswahllisten sind), sonst Klick auf den Text.
async function waehle(p, text) {
  const sel = p.locator('select').filter({ has: p.locator('option', { hasText: text }) });
  if (await sel.count()) {
    await sel.first().selectOption({ label: text }).catch(() => {});
    await p.waitForTimeout(800);
    return true;
  }
  return klick(`„${text}“`, p.getByText(text, { exact: true }), p.getByLabel(text));
}
let n = 0;
async function speichern(name) {
  n++;
  const p = context.pages().at(-1);
  await p.waitForLoadState('networkidle').catch(() => {});
  const url = p.url();
  await writeFile(join(ZIEL, `${n}-${name}.url.txt`), url + '\n');
  await writeFile(join(ZIEL, `${n}-${name}.html`), await p.content());
  await writeFile(join(ZIEL, `${n}-${name}.text.txt`), await p.locator('body').innerText().catch(() => ''));
  await writeFile(join(ZIEL, `${n}-${name}.daten.json`), JSON.stringify(antworten, null, 1));
  console.log(`Gespeichert: ${n}-${name}.* (${url.split('?')[0]}, ${antworten.length} Antworten)`);
  antworten = [];
}

try {
  await page.goto('https://www.mytischtennis.de/');
  await cookies();
  if (!(await istAngemeldet(page).catch(() => false))) {
    console.log('Du bist bei myTischtennis nicht angemeldet. Bitte im Browser selbst anmelden (Captcha selbst klicken).');
    await frage.question('Wenn du angemeldet bist, hier Enter drücken … ');
  }

  // 1. Eigene TTR-Historie: Letzte 12 Monate, Nur Turniere, Anzeigen.
  antworten = [];
  await page.goto('https://www.mytischtennis.de/rankings/ttr-historie?show=everything');
  await cookies();
  await page.waitForLoadState('networkidle').catch(() => {});
  await speichern('eigene-historie-start');
  await waehle(page, 'Letzte 12 Monate');
  await waehle(page, 'Nur Turniere');
  await klick('„Anzeigen“', page.getByRole('button', { name: /^anzeigen$/i }), page.getByText('Anzeigen', { exact: true }));
  await ganzNachUnten(page);
  await speichern('eigene-historie-turniere');

  // 2. Jugend-Rangliste des Vereins.
  await page.goto(JUGEND);
  await cookies();
  await page.locator('table th').last().waitFor({ timeout: 30000 }).catch(() => {});
  await speichern('jugend-rangliste');

  // 3. Spielerprofil des ersten Jugendlichen (Name anklicken → Popup → Spielerprofil).
  const erster = page.locator('table tbody tr').first().locator('td').nth(2);
  await klick('den ersten Namen in der Jugend-Rangliste', erster.locator('a, button, span[class*=cursor]'), erster);
  await speichern('popup');
  const vorher = context.pages().length;
  await klick('den Link „Spielerprofil“ im Popup',
    page.getByRole('link', { name: /spielerprofil|zum profil|profil/i }), page.getByText(/spielerprofil/i));
  if (context.pages().length > vorher) await context.pages().at(-1).waitForLoadState('networkidle').catch(() => {});
  await speichern('spielerprofil');

  // 4. TTR-Historie dieses Spielers, wieder 12 Monate, nur Turniere.
  const p = context.pages().at(-1);
  await klick('den Link zur TTR-Historie im Spielerprofil',
    p.getByRole('link', { name: /ttr-historie/i }), p.getByRole('button', { name: /ttr-historie/i }), p.getByText(/zur ttr-historie/i));
  await speichern('spieler-historie-start');
  const q = context.pages().at(-1);
  await waehle(q, 'Letzte 12 Monate');
  await waehle(q, 'Nur Turniere');
  await klick('„Anzeigen“', q.getByRole('button', { name: /^anzeigen$/i }), q.getByText('Anzeigen', { exact: true }));
  await ganzNachUnten(q);
  await speichern('spieler-historie-turniere');
} catch (e) {
  console.error(`Abgebrochen: ${e.message}`);
  await speichern('abbruch').catch(() => {});
} finally {
  frage.close();
  await context.close();
  console.log(`Fertig. Die Dateien liegen in ${ZIEL} (nicht im Repo).`);
}
