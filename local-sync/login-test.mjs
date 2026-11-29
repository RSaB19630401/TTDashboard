// Testanmeldung: von Ralf SELBST auszuführen. Liest die Zugangsdaten aus der
// Windows-Anmeldeinformationsverwaltung, meldet sich im sichtbaren Browser an
// und meldet nur "erfolgreich" oder "fehlgeschlagen". Passwörter werden nie ausgegeben.
// Aufruf: npm run login-test -- clicktt   bzw.   npm run login-test -- mytischtennis
import { chromium } from 'playwright';
import { laden, ladenOptional } from './lib/zugang.mjs';

const START = {
  clicktt: 'https://battv.click-tt.de/',
  mytischtennis: 'https://www.mytischtennis.de/',
};
const dienst = process.argv[2] || 'clicktt';
if (!START[dienst]) { console.error('Dienst: clicktt oder mytischtennis'); process.exit(1); }

const { benutzer, passwort } = laden(dienst);
// click-TT: eigene Zugangsdaten für die zweite Anmeldung (click-TT ID), falls hinterlegt.
const idZugang = dienst === 'clicktt' ? ladenOptional('clicktt-id') : null;
if (idZugang) console.log('clicktt-id: eigene Zugangsdaten für die click-TT ID gefunden.');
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
const formularFeld = page.locator('input[type=password]:visible, input[type=email]:visible, form input[type=text]:visible').first();
try {
  await formularFeld.waitFor({ timeout: 20000 });
} catch {
  console.log('Anmeldeformular nicht gefunden. Bitte im Browser selbst zur Anmeldung gehen (60 s).');
  await formularFeld.waitFor({ timeout: 60000 });
}
// Mehrstufig: click-TT leitet ggf. zur "click-TT ID" (ttde-id.liga.nu, OAuth2) weiter,
// dort ist der Benutzername vorbefüllt und das Passwort wird abgefragt.
for (let stufe = 1; stufe <= 3; stufe++) {
  const pwFeld = page.locator('input[type=password]:visible').first();
  const nutzerFeld = page.locator('input[type=email]:visible, input[type=text]:visible, input:not([type]):visible').first();
  const hatPw = await pwFeld.count();
  if (!hatPw && !(await nutzerFeld.count())) break;
  const nutzeId = idZugang && new URL(page.url()).host.includes('ttde-id');
  const z = nutzeId ? idZugang : { benutzer, passwort };
  if ((await nutzerFeld.count()) && !(await nutzerFeld.inputValue())) await nutzerFeld.fill(z.benutzer);
  if (hatPw) await pwFeld.fill(z.passwort);
  console.log(`Stufe ${stufe}: ${new URL(page.url()).host} – ${hatPw ? 'Benutzer + Passwort' : 'nur Benutzer'} übermittelt (Eintrag ${nutzeId ? 'clicktt-id' : dienst})`);
  const absenden = page.getByRole('button', { name: /log ?in|anmelden|weiter|next/i }).first();
  await Promise.all([
    page.waitForLoadState('networkidle').catch(() => {}),
    (await absenden.count()) ? absenden.click() : (hatPw ? pwFeld : nutzerFeld).press('Enter'),
  ]);
  await page.waitForTimeout(3000);
  const meldung = await page.locator('.alert, .error, .kc-feedback-text, [role=alert]').first().innerText().catch(() => '');
  if (meldung.trim()) console.log(`  Meldung der Seite: ${meldung.trim().slice(0, 120)}`);
  if (hatPw && !(await page.locator('input[type=password]:visible').count())) break;
}
const nochFormular = await page.locator('input[type=password]:visible').count();
const fehler = await page.getByText(/ungültig|falsch|invalid|fehlgeschlagen/i).count();
if (!nochFormular && !fehler) console.log(`${dienst}: Anmeldung ERFOLGREICH, zurück auf ${new URL(page.url()).host}`);
else if (/captcha/i.test(await page.content())) console.log(`${dienst}: Captcha erkannt, automatische Anmeldung nicht möglich.`);
else console.log(`${dienst}: Anmeldung FEHLGESCHLAGEN oder weitere Abfrage (z. B. Zwei-Faktor). Bitte Browser ansehen.`);
console.log('Browser schließt in 20 Sekunden.');
await page.waitForTimeout(20000);
await browser.close();
