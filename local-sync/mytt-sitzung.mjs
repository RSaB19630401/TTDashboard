// myTischtennis-Sitzung herstellen. Von Ralf SELBST auszuführen.
// myTischtennis verlangt beim Login ein Captcha: Das Skript füllt E-Mail und Passwort
// aus der Windows-Anmeldeinformationsverwaltung aus, das Captcha klickst du selbst.
// Die Sitzung bleibt im lokalen Browserprofil (local-sync/profil/mytischtennis) gespeichert
// und wird von späteren Abrufen wiederverwendet, solange myTischtennis sie gültig lässt.
import { chromium } from 'playwright';
import { laden } from './lib/zugang.mjs';
import { PROFIL } from './lib/mytt-ttr.mjs';

export { PROFIL };
const START = 'https://www.mytischtennis.de/';

export async function istAngemeldet(page) {
  return (await page.getByText(/abmelden|logout|log out|mein profil|willkommen zurück/i).count()) > 0;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('mytt-sitzung.mjs')) {
  const context = await chromium.launchPersistentContext(PROFIL, { headless: false });
  const page = context.pages()[0] || await context.newPage();
  await page.goto(START);
  await page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 1500 }).catch(() => {});

  if (await istAngemeldet(page)) {
    console.log('myTischtennis: Sitzung ist noch gültig, nichts zu tun.');
  } else {
    const { benutzer, passwort } = laden('mytischtennis');
    // Login öffnet sich über das Personen-Symbol oben rechts (Icon-Button ohne Text).
    const kandidaten = [
      page.getByRole('button', { name: /log ?in|anmelden|konto|account|profil|benutzer|user/i }),
      page.getByRole('link', { name: /log ?in|anmelden|konto|account|profil|benutzer|user/i }),
      page.locator('header button:has(svg), header a:has(svg)').last(),
    ];
    for (const k of kandidaten) {
      if (await page.locator('input[type=password]:visible').count()) break;
      await k.first().click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(750);
    }
    const pw = page.locator('input[type=password]:visible').first();
    if (!(await pw.count())) console.log('Bitte oben rechts auf das Personen-Symbol klicken, ich warte auf das Anmeldefenster (bis zu 2 Minuten).');
    try {
      await pw.waitFor({ timeout: 120000 });
      await page.locator('input[type=email]:visible, input[name*=mail i]:visible, input[type=text]:visible').first().fill(benutzer);
      await pw.fill(passwort);
      console.log('E-Mail und Passwort sind eingetragen.');
    } catch {
      console.log('Anmeldefenster nicht erschienen – bitte selbst anmelden.');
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
