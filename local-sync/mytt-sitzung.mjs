// myTischtennis-Sitzung herstellen. Von Ralf SELBST auszuführen.
// myTischtennis verlangt beim Login ein Captcha: Das Skript füllt E-Mail und Passwort
// aus der Windows-Anmeldeinformationsverwaltung aus, das Captcha klickst du selbst.
// Die Sitzung bleibt im lokalen Browserprofil (local-sync/profil/mytischtennis) gespeichert
// und wird von späteren Abrufen wiederverwendet, solange myTischtennis sie gültig lässt.
import { chromium } from 'playwright';
import { laden } from './lib/zugang.mjs';

export const PROFIL = 'profil/mytischtennis';
const START = 'https://www.mytischtennis.de/';

export async function istAngemeldet(page) {
  return (await page.getByText(/abmelden|logout|log out|mein profil/i).count()) > 0;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('mytt-sitzung.mjs')) {
  const context = await chromium.launchPersistentContext(PROFIL, { headless: false });
  const page = context.pages()[0] || await context.newPage();
  await page.goto(START);
  await page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 3000 }).catch(() => {});

  if (await istAngemeldet(page)) {
    console.log('myTischtennis: Sitzung ist noch gültig, nichts zu tun.');
  } else {
    const { benutzer, passwort } = laden('mytischtennis');
    await page.getByRole('link', { name: /log ?in|anmelden/i }).or(page.getByRole('button', { name: /log ?in|anmelden/i }))
      .first().click({ timeout: 5000 }).catch(() => {});
    const pw = page.locator('input[type=password]:visible').first();
    try {
      await pw.waitFor({ timeout: 15000 });
      await page.locator('input[type=email]:visible, input[name*=mail i]:visible, input[type=text]:visible').first().fill(benutzer);
      await pw.fill(passwort);
      console.log('E-Mail und Passwort sind eingetragen.');
    } catch {
      console.log('Anmeldefenster nicht gefunden – bitte selbst öffnen und anmelden.');
    }
    console.log('Bitte jetzt im Browser das Captcha anklicken und auf Login drücken (bis zu 3 Minuten).');
    const bis = Date.now() + 180000;
    while (Date.now() < bis && !(await istAngemeldet(page).catch(() => false))) await page.waitForTimeout(1000);
    console.log(await istAngemeldet(page).catch(() => false)
      ? 'myTischtennis: angemeldet, Sitzung gespeichert.'
      : 'myTischtennis: Anmeldung nicht erkannt. Bitte erneut versuchen.');
  }
  await context.close();
}
