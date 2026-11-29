// Prüft, ob das gespeicherte Passwort dem eingetippten entspricht – ohne es anzuzeigen.
// Aufruf: npm run zugang-pruefen -- clicktt
import { ladenOptional } from './lib/zugang.mjs';
import { frageVersteckt, beschreibe, zwischenablage } from './lib/eingabe.mjs';

const dienst = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'clicktt';
const z = ladenOptional(dienst);
if (!z) { console.log(`${dienst}: kein Eintrag gespeichert.`); process.exit(0); }
const b = beschreibe(z.passwort);
console.log(`${dienst}: Benutzer ${z.benutzer.replace(/(.{2}).*(@.*)?/, '$1…$2')}, Passwort ${b.laenge} Zeichen` +
  `${b.leerzeichenAmRand ? ', Leerzeichen am Anfang/Ende!' : ''}${b.nichtAscii ? ', enthält Sonderzeichen außerhalb ASCII' : ''}`);
const eingabe = process.argv.includes('--zwischenablage')
  ? await zwischenablage()
  : await frageVersteckt('Zum Vergleich das richtige Passwort eintippen: ');
console.log(eingabe === z.passwort ? 'Stimmt überein.' : `Weicht ab (eingetippt: ${[...eingabe].length} Zeichen).`);
for (const anderer of ['clicktt-id']) if (anderer !== dienst && ladenOptional(anderer)) console.log(`Hinweis: Es gibt zusätzlich einen Eintrag „${anderer}“, der auf der click-TT-ID-Seite Vorrang hat.`);
process.exit(0);
