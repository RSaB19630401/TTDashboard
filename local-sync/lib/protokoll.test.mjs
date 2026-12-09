import test from 'node:test';
import assert from 'node:assert';
import { bereinigeSchritt, bereinigeUrl } from './protokoll.mjs';

test('Tokens in URLs werden maskiert', () => {
  const u = bereinigeUrl('https://x.test/login?code=abc123&club=6817#frag');
  assert.ok(!u.includes('abc123'));
  assert.ok(u.includes('club=6817'));
});

test('Eingabewerte werden nie übernommen', () => {
  const s = bereinigeSchritt({ typ: 'eingabe', name: 'password', inputTyp: 'password', value: 'Geheim!' });
  assert.equal(s.value, undefined);
  assert.ok(!JSON.stringify(s).includes('Geheim'));
});
