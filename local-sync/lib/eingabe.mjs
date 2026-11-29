// Konsoleneingabe. Versteckte Eingabe zeichenweise im Raw-Modus (robust unter Windows,
// unterstützt Einfügen, Rücktaste, Umlaute). Nichts wird getrimmt.
import readline from 'node:readline';

export function frage(text) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(text, (a) => { rl.close(); resolve(a.trim()); });
  });
}

export function frageVersteckt(text) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    process.stdout.write(text);
    let wert = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const ende = () => { stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', onData); process.stdout.write('\n'); };
    function onData(chunk) {
      // Terminals markieren eingefügten Text mit "Bracketed Paste"-Sequenzen – entfernen.
      chunk = chunk.replace(/\u001b\[20[01]~/g, '').replace(/\u001b\[[0-9;]*[A-Za-z~]/g, '');
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') { ende(); return resolve(wert); }
        if (ch === '\u0003') { ende(); return reject(new Error('Abgebrochen')); }
        if (ch === '\u0008' || ch === '\u007f') { wert = [...wert].slice(0, -1).join(''); continue; }
        if (ch < ' ') continue; // sonstige Steuerzeichen ignorieren
        wert += ch;
      }
    }
    stdin.on('data', onData);
  });
}

// Beschreibt ein Passwort, ohne es preiszugeben.
export function beschreibe(pw) {
  return {
    laenge: [...pw].length,
    leerzeichenAmRand: pw !== pw.trim(),
    nichtAscii: /[^\x20-\x7e]/.test(pw),
  };
}

// Liest die Windows-Zwischenablage (ohne Konsole, daher kein Verfälschen durch das Terminal).
export async function zwischenablage() {
  const { execFileSync } = await import('node:child_process');
  const raw = execFileSync('powershell.exe', ['-NoProfile', '-Command',
    '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw'], { encoding: 'utf8' });
  return raw.replace(/\r?\n$/, '').replace(/\r?\n$/, '');
}
