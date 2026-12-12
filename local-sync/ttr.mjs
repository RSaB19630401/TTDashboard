// Tagesaktueller TTR aller Vereinsspieler aus myTischtennis (Premium) ins Dashboard laden.
// Von Ralf SELBST auszuführen (npm run ttr), z. B. einmal pro Woche.
// Nutzt die gespeicherte myTischtennis-Sitzung (local-sync/profil/mytischtennis). Ist sie abgelaufen,
// meldest du dich im geöffneten Browser selbst an und klickst das Captcha selbst. Das Skript klickt kein Captcha.
import { chromium } from 'playwright';
import { istAngemeldet } from './mytt-sitzung.mjs';
import { profilOeffnen, ranglisteLesen, ttrBewerten } from './lib/mytt-ttr.mjs';
import { hochladen } from './lib/upload.mjs';

const nurPruefen = process.argv.includes('--nur-pruefen');
const context = await profilOeffnen(chromium, { sichtbar: true });
try {
  const page = context.pages()[0] || await context.newPage();
  let ergebnis = ttrBewerten(await ranglisteLesen(page));
  if (ergebnis.status === 'abgelaufen') {
    console.log('myTischtennis zeigt nur den Q-TTR, du bist vermutlich nicht angemeldet.');
    console.log('Bitte im geöffneten Browser oben rechts anmelden und das Captcha selbst klicken (bis zu 3 Minuten).');
    const bis = Date.now() + 180000;
    while (Date.now() < bis && !(await istAngemeldet(page).catch(() => false))) await page.waitForTimeout(1000);
    ergebnis = ttrBewerten(await ranglisteLesen(page));
  }
  if (ergebnis.status === 'abgelaufen') throw new Error('Die Rangliste zeigt keine Spalte „TTR“. Ist das Konto angemeldet und hat Premium?');
  if (ergebnis.status !== 'ok') throw new Error(ergebnis.grund);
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
