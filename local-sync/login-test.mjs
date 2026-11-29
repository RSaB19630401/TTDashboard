// Testanmeldung: von Ralf SELBST auszuführen. Liest die Zugangsdaten aus der
// Windows-Anmeldeinformationsverwaltung, meldet sich im sichtbaren Browser an
// und meldet nur "erfolgreich" oder "fehlgeschlagen". Passwörter werden nie ausgegeben.
// Aufruf: npm run login-test -- clicktt   bzw.   npm run login-test -- mytischtennis
import { chromium } from 'playwright';
import { laden, ladenOptional } from './lib/zugang.mjs';
import { anmelden } from './lib/login.mjs';

const START = {
  clicktt: 'https://battv.click-tt.de/',
  mytischtennis: 'https://www.mytischtennis.de/',
};
process.on('uncaughtException', (e) => {
  if (/has been closed/.test(e.message)) { console.log('Browser wurde geschlossen, Test abgebrochen.'); process.exit(1); }
  throw e;
});
const dienst = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'clicktt';
const startArg = process.argv.find((a) => a.startsWith('--start='));
if (!START[dienst]) { console.error('Dienst: clicktt oder mytischtennis'); process.exit(1); }

const { benutzer, passwort } = laden(dienst);
// click-TT: eigene Zugangsdaten für die zweite Anmeldung (click-TT ID), falls hinterlegt.
const idZugang = dienst === 'clicktt' ? ladenOptional('clicktt-id') : null;
if (idZugang) console.log('clicktt-id: eigene Zugangsdaten für die click-TT ID gefunden.');
console.log(`${dienst}: Zugangsdaten gefunden für ${benutzer.replace(/(.{2}).*(@.*)?/, '$1…$2')}`);

const browser = await chromium.launch({ headless: false });
const page = await browser.newPage();
await page.goto(startArg ? startArg.slice(8) : START[dienst]);

const ergebnis = await anmelden(page, { dienst, benutzer, passwort, idZugang });
if (ergebnis === 'bereits') { await browser.close(); process.exit(0); }
console.log('Browser schließt in 10 Sekunden.');
await page.waitForTimeout(10000);
await browser.close();
