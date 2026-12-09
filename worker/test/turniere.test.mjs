import test from 'node:test';
import assert from 'node:assert';
import { handle } from '../src/index.js';
import { pruefeTurnierEintrag, turniereGruppieren, berichtText } from '../src/turniere.js';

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
const beispiel = { turnier: 'Bezirksrangliste', datum: '2026-12-06', ort: 'Schwetzingen', art: 'extern', wettbewerb: 'einzel', klasse: 'Jungen 15', spieler: 'Max Muster', platz: '1.' };

test('Eintrag prüfen: Pflichtfelder und Doppelpartner', () => {
  assert.throws(() => pruefeTurnierEintrag({ ...beispiel, turnier: ' ' }), /Turniernamen/);
  assert.throws(() => pruefeTurnierEintrag({ ...beispiel, datum: '06.12.2026' }), /Datum/);
  assert.throws(() => pruefeTurnierEintrag({ ...beispiel, art: 'x' }), /intern oder extern/);
  assert.throws(() => pruefeTurnierEintrag({ ...beispiel, wettbewerb: 'doppel' }), /Partner/);
  assert.equal(pruefeTurnierEintrag({ ...beispiel, partner: 'X' }).partner, '', 'Einzel ohne Partner');
  assert.equal(pruefeTurnierEintrag({ ...beispiel, klasse: 'A\u0000B' }).klasse, 'A B');
});

test('Mitglied trägt ein, anderes Mitglied darf nicht ändern, Admin darf löschen', async () => {
  const env = setup();
  const neu = await api(env, 'a@example.org', '/api/turniere', 'POST', beispiel);
  assert.equal(neu.status, 200);
  assert.equal(neu.json.darf, true);
  assert.equal(neu.json.von, undefined, 'E-Mail nicht an Mitglieder');
  const id = neu.json.id;
  const sichtB = await api(env, 'b@example.org', '/api/turniere');
  assert.equal(sichtB.json.eintraege.length, 1);
  assert.equal(sichtB.json.eintraege[0].darf, false);
  assert.equal((await api(env, 'b@example.org', `/api/turniere/${id}`, 'PUT', { ...beispiel, platz: '2.' })).status, 403);
  assert.equal((await api(env, 'b@example.org', `/api/turniere/${id}`, 'DELETE')).status, 403);
  const geaendert = await api(env, 'a@example.org', `/api/turniere/${id}`, 'PUT', { ...beispiel, platz: '3.' });
  assert.equal(geaendert.json.platz, '3.');
  const admin = await api(env, 'ralf@example.org', '/api/turniere');
  assert.equal(admin.json.eintraege[0].von, 'a@example.org');
  assert.equal((await api(env, 'ralf@example.org', `/api/turniere/${id}`, 'DELETE')).status, 200);
  assert.equal((await api(env, 'a@example.org', '/api/turniere')).json.eintraege.length, 0);
});

test('Fremde Herkunft, Unbekannte und ungültige Daten werden abgelehnt', async () => {
  const env = setup();
  assert.equal((await api(env, 'a@example.org', '/api/turniere', 'POST', beispiel, 'https://boese.test')).status, 403);
  assert.equal((await api(env, 'fremd@example.org', '/api/turniere')).status, 403);
  const r = await api(env, 'a@example.org', '/api/turniere', 'POST', { ...beispiel, klasse: '' });
  assert.equal(r.status, 400);
  assert.match(r.json.error, /Klasse/);
});

test('Gruppierung und Berichtstext', () => {
  const e = [
    { ...beispiel, wettbewerb: 'doppel', partner: 'Paul Probe', platz: '3.' },
    { ...beispiel },
    { ...beispiel, turnier: 'Vereinsmeisterschaften', datum: '2026-11-28', ort: '', art: 'intern', klasse: 'Offen', spieler: 'Erika Test', platz: '5.–8.' },
  ];
  const g = turniereGruppieren(e);
  assert.deepEqual(g.map((x) => x.turnier), ['Bezirksrangliste', 'Vereinsmeisterschaften']);
  assert.equal(g[0].eintraege[0].wettbewerb, 'einzel');
  assert.equal(berichtText(g), 'Bezirksrangliste (06.12.2026, Schwetzingen)\n- Jungen 15 Einzel: Platz 1 Max Muster\n- Jungen 15 Doppel: Platz 3 Max Muster / Paul Probe\n\nVereinsmeisterschaften (28.11.2026)\n- Offen Einzel: Platz 5.–8. Erika Test');
});
