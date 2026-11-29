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

for (const dienst of ["clicktt", "mytischtennis", "pindienst"]) {
  const benutzer = await frage(`${dienst} – Benutzername/E-Mail (leer = überspringen): `);
  if (!benutzer) continue;
  const passwort = await frage(`${dienst} – Passwort: `, true);
  speichern(dienst, benutzer, passwort);
  console.log(`${dienst}: gespeichert in der Windows-Anmeldeinformationsverwaltung.`);
}
