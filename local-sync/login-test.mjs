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
  if (await page.getByText(/abmelden|logout|log out/i).count()) {
    console.log(`${dienst}: bereits angemeldet (Abmelden-Link sichtbar).`);
    await browser.close();
    process.exit(0);
  }
  console.log(`Anmeldeformular nicht gefunden auf ${page.url().split('?')[0]}. Bitte im Browser selbst zur Anmeldeseite gehen (60 s).`);
  await formularFeld.waitFor({ timeout: 60000 });
}
// Mehrstufig: click-TT leitet ggf. zur "click-TT ID" (ttde-id.liga.nu, OAuth2) weiter,
// dort ist der Benutzername vorbefüllt und das Passwort wird abgefragt.
// Wartet, bis die nächste Anmeldeseite bereit ist (leeres sichtbares Feld) oder die Anmeldung durch ist.
let pwAbgeschickt = false;
const pwHosts = new Set(); // nie zweimal auf derselben Seite versuchen (Kontosperre vermeiden)
async function naechsteStufe(timeoutMs) {
  const bis = Date.now() + timeoutMs;
  while (Date.now() < bis) {
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    const pwFeld = page.locator('input[type=password]:visible').first();
    if ((await pwFeld.count()) && !(await pwFeld.inputValue().catch(() => 'x'))) return 'formular';
    const host = new URL(page.url()).host;
    if (pwAbgeschickt && !(await pwFeld.count()) && !host.includes('ttde-id')) return 'fertig';
    await page.waitForTimeout(500);
  }
  return 'zeitueberschreitung';
}

for (let stufe = 1; stufe <= 4; stufe++) {
  const zustand = stufe === 1 ? 'formular' : await naechsteStufe(20000);
  if (zustand !== 'formular') { console.log(`Nach Stufe ${stufe - 1}: ${zustand}`); break; }
  if (pwHosts.has(new URL(page.url()).host) && (await page.locator('input[type=password]:visible').count())) {
    console.log(`Passwort wurde auf ${new URL(page.url()).host} abgelehnt – kein weiterer Versuch.`);
    break;
  }
  const pwFeld = page.locator('input[type=password]:visible').first();
  const nutzerFeld = page.locator('form input[type=email]:visible, form input[type=text]:visible, form input:not([type]):visible').first();
  const hatPw = await pwFeld.count();
  const nutzeId = idZugang && new URL(page.url()).host.includes('ttde-id');
  const z = nutzeId ? idZugang : { benutzer, passwort };
  if ((await nutzerFeld.count()) && !(await nutzerFeld.inputValue())) await nutzerFeld.fill(z.benutzer);
  if (hatPw) await pwFeld.fill(z.passwort);
  const pwGesetzt = hatPw ? [...(await pwFeld.inputValue())].length : 0;
  console.log(`Stufe ${stufe}: ${new URL(page.url()).host} – ${hatPw ? `Passwort eingetragen (${pwGesetzt} Zeichen)` : 'nur Benutzer'} (Eintrag ${nutzeId ? 'clicktt-id' : dienst})`);
  const absenden = page.locator('form').filter({ has: hatPw ? pwFeld : nutzerFeld })
    .locator('button[type=submit], input[type=submit], button').first();
  const hostVorher = new URL(page.url()).host; // vor dem Absenden merken, danach wird ggf. weitergeleitet
  if (await absenden.count()) await absenden.click(); else await (hatPw ? pwFeld : nutzerFeld).press('Enter');
  if (hatPw) { pwAbgeschickt = true; pwHosts.add(hostVorher); }
  await page.waitForTimeout(1500);
  const meldung = await page.locator('.alert, .error, .kc-feedback-text, [role=alert]').first().innerText().catch(() => '');
  if (meldung.trim()) console.log(`  Meldung der Seite: ${meldung.trim().slice(0, 120)}`);
}
const nochFormular = await page.locator('input[type=password]:visible').count();
const fehler = await page.getByText(/ungültig|falsch|invalid|fehlgeschlagen/i).count();
if (!nochFormular && !fehler) console.log(`${dienst}: Anmeldung ERFOLGREICH, zurück auf ${new URL(page.url()).host}`);
else if (/captcha/i.test(await page.content())) console.log(`${dienst}: Captcha erkannt, automatische Anmeldung nicht möglich.`);
else console.log(`${dienst}: Anmeldung FEHLGESCHLAGEN oder weitere Abfrage (z. B. Zwei-Faktor). Bitte Browser ansehen.`);
console.log('Browser schließt in 20 Sekunden.');
await page.waitForTimeout(20000);
await browser.close();
