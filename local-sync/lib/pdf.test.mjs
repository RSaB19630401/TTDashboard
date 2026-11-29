import test from 'node:test';
import assert from 'node:assert';
import { zeilenAuswerten, zusammenfuehren } from './pdf.mjs';

// Aufbau wie im echten PDF, Codes und PINs sind erfundene Platzhalter.
const codes = [
  'TV Brühl 1912 e.V.', 'Erwachsene III', 'Spiel-Erfassungs-Codes', 'Codetabelle',
  'Datum, Uhrzeit (Lokal)   Heimmannschaft   Gastmannschaft   Spiel-Code',
  'Fr. 25.09.2026 20:30 (1)   TV Brühl III   TV Musterstadt   AAAA1111BBBB',
  'Fr. 23.10.2026 20:30 (1)   TV Brühl III   1. TTC Beispiel III   CCCC2222DDDD',
  'nu.Dokument 018, erstellt am 29.11.2026 09:59 | Seite 1 von 1',
];
const pins = [
  'TV Brühl 1912 e.V.', 'Erwachsene III', 'Spiel-PINs', 'PINs',
  'Datum, Uhrzeit, Halle   Heimmannschaft   Gastmannschaft   PIN',
  'Do. 17.09.2026 19:40 1 v   TTG Beispiel VI   TV Brühl III   0000',
  'Fr. 25.09.2026 20:30 1   TV Brühl III   TV Musterstadt   1234',
  'Mo.25.01.2027 20:15 1   TV Muster II   TV Brühl III   5678',
];

test('liest Spielcodes', () => {
  const d = zeilenAuswerten(codes);
  assert.equal(d.mannschaft, 'Erwachsene III');
  assert.equal(d.art, 'code');
  assert.equal(d.spiele.length, 2);
  assert.deepEqual(d.spiele[1], { datum: '23.10.2026', zeit: '20:30', halle: '1', heim: 'TV Brühl III', gast: '1. TTC Beispiel III', code: 'CCCC2222DDDD' });
});

test('liest PINs inkl. Auswärtsspiele', () => {
  const d = zeilenAuswerten(pins);
  assert.equal(d.art, 'pin');
  assert.equal(d.spiele[0].halle, '1 v');
  assert.equal(d.spiele[0].pin, '0000');
  assert.equal(d.spiele[2].datum, '25.01.2027'); // ohne Leerzeichen nach Wochentag
});

test('führt Code und PIN pro Spiel zusammen', () => {
  const r = zusammenfuehren(zeilenAuswerten(codes), zeilenAuswerten(pins));
  const spiele = r['Erwachsene III'];
  assert.equal(spiele.length, 4);
  const heim = spiele.find((s) => s.gast === 'TV Musterstadt');
  assert.equal(heim.code, 'AAAA1111BBBB');
  assert.equal(heim.pin, '1234');
});

test('fremdes PDF wird abgelehnt', () => {
  assert.throws(() => zeilenAuswerten(['Irgendwas']), /Unbekanntes PDF/);
});

test('nicht erkannte Spielzeilen werden maskiert gemeldet', () => {
  const d = zeilenAuswerten([...pins, 'Sa. 05.12.2026 18:00 1 TV Sehr Langer Vereinsname II TV Brühl III   9999']);
  assert.equal(d.unerkannt.length, 1);
  assert.ok(!d.unerkannt[0].includes('9999'));
});
