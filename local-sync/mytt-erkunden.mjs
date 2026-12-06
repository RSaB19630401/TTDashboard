// Einmalige Erkundung für den TTR-Abruf. Von Ralf SELBST auszuführen (npm run mytt-erkunden).
// Öffnet myTischtennis mit dem gespeicherten Browserprofil. Falls nötig meldest du dich selbst an
// (Captcha klickst du selbst). Dann öffnest du die Seite, auf der du die aktuellen TTR-Werte
// unserer Vereinsspieler siehst, und drückst in PowerShell Enter. Das Skript speichert Adresse und
// Seiteninhalt nach out/mytt-erkundung/ (nicht im Repo). Es klickt selbst nichts an und meldet sich nicht an.
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { chromium } from 'playwright';
import { PROFIL, istAngemeldet } from './mytt-sitzung.mjs';

const ZIEL = new URL('./out/mytt-erkundung/', import.meta.url);
await mkdir(ZIEL, { recursive: true });
const frage = createInterface({ input: process.stdin, output: process.stdout });
const context = await chromium.launchPersistentContext(PROFIL, { headless: false });
const page = context.pages()[0] || await context.newPage();
await page.goto('https://www.mytischtennis.de/');
if (!(await istAngemeldet(page).catch(() => false))) {
  console.log('Du bist bei myTischtennis nicht angemeldet. Bitte im Browser selbst anmelden (Captcha selbst klicken).');
  await frage.question('Wenn du angemeldet bist, hier Enter drücken … ');
}
// Ralfs Vereins-TTR-Rangliste (Verein 802, BaTTV, aktuelle Werte); wird direkt geöffnet.
const RANGLISTE = 'https://www.mytischtennis.de/rankings/andro-rangliste?continent=all&country=Deutschland&all-players=on&as=all&clubnr=802&fednickname=BaTTV&gender=all&current-ranking=yes&ttr-range=100%3B3000&birth-range=1926%3B2021';
await page.goto(RANGLISTE);
console.log('Die TTR-Rangliste des Vereins ist geöffnet. Falls weitere Seiten (Blättern) nötig sind, kannst du sie nacheinander öffnen.');
let n = 0;
for (;;) {
  const a = await frage.question('\nWenn die Liste vollständig geladen ist, Enter drücken zum Speichern (oder „fertig“ + Enter zum Beenden): ');
  if (/^fertig/i.test(a.trim())) break;
  n++;
  const seite = context.pages().at(-1);
  await seite.waitForLoadState('networkidle').catch(() => {});
  const url = seite.url();
  const html = await seite.content();
  await writeFile(new URL(`seite-${n}.html`, ZIEL), html);
  await writeFile(new URL(`seite-${n}.url.txt`, ZIEL), url + '\n');
  const ttrTreffer = (html.match(/TTR/g) || []).length;
  console.log(`Gespeichert: out/mytt-erkundung/seite-${n}.html (${url.split('?')[0]}, ${ttrTreffer}× „TTR“ auf der Seite)`);
}
frage.close();
await context.close();
console.log('Fertig. Die Dateien bleiben auf deinem PC, im Repo landet nichts.');
