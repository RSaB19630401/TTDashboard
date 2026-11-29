// Fragt Benutzername und Passwort lokal ab (Passwort unsichtbar) und speichert sie
// in der Windows-Anmeldeinformationsverwaltung. Nichts wird in Dateien geschrieben.
import { speichern } from './lib/zugang.mjs';
import { frage, frageVersteckt, zwischenablage } from './lib/eingabe.mjs';

const ausAblage = process.argv.includes('--zwischenablage');

// Ohne Argument alle Dienste; mit Argument nur diesen, z. B. "npm run zugang -- clicktt".
const DIENSTE = ['clicktt', 'clicktt-id', 'mytischtennis', 'pindienst'];
const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const auswahl = arg ? [arg] : DIENSTE;
if (!auswahl.every((d) => DIENSTE.includes(d))) { console.error(`Unbekannter Dienst. Erlaubt: ${DIENSTE.join(', ')}`); process.exit(1); }

for (const dienst of auswahl) {
  const benutzer = await frage(`${dienst} – Benutzername/E-Mail (leer = überspringen): `);
  if (!benutzer) continue;
  let p1, p2;
  if (ausAblage) {
    await frage(`${dienst} – Passwort jetzt in die Zwischenablage kopieren, dann Enter: `);
    p1 = p2 = await zwischenablage();
  } else {
    p1 = await frageVersteckt(`${dienst} – Passwort: `);
    p2 = await frageVersteckt(`${dienst} – Passwort wiederholen: `);
  }
  if (p1 !== p2) { console.log(`${dienst}: Die Eingaben stimmen nicht überein, nichts gespeichert.`); continue; }
  speichern(dienst, benutzer, p1);
  console.log(`${dienst}: gespeichert (${[...p1].length} Zeichen).`);
}
process.exit(0);
