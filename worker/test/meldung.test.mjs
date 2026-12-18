import test from 'node:test';
import assert from 'node:assert';
import { lesePosition, verschiebe, pruefe, ohneWert, TOLERANZ } from '../src/meldung.js';

// Platzhalter-Spieler, keine echten Namen oder Werte.
const sp = (name, qttr) => ({ name, qttr });
const basis = () => ({ mannschaften: [
  { name: 'Erwachsene', gruppe: 'E', spieler: [sp('A1', 1800), sp('A2', 1790), sp('A3', 1780), sp('A4', 1770), sp('A5', 1760), sp('A6', 1750)] },
  { name: 'Erwachsene II', gruppe: 'E', spieler: [sp('B1', 1700), sp('B2', 1690), sp('B3', 1680)] },
  { name: 'Jugend 15', gruppe: 'J', spieler: [sp('J1', 1900)] },
] });

test('Position lesen', () => {
  assert.deepEqual(lesePosition('2.3'), { mannschaft: 2, platz: 3 });
  assert.deepEqual(lesePosition(' 1,6 '), { mannschaft: 1, platz: 6 });
  assert.throws(() => lesePosition('x'));
});

test('1.6 nach 2.2: Lücke schließt sich, andere rücken nach', () => {
  const n = verschiebe(basis(), '1.6', '2.2');
  assert.deepEqual(n.mannschaften[0].spieler.map((s) => s.name), ['A1', 'A2', 'A3', 'A4', 'A5']);
  assert.deepEqual(n.mannschaften[1].spieler.map((s) => s.name), ['B1', 'A6', 'B2', 'B3']);
});

test('Verschieben innerhalb einer Mannschaft und ans Ende', () => {
  assert.deepEqual(verschiebe(basis(), '1.1', '1.3').mannschaften[0].spieler.map((s) => s.name).slice(0, 3), ['A2', 'A3', 'A1']);
  assert.deepEqual(verschiebe(basis(), '1.1', '2.4').mannschaften[1].spieler.map((s) => s.name), ['B1', 'B2', 'B3', 'A1']);
});

test('Ungültige Ziele verändern nichts', () => {
  const b = basis();
  assert.throws(() => verschiebe(b, '1.7', '2.1'), /nicht besetzt/);
  assert.throws(() => verschiebe(b, '1.1', '2.9'), /höchstens 2.4/);
  assert.throws(() => verschiebe(b, '1.1', '9.1'), /gibt es nicht/);
  assert.equal(b.mannschaften[0].spieler.length, 6);
});

test('Prüfung: Grenzen 35 innerhalb und 50 übergreifend, Gruppen getrennt', () => {
  assert.deepEqual(pruefe(basis()), []);
  const innen = basis();
  innen.mannschaften[0].spieler[5].qttr = 1836; // 36 mehr als 1.1, also auch mehr als 1.2–1.5
  assert.deepEqual(pruefe(innen).map((x) => `${x.hinten}>${x.vorne}`), ['1.6>1.1', '1.6>1.2', '1.6>1.3', '1.6>1.4', '1.6>1.5']);
  const zwei = (a, b) => ({ mannschaften: [{ name: 'X', spieler: [sp('X1', a), sp('X2', b)] }] });
  assert.deepEqual(pruefe(zwei(1800, 1835)), []);       // genau 35: erlaubt
  assert.equal(pruefe(zwei(1800, 1836)).length, 1);     // 36: Verstoß
  const quer = basis();
  quer.mannschaften[1].spieler[0].qttr = 1801; // 51 mehr als 1.6 (1750)
  assert.deepEqual(pruefe(quer).map((x) => `${x.hinten}>${x.vorne}`), ['2.1>1.6']);
  // Jugend (andere Gruppe) mit 1900 löst keinen Verstoß gegenüber Erwachsenen aus
  assert.ok(!pruefe(basis()).some((x) => x.hinten.startsWith('3.')));
});

test('Toleranz nach DTTB-WO H 2.3: 35 innerhalb, 50 übergreifend', () => {
  assert.deepEqual(TOLERANZ, { innerhalb: 35, uebergreifend: 50 });
});

test('Spieler ohne Q-TTR: Einstufung des Verbands zählt, ohne Wert wird übersprungen und gemeldet', () => {
  const m = { mannschaften: [{ name: 'X', spieler: [sp('X1', 1800), { name: 'Neu, Ohne', qttr: null }, sp('X3', 1700)] }] };
  assert.deepEqual(pruefe(m), []);
  assert.deepEqual(ohneWert(m), [{ pos: '1.2', name: 'Neu, Ohne' }]);
  m.mannschaften[0].spieler[1].einstufung = 1900; // 100 mehr als 1.1
  const v = pruefe(m);
  assert.deepEqual(v.map((x) => `${x.hinten}>${x.vorne}`), ['1.2>1.1']);
  assert.match(v[0].text, /1900 Einstufung/);
  assert.deepEqual(ohneWert(m), []);
  // Ein vorhandener Q-TTR geht der Einstufung vor
  m.mannschaften[0].spieler[1].qttr = 1790;
  assert.deepEqual(pruefe(m), []);
});
