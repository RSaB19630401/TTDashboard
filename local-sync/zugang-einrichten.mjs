// Fragt Benutzername und Passwort lokal ab (Passwort unsichtbar) und speichert sie
// in der Windows-Anmeldeinformationsverwaltung. Nichts wird in Dateien geschrieben.
import { speichern } from './lib/zugang.mjs';
import { frage, frageVersteckt } from './lib/eingabe.mjs';

// Ohne Argument alle Dienste; mit Argument nur diesen, z. B. "npm run zugang -- clicktt".
const DIENSTE = ['clicktt', 'clicktt-id', 'mytischtennis', 'pindienst'];
const auswahl = process.argv[2] ? [process.argv[2]] : DIENSTE;
if (!auswahl.every((d) => DIENSTE.includes(d))) { console.error(`Unbekannter Dienst. Erlaubt: ${DIENSTE.join(', ')}`); process.exit(1); }

for (const dienst of auswahl) {
  const benutzer = await frage(`${dienst} – Benutzername/E-Mail (leer = überspringen): `);
  if (!benutzer) continue;
  const p1 = await frageVersteckt(`${dienst} – Passwort: `);
  const p2 = await frageVersteckt(`${dienst} – Passwort wiederholen: `);
  if (p1 !== p2) { console.log(`${dienst}: Die Eingaben stimmen nicht überein, nichts gespeichert.`); continue; }
  speichern(dienst, benutzer, p1);
  console.log(`${dienst}: gespeichert (${[...p1].length} Zeichen).`);
}
process.exit(0);
