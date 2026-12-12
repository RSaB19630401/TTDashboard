// Tagesaktueller TTR aus myTischtennis (Premium) mit der gespeicherten Sitzung im lokalen Browserprofil.
// Wird vom nächtlichen Sync (ohne Fenster) und von `npm run ttr` (mit Fenster) genutzt.
// Das Captcha wird nie automatisch bearbeitet: Ist die Sitzung abgelaufen, meldet der Abruf das nur.
import { fileURLToPath } from 'node:url';
import { RANGLISTE, parseRanglisteTabelle } from '../../worker/src/mytt.js';

// Absolut, damit die Windows-Aufgabe unabhängig vom Arbeitsordner dasselbe Profil nutzt.
export const PROFIL = fileURLToPath(new URL('../profil/mytischtennis', import.meta.url));
export const MIN_SPIELER = 10;

// Ordnet das Ergebnis der Rangliste ein. Öffentlich (nicht angemeldet) heißt die Wertespalte „Q-TTR“.
export function ttrBewerten(ergebnis) {
  if (!ergebnis || !ergebnis.wert) return { status: 'fehler', grund: 'Rangliste ohne erkennbare Wertespalte' };
  if (ergebnis.wert === 'Q-TTR') return { status: 'abgelaufen' };
  if (ergebnis.spieler.length < MIN_SPIELER) return { status: 'fehler', grund: `nur ${ergebnis.spieler.length} Spieler erkannt` };
  return { status: 'ok', spieler: ergebnis.spieler };
}

// Öffnet die Vereinsrangliste und liest die Tabelle.
export async function ranglisteLesen(page) {
  await page.goto(RANGLISTE);
  await page.getByRole('button', { name: /nur notwendige|ablehnen|reject/i }).first().click({ timeout: 1500 }).catch(() => {});
  await page.locator('table th').last().waitFor({ timeout: 30000 });
  return parseRanglisteTabelle(await page.content());
}

// Profil öffnen. Ohne Fenster bevorzugt der volle Chromium (gleicher Browser wie beim Anmelden),
// sonst die schlanke Headless-Variante.
export async function profilOeffnen(chromium, { sichtbar = false } = {}) {
  const basis = { headless: !sichtbar, ...(process.env.TT_CHROMIUM ? { executablePath: process.env.TT_CHROMIUM } : {}) };
  if (sichtbar || process.env.TT_CHROMIUM) return chromium.launchPersistentContext(PROFIL, basis);
  try { return await chromium.launchPersistentContext(PROFIL, { ...basis, channel: 'chromium' }); }
  catch { return chromium.launchPersistentContext(PROFIL, basis); }
}

// Nächtlicher Abruf ohne Benutzereingriff. Liefert {status:'ok', spieler} | {status:'abgelaufen'} | {status:'fehler', grund}.
export async function ttrAbrufen(chromium, { sichtbar = false } = {}) {
  let context;
  try {
    context = await profilOeffnen(chromium, { sichtbar });
  } catch (e) {
    // Meist: Profil ist gerade in einem anderen Fenster (npm run mytt-sitzung / ttr) geöffnet.
    return { status: 'fehler', grund: `Browserprofil nicht nutzbar: ${String(e.message).split('\n')[0].slice(0, 120)}` };
  }
  try {
    const page = context.pages()[0] || await context.newPage();
    return ttrBewerten(await ranglisteLesen(page));
  } catch (e) {
    return { status: 'fehler', grund: String(e.message).split('\n')[0].slice(0, 120) };
  } finally {
    await context.close().catch(() => {});
  }
}
