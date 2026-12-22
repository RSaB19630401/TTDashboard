import test from 'node:test';
import assert from 'node:assert';
import { handle } from '../src/index.js';
import { ERFOLG_ARTEN, saisonVon, pruefeSaison, pruefeErfolg, erfolgeGruppieren, erfolgeText, erfolgAusTurnier, meisterAusTabelle, vorschlaegeFortschreiben, offeneVorschlaege } from '../src/erfolge.js';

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

// Gruppe mit 4 Mannschaften: Vorrunde 3, Saison 6 Begegnungen.
const zeile = (rang, mannschaft, begegnungen, n = 0) => ({ rang, mannschaft, begegnungen, n, punkte: '6:0', spiele: '30:5' });
const gruppe = (beg, namen = ['TV Brühl', 'Gast A', 'Gast B', 'Gast C']) => ({ liga: 'Erwachsene Kreisliga', teams: ['TV Brühl'], tabelle: namen.map((m, i) => zeile(i + 1, m, Array.isArray(beg) ? beg[i] : beg, i)) });
const plan = (anzahl, gespielt) => Array.from({ length: anzahl }, (_, i) => ({ group: '1', heim: 'TV Brühl', gast: 'Gast', datum: `2026-1${i < 3 ? 0 : 1}-0${i + 1}`, ergebnis: i < gespielt ? '9:1' : null }));

test('Vorschlag: erst wenn die Runde für alle beendet ist', () => {
  assert.equal(meisterAusTabelle('1', gruppe(2), plan(6, 2), '2026/27'), null);
  assert.equal(meisterAusTabelle('1', gruppe([3, 3, 2, 2]), plan(6, 3), '2026/27'), null, 'Nachholspiel offen');
  assert.equal(meisterAusTabelle('1', gruppe(4), plan(6, 4), '2026/27'), null, 'mitten in der Rückrunde');
  assert.equal(meisterAusTabelle('1', { ...gruppe(3), tabelle: undefined }, plan(6, 3), '2026/27'), null);
  assert.deepEqual(meisterAusTabelle('1', gruppe(3), plan(6, 3), '2026/27').treffer, { id: '2026-27_1_h', saison: '2026/27', datum: '2026-10-03', art: 'Herbstmeisterschaft', wer: 'Erwachsene I', wettbewerb: 'Erwachsene Kreisliga', ergebnis: 'ungeschlagen, 6:0 Punkte, 30:5 Spiele', notiz: '' });
  assert.equal(meisterAusTabelle('1', gruppe(6), plan(6, 6), '2026/27').treffer.art, 'Meisterschaft');
  assert.equal(meisterAusTabelle('1', gruppe(3), plan(3, 3), '2026/27').treffer.art, 'Meisterschaft', 'Gruppe ohne Rückrunde');
  assert.equal(meisterAusTabelle('1', gruppe(3, ['Gast A', 'TV Brühl', 'Gast B', 'Gast C']), plan(6, 3), '2026/27').treffer, null);
});

test('Vorschlag bleibt in der Rückrunde erhalten, folgt Korrekturen und bleibt verworfen', () => {
  const h = vorschlaegeFortschreiben({}, { 1: gruppe(3) }, plan(6, 3), '2026/27');
  assert.deepEqual(Object.keys(h), ['2026-27_1_h']);
  assert.deepEqual(vorschlaegeFortschreiben(h, { 1: gruppe(4) }, plan(6, 4), '2026/27'), h);
  assert.deepEqual(vorschlaegeFortschreiben(h, { 1: gruppe(3, ['Gast A', 'TV Brühl', 'Gast B', 'Gast C']) }, plan(6, 3), '2026/27'), {});
  const weg = { '2026-27_1_h': { id: '2026-27_1_h', verworfen: 'x' } };
  assert.deepEqual(vorschlaegeFortschreiben(weg, { 1: gruppe(3) }, plan(6, 3), '2026/27'), weg);
  assert.equal(offeneVorschlaege(weg, []).length, 0);
  assert.equal(offeneVorschlaege(h, []).length, 1);
  assert.equal(offeneVorschlaege(h, [{ saison: '2026/27', art: 'Herbstmeisterschaft', wer: 'erwachsene i' }]).length, 0, 'schon von Hand eingetragen');
});

test('Vorschlag über die Schnittstelle: nur Admins sehen, bestätigen und verwerfen', async () => {
  const env = setup();
  const v = vorschlaegeFortschreiben({}, { 1: gruppe(3), 2: gruppe(3) }, [...plan(6, 3), ...plan(6, 3).map((x) => ({ ...x, group: '2' }))], '2026/27');
  v['2026-27_2_h'].wer = 'Jugend 15';
  env.TT.m.set('vorschlaege', JSON.stringify(v));
  assert.equal((await api(env, 'a@example.org', '/api/erfolge')).json.vorschlaege, undefined);
  assert.equal((await api(env, 'a@example.org', '/api/me')).json.vorschlaege, 0);
  assert.equal((await api(env, 'ralf@example.org', '/api/me')).json.vorschlaege, 2);
  assert.equal((await api(env, 'a@example.org', '/api/erfolge/vorschlag/2026-27_2_h', 'DELETE')).status, 403);
  assert.equal((await api(env, 'ralf@example.org', '/api/erfolge/vorschlag/2026-27_2_h', 'DELETE')).status, 200);
  assert.equal((await api(env, 'ralf@example.org', '/api/erfolge/vorschlag/gibtsnicht', 'DELETE')).status, 404);
  const offen = (await api(env, 'ralf@example.org', '/api/erfolge')).json.vorschlaege;
  assert.deepEqual(offen.map((x) => x.wer), ['Erwachsene I']);
  const best = { ...offen[0], vorschlagId: offen[0].id };
  assert.equal((await api(env, 'ralf@example.org', '/api/erfolge', 'POST', best)).status, 200);
  assert.equal((await api(env, 'ralf@example.org', '/api/erfolge', 'POST', best)).status, 409);
  const danach = (await api(env, 'ralf@example.org', '/api/erfolge')).json;
  assert.equal(danach.vorschlaege.length, 0);
  assert.equal((await api(env, 'a@example.org', '/api/erfolge')).json.eintraege[0].wer, 'Erwachsene I');
});
