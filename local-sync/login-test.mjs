// Testanmeldung: von Ralf SELBST auszuführen. Liest die Zugangsdaten aus der
// Windows-Anmeldeinformationsverwaltung, meldet sich im sichtbaren Browser an
// und meldet nur "erfolgreich" oder "fehlgeschlagen". Passwörter werden nie ausgegeben.
// Aufruf: npm run login-test -- clicktt   bzw.   npm run login-test -- mytischtennis
import { chromium } from 'playwright';
import { laden } from './lib/zugang.mjs';

const START = {
  clicktt: 'https://battv.click-tt.de/',
  mytischtennis: 'https://www.mytischtennis.de/',
};
const dienst = process.argv[2] || 'clicktt';
if (!START[dienst]) { console.error('Dienst: clicktt oder mytischtennis'); process.exit(1); }

const { benutzer, passwort } = laden(dienst);
console.log(`${dienst}: Zugangsdaten gefunden für ${benutzer.replace(/(.{2}).*(@.*)?/, '$1…$2')}`);

const browser = await chromium.launch({ headless: false });
const page = await browser.newPage();
await page.goto(START[dienst]);

// Cookie-Banner nur notwendige Cookies, falls vorhanden.
await page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 3000 }).catch(() => {});

// Zur Anmeldeseite: Link/Button "Login"/"Anmelden" suchen, sonst manuell.
const pw = page.locator('input[type=password]');
if (!(await pw.count())) {
  await page.getByRole('link', { name: /log ?in|anmelden/i }).or(page.getByRole('button', { name: /log ?in|anmelden/i }))
    .first().click({ timeout: 5000 }).catch(() => {});
}
try {
  await pw.first().waitFor({ timeout: 20000 });
} catch {
  console.log('Anmeldeformular nicht gefunden. Bitte im Browser selbst zur Anmeldung gehen (60 s).');
  await pw.first().waitFor({ timeout: 60000 });
}
const form = pw.first().locator('xpath=ancestor::form[1]');
await form.locator('input[type=email], input[type=text], input:not([type])').first().fill(benutzer);
await pw.first().fill(passwort);
await Promise.all([
  page.waitForLoadState('networkidle').catch(() => {}),
  pw.first().press('Enter'),
]);
await page.waitForTimeout(5000);

const nochFormular = await page.locator('input[type=password]').count();
const fehler = await page.getByText(/ungültig|falsch|invalid|fehlgeschlagen/i).count();
if (!nochFormular && !fehler) console.log(`${dienst}: Anmeldung ERFOLGREICH (Seite: ${new URL(page.url()).host})`);
else if (/captcha/i.test(await page.content())) console.log(`${dienst}: Captcha erkannt, automatische Anmeldung nicht möglich.`);
else console.log(`${dienst}: Anmeldung FEHLGESCHLAGEN oder weitere Abfrage (z. B. Zwei-Faktor). Bitte Browser ansehen.`);
console.log('Browser schließt in 20 Sekunden.');
await page.waitForTimeout(20000);
await browser.close();
