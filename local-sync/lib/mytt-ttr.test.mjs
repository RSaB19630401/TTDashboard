import test from 'node:test';
import assert from 'node:assert';
import { ttrBewerten } from './mytt-ttr.mjs';

const spieler = (n) => Array.from({ length: n }, (_, i) => ({ name: `Muster, ${i}`, ttr: 1500 + i }));

test('TTR-Spalte mit genug Spielern ist ok', () => {
  const r = ttrBewerten({ wert: 'TTR', spieler: spieler(25) });
  assert.equal(r.status, 'ok');
  assert.equal(r.spieler.length, 25);
});

test('Q-TTR-Spalte heißt: nicht angemeldet, Sitzung abgelaufen', () => {
  assert.deepEqual(ttrBewerten({ wert: 'Q-TTR', spieler: spieler(25) }), { status: 'abgelaufen' });
});

test('zu wenige Spieler oder unbekannte Spalte sind Fehler', () => {
  assert.equal(ttrBewerten({ wert: 'TTR', spieler: spieler(3) }).status, 'fehler');
  assert.equal(ttrBewerten({ wert: null, spieler: [] }).status, 'fehler');
  assert.equal(ttrBewerten(null).status, 'fehler');
});
