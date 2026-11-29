// Fragt Benutzername und Passwort lokal ab (Passwort unsichtbar) und speichert sie
// in der Windows-Anmeldeinformationsverwaltung. Nichts wird in Dateien geschrieben.
import readline from 'node:readline';
import { speichern } from './lib/zugang.mjs';

function frage(text, versteckt = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (versteckt) rl._writeToOutput = (s) => { if (s.includes(text)) rl.output.write(s); };
    rl.question(text, (a) => { rl.close(); if (versteckt) process.stdout.write('\n'); resolve(a.trim()); });
  });
}

// Ohne Argument alle Dienste; mit Argument nur diesen, z. B. "npm run zugang -- clicktt-id".
const DIENSTE = ["clicktt", "clicktt-id", "mytischtennis", "pindienst"];
const auswahl = process.argv[2] ? [process.argv[2]] : DIENSTE;
if (!auswahl.every((d) => DIENSTE.includes(d))) { console.error(`Unbekannter Dienst. Erlaubt: ${DIENSTE.join(", ")}`); process.exit(1); }
for (const dienst of auswahl) {
  const benutzer = await frage(`${dienst} – Benutzername/E-Mail (leer = überspringen): `);
  if (!benutzer) continue;
  const passwort = await frage(`${dienst} – Passwort: `, true);
  speichern(dienst, benutzer, passwort);
  console.log(`${dienst}: gespeichert in der Windows-Anmeldeinformationsverwaltung.`);
}
