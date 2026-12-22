import test from 'node:test';
import assert from 'node:assert';
import { alsPokal, pokalLesen } from './spieldokumente.mjs';
import { zusammenfuehren } from './pdf.mjs';

const spiel = (x) => ({ datum: '21.12.2026', zeit: '18:30', halle: '1', heim: 'DJK Beispiel', gast: 'TV Brühl', pin: '1234', ...x });
const dok = (mannschaft, ...spiele) => ({ mannschaft, art: 'pin', unerkannt: [], spiele });

test('Pokal-Dokument wird der Mannschaft zugeordnet und markiert', () => {
  for (const [kopf, erwartet] of [['Jugend 15', 'Jugend 15'], ['Jungen 15 Pokal', 'Jugend 15'], ['Bezirkspokal Jugend 19', 'Jugend 19'],
    ['Erwachsene III', 'Erwachsene III'], ['Jugend 15 II (Pokal)', 'Jugend 15 II'], ['Erwachsene', 'Erwachsene']]) {
    const d = alsPokal(dok(kopf, spiel()));
    assert.equal(d.mannschaft, erwartet, kopf);
    assert.equal(d.spiele[0].wettbewerb, 'Pokal');
  }
  assert.equal(alsPokal(dok('Erwachsene Pokal', spiel({ gast: 'TV Brühl II' }))).mannschaft, 'Erwachsene II');
  assert.throws(() => alsPokal(dok('TV Brühl 1912 e.V.', spiel())), /nicht erkannt/);
});

test('Pokalspiele stehen neben den Punktspielen derselben Mannschaft', () => {
  const alle = zusammenfuehren(dok('Jugend 15', spiel({ datum: '05.12.2026' })), alsPokal(dok('Jugend 15', spiel())));
  assert.deepEqual(Object.keys(alle), ['Jugend 15']);
  assert.deepEqual(alle['Jugend 15'].map((s) => s.wettbewerb), [undefined, 'Pokal']);
});

test('fehlender Pokal-Link ist kein Fehler', async () => {
  const leer = { first() { return this; }, count: async () => 0, click: async () => {} };
  const log = [];
  assert.deepEqual(await pokalLesen({ getByRole: () => leer, waitForLoadState: async () => {} }, {}, '2026/27', { log: (z) => log.push(z) }), []);
  assert.match(log[0], /Pokal 2026\/27/);
});
