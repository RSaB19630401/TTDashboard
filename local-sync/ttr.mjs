// Tagesaktueller TTR aller Vereinsspieler aus myTischtennis (Premium) ins Dashboard laden.
// Von Ralf SELBST auszuführen (npm run ttr), z. B. einmal pro Woche.
// Nutzt die gespeicherte myTischtennis-Sitzung (local-sync/profil/mytischtennis). Ist sie abgelaufen,
// meldest du dich im geöffneten Browser selbst an und klickst das Captcha selbst. Das Skript klickt kein Captcha.
import { chromium } from 'playwright';
import { PROFIL, istAngemeldet } from './mytt-sitzung.mjs';
import { RANGLISTE, parseRanglisteTabelle } from '../worker/src/mytt.js';
import { hochladen } from './lib/upload.mjs';

const nurPruefen = process.argv.includes('--nur-pruefen');
const context = await chromium.launchPersistentContext(PROFIL, { headless: false });
try {
  const page = context.pages()[0] || await context.newPage();
  await page.goto(RANGLISTE);
  await page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 1500 }).catch(() => {});
  const leseTabelle = async () => {
    await page.locator('table th').last().waitFor({ timeout: 30000 });
    return parseRanglisteTabelle(await page.content());
  };
  let ergebnis = await leseTabelle();
  if (ergebnis.wert !== 'TTR') {
    console.log('myTischtennis zeigt nur den Q-TTR, du bist vermutlich nicht angemeldet.');
    console.log('Bitte im geöffneten Browser oben rechts anmelden und das Captcha selbst klicken (bis zu 3 Minuten).');
    const bis = Date.now() + 180000;
    while (Date.now() < bis && !(await istAngemeldet(page).catch(() => false))) await page.waitForTimeout(1000);
    await page.goto(RANGLISTE);
    ergebnis = await leseTabelle();
  }
  if (ergebnis.wert !== 'TTR') throw new Error('Die Rangliste zeigt keine Spalte „TTR“. Ist das Konto angemeldet und hat Premium?');
  if (ergebnis.spieler.length < 10) throw new Error(`Nur ${ergebnis.spieler.length} Spieler erkannt – Seitenaufbau geändert?`);
  console.log(`${ergebnis.spieler.length} Spieler mit TTR erkannt.`);
  if (nurPruefen) {
    console.log('Nur geprüft, nichts hochgeladen.');
  } else {
    const r = await hochladen({ spieler: ergebnis.spieler }, '/api/admin/ttr');
    console.log(r.ok ? 'TTR-Werte ins Dashboard geladen.' : `Hochladen fehlgeschlagen: ${r.grund}`);
    if (!r.ok) process.exitCode = 1;
  }
} catch (e) {
  console.error(`TTR-Abruf fehlgeschlagen: ${e.message}`);
  process.exitCode = 1;
} finally {
  await context.close();
}
