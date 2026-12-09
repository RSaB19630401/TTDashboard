import test from 'node:test';
import assert from 'node:assert';
import { handle } from '../src/index.js';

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
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1' };

async function token(email, aud = 'AUD') {
  const h = enc({ alg: 'RS256', kid: 'k1' });
  const p = enc({ email, aud: [aud], exp: Date.now() / 1000 + 600 });
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${Buffer.from(sig).toString('base64url')}`;
}

function setup() {
  const env = {
    TT: memoryKV(), ACCESS_AUD: 'AUD', UPLOAD_TOKEN: 'dummy-upload-token-for-tests',
    PIN_KEY: Buffer.alloc(32, 7).toString('base64'),
  };
  env.TT.m.set('user:ralf@example.org', JSON.stringify({ role: 'admin' }));
  env.TT.m.set('user:mf1@example.org', JSON.stringify({ role: 'captain', teams: ['Herren I'] }));
  return env;
}
const deps = { keys: [jwk] };
const req = (path, opts = {}) => new Request(`https://app.test${path}`, opts);

async function upload(env) {
  return handle(req('/api/admin/pins', {
    method: 'PUT', headers: { authorization: 'Bearer dummy-upload-token-for-tests' },
    body: JSON.stringify({ 'Herren I': [{ code: 'A1', pin: '1111' }], 'Herren II': [{ code: 'B2', pin: '2222' }] }),
  }), env, deps);
}

test('Upload speichert verschlüsselt', async () => {
  const env = setup();
  assert.equal((await upload(env)).status, 200);
  assert.ok(!env.TT.m.get('pins:Herren I').includes('1111'));
});

test('Upload ohne gültiges Token wird abgelehnt', async () => {
  const env = setup();
  const r = await handle(req('/api/admin/pins', { method: 'PUT', headers: { authorization: 'Bearer falsch' }, body: '{}' }), env, deps);
  assert.equal(r.status, 401);
});

test('Mannschaftsführer sieht nur eigene Mannschaft, Abruf wird protokolliert', async () => {
  const env = setup(); await upload(env);
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('MF1@example.org') } }), env, deps);
  assert.deepEqual(Object.keys(await r.json()), ['Herren I']);
  assert.ok([...env.TT.m.keys()].some((k) => k.startsWith('log:') && k.endsWith('mf1@example.org')));
});

test('Admin sieht alle Mannschaften', async () => {
  const env = setup(); await upload(env);
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('ralf@example.org') } }), env, deps);
  assert.deepEqual(Object.keys(await r.json()).sort(), ['Herren I', 'Herren II']);
});

test('Ohne Token, mit falscher AUD oder nicht freigegeben: kein Zugriff', async () => {
  const env = setup(); await upload(env);
  assert.equal((await handle(req('/api/pins'), env, deps)).status, 401);
  assert.equal((await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('ralf@example.org', 'ANDERS') } }), env, deps)).status, 401);
  assert.equal((await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('fremd@example.org') } }), env, deps)).status, 403);
});

test('Gefälschte Signatur wird abgelehnt', async () => {
  const env = setup(); await upload(env);
  const t = (await token('mf1@example.org')).split('.');
  const forged = `${t[0]}.${enc({ email: 'ralf@example.org', aud: ['AUD'], exp: Date.now() / 1000 + 600 })}.${t[2]}`;
  assert.equal((await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': forged } }), env, deps)).status, 401);
});

const stammPut = async (env, body, email = 'ralf@example.org', origin = 'https://app.test') => handle(req('/api/stammdaten', {
  method: 'PUT', body: JSON.stringify(body),
  headers: { 'cf-access-jwt-assertion': await token(email), 'content-type': 'application/json', origin },
}), env, deps);

test('Stammdaten: Admin pflegt, Mannschaftsführer bekommt Zugang zur eigenen Mannschaft', async () => {
  const env = setup(); await upload(env);
  const neu = { mannschaften: [{ team: 'Herren II', fuehrer: [{ name: 'Neu', email: ' MF2@Example.org ' }] }] };
  assert.equal((await stammPut(env, neu)).status, 200);
  assert.ok([...env.TT.m.keys()].some((k) => k.startsWith('audit:')));
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('mf2@example.org') } }), env, deps);
  assert.deepEqual(Object.keys(await r.json()), ['Herren II']);
  // Nach Entfernen kein Zugang mehr
  assert.equal((await stammPut(env, { mannschaften: [] })).status, 200);
  const r2 = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('mf2@example.org') } }), env, deps);
  assert.equal(r2.status, 403);
});

test('Stammdaten: nur Admin, gleiche Herkunft und gültige E-Mail', async () => {
  const env = setup();
  const gut = { mannschaften: [{ team: 'Herren I', fuehrer: [{ name: 'X', email: 'x@example.org' }] }] };
  assert.equal((await stammPut(env, gut, 'mf1@example.org')).status, 403);
  assert.equal((await stammPut(env, gut, 'ralf@example.org', 'https://boese.test')).status, 403);
  assert.equal((await stammPut(env, { mannschaften: [{ team: 'Herren I', fuehrer: [{ email: 'kaputt' }] }] })).status, 400);
  const g = await handle(req('/api/stammdaten', { headers: { 'cf-access-jwt-assertion': await token('mf1@example.org') } }), env, deps);
  assert.equal(g.status, 403);
});

test('Stammdaten: Personen mit Zugriff auf alle sehen alles, dürfen aber nicht bearbeiten', async () => {
  const env = setup(); await upload(env);
  assert.equal((await stammPut(env, { alle: [{ name: 'V', email: 'vorstand@example.org' }], mannschaften: [] })).status, 200);
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('vorstand@example.org') } }), env, deps);
  assert.deepEqual(Object.keys(await r.json()).sort(), ['Herren I', 'Herren II']);
  assert.equal((await stammPut(env, { alle: [], mannschaften: [] }, 'vorstand@example.org')).status, 403);
});

test('Q-TTR und Meldung: Upload mit Token, Lesen für Angemeldete, Entwurf nur Admin', async () => {
  const env = setup(); await upload(env);
  const daten = { saison: '2026/27', qttr: { stichtage: ['2026-08-11'], spieler: [{ name: 'X, Y', werte: {} }] },
    meldungen: { vorrunde: [{ klasse: 'Erwachsene', mannschaften: [{ name: 'Erwachsene', spieler: [{ name: 'X, Y', qttr: 1500 }] }] }] } };
  const put = (body, tok = 'dummy-upload-token-for-tests') => handle(req('/api/admin/spieler', { method: 'PUT', headers: { authorization: `Bearer ${tok}` }, body: JSON.stringify(body) }), env, deps);
  assert.equal((await put(daten, 'falsch')).status, 401);
  assert.equal((await put(daten)).status, 200);
  assert.ok(!env.TT.m.get('spieler').includes('X, Y'));
  // Späterer Upload ohne Vorrunde behält die Vorrunde
  assert.equal((await put({ saison: '2026/27', meldungen: {} })).status, 200);
  const hdr = async (e) => ({ 'cf-access-jwt-assertion': await token(e) });
  const q = await (await handle(req('/api/qttr', { headers: await hdr('mf1@example.org') }), env, deps)).json();
  assert.equal(q.spieler.length, 1);
  assert.equal((await handle(req('/api/meldung', { headers: await hdr('mf1@example.org') }), env, deps)).status, 403);
  const m = await (await handle(req('/api/meldung?runde=vorrunde', { headers: await hdr('ralf@example.org') }), env, deps)).json();
  assert.equal(m.clicktt[0].mannschaften[0].spieler[0].qttr, 1500);
  const plan = { gruppen: m.clicktt };
  const p = await handle(req('/api/meldung?runde=vorrunde', { method: 'PUT', body: JSON.stringify(plan),
    headers: { ...(await hdr('ralf@example.org')), 'content-type': 'application/json', origin: 'https://app.test' } }), env, deps);
  assert.equal(p.status, 200);
  assert.ok(env.TT.m.has('plan:vorrunde'));
  const p2 = await handle(req('/api/meldung?runde=vorrunde', { method: 'PUT', body: JSON.stringify(plan),
    headers: { ...(await hdr('ralf@example.org')), 'content-type': 'application/json', origin: 'https://boese.test' } }), env, deps);
  assert.equal(p2.status, 403);
});

test('Spiele: alle Angemeldeten lesen, Kalender-Abo nur mit Token', async () => {
  const env = setup();
  await upload(env);
  env.TT.m.set('spiele', JSON.stringify({ spiele: [{ datum: '2026-12-11', zeit: '20:00', heim: 'TV Brühl', gast: 'Gast D', ortClub: '6817', ortNr: '1' }, { datum: '2026-12-12', zeit: '18:00', heim: 'Gast E', gast: 'TV Brühl II' }], lokale: { '6817:1': { name: 'TV Halle', adresse: 'Wiesenplätz 2, 68782 Brühl' } } }));
  const r = await handle(req('/api/spiele', { headers: { 'cf-access-jwt-assertion': await token('mf1@example.org') } }), env, deps);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.spiele.length, 2);
  assert.equal(j.darfAbrufen, false);
  const pfad = new URL(j.kalender).pathname;
  const k = await handle(req(pfad), env, deps);
  assert.equal(k.status, 200);
  assert.match(k.headers.get('content-type'), /text\/calendar/);
  assert.equal(((await k.text()).match(/BEGIN:VEVENT/g) || []).length, 2);
  const nurII = await (await handle(req(pfad + '?team=' + encodeURIComponent('Erwachsene II')), env, deps)).text();
  assert.equal((nurII.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.equal((await handle(req('/kalender/00000000-0000-0000-0000-000000000000.ics'), env, deps)).status, 404);
});

test('Abruf von Hand nur für Admin mit gleicher Herkunft', async () => {
  const env = setup();
  let aufgerufen = 0;
  const d = { ...deps, abrufen: async () => { aufgerufen++; return { ok: true }; } };
  const mf = await handle(req('/api/abruf', { method: 'POST', headers: { origin: 'https://app.test', 'cf-access-jwt-assertion': await token('mf1@example.org') } }), env, d);
  assert.equal(mf.status, 403);
  const fremd = await handle(req('/api/abruf', { method: 'POST', headers: { origin: 'https://boese.test', 'cf-access-jwt-assertion': await token('ralf@example.org') } }), env, d);
  assert.equal(fremd.status, 403);
  const ok = await handle(req('/api/abruf', { method: 'POST', headers: { origin: 'https://app.test', 'cf-access-jwt-assertion': await token('ralf@example.org') } }), env, d);
  assert.equal(ok.status, 200);
  assert.equal(aufgerufen, 1);
});

test('TTR-Upload: nur mit Token, verschlüsselt, über /api/qttr lesbar', async () => {
  const env = setup();
  await upload(env);
  const body = JSON.stringify({ spieler: [{ name: 'Muster, Anna', ttr: 1678, dRang: 12250 }] });
  assert.equal((await handle(req('/api/admin/ttr', { method: 'PUT', headers: { authorization: 'Bearer falsch' }, body }), env, deps)).status, 401);
  assert.equal((await handle(req('/api/admin/ttr', { method: 'PUT', headers: { authorization: 'Bearer dummy-upload-token-for-tests' }, body: '{"spieler":[{"name":"x"}]}' }), env, deps)).status, 400);
  assert.equal((await handle(req('/api/admin/ttr', { method: 'PUT', headers: { authorization: 'Bearer dummy-upload-token-for-tests' }, body }), env, deps)).status, 200);
  assert.ok(!env.TT.m.get('ttr').includes('1678'));
  const r = await handle(req('/api/qttr', { headers: { 'cf-access-jwt-assertion': await token('mf1@example.org') } }), env, deps);
  const j = await r.json();
  assert.equal(j.ttr.spieler[0].ttr, 1678);
});

test('Seitenskript ist gültiges JavaScript', async () => {
  const { HTML } = await import('../src/ui.js');
  const skript = HTML.match(/<script>([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(skript));
  // Backslash-Escapes im Vorlagentext werden verschluckt (\\b wird zum Steuerzeichen): keine Steuerzeichen im Skript
  assert.doesNotMatch(skript, /[\x00-\x08\x0b\x0c\x0e-\x1f]/);
  // Wrangler (esbuild keepNames) fügt __name(...) in übernommene Funktionen ein: die Seite muss es selbst bereitstellen
  assert.match(skript, /var __name = \(f\) => f;/);
});
