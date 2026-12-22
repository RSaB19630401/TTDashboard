import test from 'node:test';
import assert from 'node:assert';
import { handle } from '../src/index.js';
import { ERFOLG_ARTEN, saisonVon, pruefeSaison, pruefeErfolg, erfolgeGruppieren, erfolgeText, erfolgAusTurnier } from '../src/erfolge.js';

const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function memoryKV() {
  const m = new Map();
  return {
    m,
    async get(k, type) { const v = m.get(k); return v == null ? null : type === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }; },
  };
}
const { publicKey, privateKey } = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1' };
async function token(email) {
  const h = enc({ alg: 'RS256', kid: 'k1' });
  const p = enc({ email, aud: ['AUD'], exp: Date.now() / 1000 + 600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${Buffer.from(sig).toString('base64url')}`;
}
function setup() {
  const env = { TT: memoryKV(), ACCESS_AUD: 'AUD', UPLOAD_TOKEN: 'x', PIN_KEY: Buffer.alloc(32, 7).toString('base64') };
  env.TT.m.set('user:ralf@example.org', JSON.stringify({ role: 'admin' }));
  env.TT.m.set('stammdaten', JSON.stringify({ mitglieder: [
    { name: 'A', email: 'a@example.org', rolle: 'spieler' }, { name: 'B', email: 'b@example.org', rolle: 'spieler' }], mannschaften: [] }));
  return env;
}
const deps = { keys: [jwk] };
const api = async (env, email, path, method = 'GET', body, origin = 'https://app.test') => {
  const headers = { 'cf-access-jwt-assertion': await token(email) };
  if (method !== 'GET') headers.origin = origin;
  if (body) headers['content-type'] = 'application/json';
  const r = await handle(new Request(`https://app.test${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, deps);
  return { status: r.status, json: await r.json() };
};
const beispiel = { saison: '2026/27', datum: '2026-12-12', art: 'Herbstmeisterschaft', wer: 'Erwachsene I', wettbewerb: 'Kreisliga A', ergebnis: '', notiz: 'Ungeschlagen' };

test('Saison: Wechsel im Juli, Schreibweisen und Jahrhundertwechsel', () => {
  assert.equal(saisonVon('2026-06-30'), '2025/26');
  assert.equal(saisonVon('2026-07-01'), '2026/27');
  assert.equal(saisonVon('1999-10-01'), '1999/00');
  assert.equal(pruefeSaison('2018/2019'), '2018/19');
  assert.equal(pruefeSaison(' 1999-00 '), '1999/00');
  assert.equal(pruefeSaison('2018/20'), null);
  assert.equal(pruefeSaison('2018'), null);
});

test('Eintrag prüfen', () => {
  assert.deepEqual(pruefeErfolg(beispiel), beispiel);
  assert.equal(pruefeErfolg({ ...beispiel, saison: '1987/88', datum: '' }).datum, '', 'ohne Datum erlaubt');
  assert.throws(() => pruefeErfolg({ ...beispiel, saison: '' }), /Saison/);
  assert.throws(() => pruefeErfolg({ ...beispiel, datum: '2027-02-30' }), /gültiges Datum/);
  assert.throws(() => pruefeErfolg({ ...beispiel, saison: '2025/26' }), /2026\/27/);
  assert.throws(() => pruefeErfolg({ ...beispiel, art: 'x' }), /Art/);
  assert.throws(() => pruefeErfolg({ ...beispiel, wer: ' ' }), /Mannschaft oder Spieler/);
  assert.throws(() => pruefeErfolg({ ...beispiel, art: 'Rangliste' }), /Ergebnis/);
});

test('Alle lesen, nur Admins pflegen, E-Mails nur für Admins', async () => {
  const env = setup();
  assert.equal((await api(env, 'a@example.org', '/api/erfolge', 'POST', beispiel)).status, 403);
  assert.equal((await api(env, 'ralf@example.org', '/api/erfolge', 'POST', beispiel, 'https://boese.test')).status, 403);
  const { status, json: { id } } = await api(env, 'ralf@example.org', '/api/erfolge', 'POST', beispiel);
  assert.equal(status, 200);
  const sicht = (await api(env, 'a@example.org', '/api/erfolge')).json;
  assert.equal(sicht.istAdmin, false);
  assert.equal(sicht.eintraege[0].wer, 'Erwachsene I');
  assert.equal((await api(env, 'fremd@example.org', '/api/erfolge')).status, 403);
  assert.equal((await api(env, 'a@example.org', `/api/erfolge/${id}`, 'PUT', beispiel)).status, 403);
  assert.equal((await api(env, 'a@example.org', `/api/erfolge/${id}`, 'DELETE')).status, 403);
  assert.equal((await api(env, 'ralf@example.org', `/api/erfolge/${id}`, 'PUT', { ...beispiel, notiz: 'neu' })).json.notiz, 'neu');
  const spaeter = (await api(env, 'a@example.org', '/api/erfolge')).json.eintraege[0];
  assert.ok(!JSON.stringify(spaeter).includes('@'), 'keine E-Mail an Mitglieder');
  assert.equal((await api(env, 'ralf@example.org', `/api/erfolge/${id}`, 'DELETE')).status, 200);
  assert.equal((await api(env, 'a@example.org', '/api/erfolge')).json.eintraege.length, 0);
  assert.equal([...env.TT.m.keys()].filter((k) => k.startsWith('audit:')).length > 0, true);
});

test('Übernahme aus Turniere: Vorbelegung, bleibt verknüpft, nicht doppelt', async () => {
  const env = setup();
  const turnier = { turnier: 'Bezirksrangliste', datum: '2026-12-06', ort: '', art: 'extern', wettbewerb: 'doppel', klasse: 'Jungen 15', spieler: 'Max Muster', partner: 'Paul Probe', platz: '5.–8.' };
  const t = (await api(env, 'a@example.org', '/api/turniere', 'POST', turnier)).json;
  const v = erfolgAusTurnier(t);
  assert.deepEqual(v, { turnierId: t.id, saison: '2026/27', datum: '2026-12-06', art: 'Rangliste', wer: 'Max Muster / Paul Probe', wettbewerb: 'Bezirksrangliste, Jungen 15 Doppel', ergebnis: 'Platz 5.–8.', notiz: '' });
  assert.equal(erfolgAusTurnier({ ...t, turnier: 'Vereinsmeisterschaften', platz: '1.' }).art, 'Vereinsmeisterschaft');
  const e = await api(env, 'ralf@example.org', '/api/erfolge', 'POST', v);
  assert.equal(e.json.turnierId, t.id);
  assert.equal((await api(env, 'ralf@example.org', '/api/erfolge', 'POST', v)).status, 409);
  assert.equal((await api(env, 'ralf@example.org', `/api/erfolge/${e.json.id}`, 'PUT', { ...beispiel })).json.turnierId, t.id);
});

test('Gruppierung nach Saison und Text für den Pressewart', () => {
  const g = erfolgeGruppieren([
    { ...beispiel, saison: '2025/26', datum: '', art: 'Aufstieg', notiz: '' },
    { ...beispiel, saison: '2025/26', datum: '', art: 'Meisterschaft', notiz: '' },
    { ...beispiel, saison: '2025/26', datum: '2026-05-01', art: 'Pokal', ergebnis: 'Pokalsieger', notiz: '' },
    beispiel,
  ], ERFOLG_ARTEN);
  assert.deepEqual(g.map((x) => x.saison), ['2026/27', '2025/26']);
  assert.deepEqual(g[1].eintraege.map((e) => e.art), ['Pokal', 'Meisterschaft', 'Aufstieg']);
  assert.equal(erfolgeText(g.slice(0, 1)), 'Erfolge Saison 2026/27\n- Herbstmeisterschaft: Erwachsene I, Kreisliga A (12.12.2026)\n  Ungeschlagen');
});
