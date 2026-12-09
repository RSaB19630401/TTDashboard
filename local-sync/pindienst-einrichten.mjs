// Einmalig: erzeugt die beiden Geheimnisse des PIN-Dienstes LOKAL, hinterlegt sie direkt
// bei Cloudflare (über wrangler) und speichert Adresse + Upload-Token in der
// Windows-Anmeldeinformationsverwaltung. Die Werte werden nie angezeigt oder in Dateien geschrieben.
// Voraussetzung: einmal "npx wrangler@4.162.0 login" ausgeführt.
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { speichern, ladenOptional } from './lib/zugang.mjs';

const WORKER = 'ttdashboard';
const URL_DIENST = 'https://ttdashboard.rsab1963.workers.dev';
const WRANGLER = ['--yes', 'wrangler@4.162.0'];
const neu = process.argv.includes('--neu');

function secretPut(name, wert) {
  const r = spawnSync('npx', [...WRANGLER, 'secret', 'put', name, '--name', WORKER],
    { input: wert, encoding: 'utf8', shell: process.platform === 'win32' });
  if (r.status !== 0) {
    console.error(`Fehler beim Setzen von ${name}:\n${(r.stderr || r.stdout || '').slice(-800)}`);
    process.exit(1);
  }
  console.log(`${name} bei Cloudflare hinterlegt.`);
}

if (ladenOptional('pindienst') && !neu) {
  console.log('PIN-Dienst ist bereits eingerichtet. Mit --neu werden neue Schlüssel erzeugt (alte PINs müssen dann neu hochgeladen werden).');
  process.exit(0);
}
const pinKey = randomBytes(32).toString('base64');
const token = randomBytes(32).toString('hex');
secretPut('PIN_KEY', pinKey);
secretPut('UPLOAD_TOKEN', token);
speichern('pindienst', URL_DIENST, token);
console.log('Adresse und Upload-Token in der Windows-Anmeldeinformationsverwaltung gespeichert.');
console.log('Jetzt: npm run sync');
