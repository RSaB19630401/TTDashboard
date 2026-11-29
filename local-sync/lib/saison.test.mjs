import test from 'node:test';
import assert from 'node:assert';
import { aktuelleSaison } from './saison.mjs';

test('Saisonwechsel am 1. Juli', () => {
  assert.equal(aktuelleSaison(new Date(2026, 10, 29)), '2026/27');
  assert.equal(aktuelleSaison(new Date(2027, 5, 30)), '2026/27');
  assert.equal(aktuelleSaison(new Date(2027, 6, 1)), '2027/28');
  assert.equal(aktuelleSaison(new Date(2099, 0, 1)), '2098/99');
});
