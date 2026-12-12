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

test('Upload merkt sich den Stand, /api/me liefert ihn', async () => {
  const env = setup(); await upload(env);
  const stand = env.TT.m.get('pinstand');
  assert.ok(stand && !Number.isNaN(Date.parse(stand)));
  const me = await (await handle(req('/api/me', { headers: { 'cf-access-jwt-assertion': await token('mf1@example.org') } }), env, deps)).json();
  assert.equal(me.pinStand, stand);
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('mf1@example.org') } }), env, deps);
  assert.deepEqual(Object.keys(await r.json()).sort(), ['Herren I', 'Herren II']);
});

test('Upload ohne gültiges Token wird abgelehnt', async () => {
  const env = setup();
  const r = await handle(req('/api/admin/pins', { method: 'PUT', headers: { authorization: 'Bearer falsch' }, body: '{}' }), env, deps);
  assert.equal(r.status, 401);
});

test('Freigeschaltete sehen alle PINs (Entscheidung 2026-12-07), Abruf wird protokolliert', async () => {
  const env = setup(); await upload(env);
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('MF1@example.org') } }), env, deps);
  assert.deepEqual(Object.keys(await r.json()).sort(), ['Herren I', 'Herren II']);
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

test('Stammdaten: Admin pflegt, eingetragener Mannschaftsführer bekommt Zugang', async () => {
  const env = setup(); await upload(env);
  const neu = { mannschaften: [{ team: 'Herren II', fuehrer: [{ name: 'Neu', email: ' MF2@Example.org ' }] }] };
  assert.equal((await stammPut(env, neu)).status, 200);
  assert.ok([...env.TT.m.keys()].some((k) => k.startsWith('audit:')));
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('mf2@example.org') } }), env, deps);
  assert.equal(r.status, 200);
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

test('Mitgliederliste: Spieler sehen alles, nur Admins bearbeiten, Ralf bleibt fest Admin', async () => {
  const env = setup(); await upload(env);
  const mitglieder = [{ name: 'S', email: 'spieler@example.org', rolle: 'spieler' }, { name: 'A', email: 'Admin2@example.org', rolle: 'admin' }];
  assert.equal((await stammPut(env, { mitglieder, mannschaften: [] })).status, 200);
  const hdr = async (e) => ({ 'cf-access-jwt-assertion': await token(e) });
  const me = await (await handle(req('/api/me', { headers: await hdr('spieler@example.org') }), env, deps)).json();
  assert.equal(me.role, 'mitglied');
  const r = await handle(req('/api/pins', { headers: await hdr('spieler@example.org') }), env, deps);
  assert.deepEqual(Object.keys(await r.json()).sort(), ['Herren I', 'Herren II']);
  assert.equal((await handle(req('/api/stammdaten', { headers: await hdr('spieler@example.org') }), env, deps)).status, 403);
  assert.equal((await stammPut(env, { mitglieder: [], mannschaften: [] }, 'spieler@example.org')).status, 403);
  // Zweiter Admin aus der Liste darf bearbeiten; Ralf (KV) kann nicht ausgesperrt werden
  assert.equal((await stammPut(env, { mitglieder: [mitglieder[1]], mannschaften: [] }, 'admin2@example.org')).status, 200);
  assert.equal((await handle(req('/api/pins', { headers: await hdr('spieler@example.org') }), env, deps)).status, 403);
  assert.equal((await stammPut(env, { mitglieder: [], mannschaften: [] }, 'ralf@example.org')).status, 200);
  assert.equal((await stammPut(env, { mitglieder: [], mannschaften: [] }, 'admin2@example.org')).status, 403);
  // Ungültig: fehlende Rolle, doppelte E-Mail
  assert.equal((await stammPut(env, { mitglieder: [{ name: 'X', email: 'x@example.org' }], mannschaften: [] })).status, 400);
  assert.equal((await stammPut(env, { mitglieder: [{ email: 'x@example.org', rolle: 'spieler' }, { email: 'X@example.org', rolle: 'admin' }], mannschaften: [] })).status, 400);
});

test('Alte Liste „Zugriff auf alle“ wird als Mitglieder übernommen', async () => {
  const env = setup(); await upload(env);
  env.TT.m.set('stammdaten', JSON.stringify({ alle: [{ name: 'V', email: 'vorstand@example.org' }], mannschaften: [] }));
  const r = await handle(req('/api/pins', { headers: { 'cf-access-jwt-assertion': await token('vorstand@example.org') } }), env, deps);
  assert.equal(r.status, 200);
  const g = await (await handle(req('/api/stammdaten', { headers: { 'cf-access-jwt-assertion': await token('ralf@example.org') } }), env, deps)).json();
  assert.deepEqual(g.mitglieder, [{ name: 'V', email: 'vorstand@example.org', rolle: 'spieler' }]);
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
  assert.equal((await handle(req('/api/meldung', { headers: await hdr('mf1@example.org') }), env, deps)).status, 200);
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
  // Mitglieder: dürfen nicht schreiben, sehen den Entwurf erst nach Veröffentlichung
  const mfPut = await handle(req('/api/meldung?runde=vorrunde', { method: 'PUT', body: JSON.stringify(plan),
    headers: { ...(await hdr('mf1@example.org')), 'content-type': 'application/json', origin: 'https://app.test' } }), env, deps);
  assert.equal(mfPut.status, 403);
  const mfSicht = async () => (await handle(req('/api/meldung?runde=vorrunde', { headers: await hdr('mf1@example.org') }), env, deps)).json();
  assert.equal((await mfSicht()).plan, null);
  const pub = (email, method = 'POST', origin = 'https://app.test') => hdr(email).then((h) => handle(req('/api/meldung/veroeffentlichen?runde=vorrunde', { method, headers: { ...h, origin } }), env, deps));
  assert.equal((await pub('mf1@example.org')).status, 403);
  assert.equal((await pub('ralf@example.org', 'POST', 'https://boese.test')).status, 403);
  assert.equal((await pub('ralf@example.org')).status, 200);
  const sicht = await mfSicht();
  assert.equal(sicht.plan.gruppen[0].klasse, 'Erwachsene');
  assert.ok(sicht.veroeffentlicht.am);
  assert.equal(sicht.veroeffentlicht.von, undefined);
  assert.equal((await pub('ralf@example.org', 'DELETE')).status, 200);
  assert.equal((await mfSicht()).plan, null);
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

test('TTR-Status: abgelaufene Sitzung behält alte Werte, Erfolg setzt zurück', async () => {
  const env = setup();
  await upload(env);
  const put = (pfad, daten, tok = 'dummy-upload-token-for-tests') => handle(req(pfad, { method: 'PUT', headers: { authorization: `Bearer ${tok}` }, body: JSON.stringify(daten) }), env, deps);
  const me = async () => (await handle(req('/api/me', { headers: { 'cf-access-jwt-assertion': await token('ralf@example.org') } }), env, deps)).json();
  assert.equal((await put('/api/admin/ttr-status', { status: 'abgelaufen' }, 'falsch')).status, 401);
  assert.equal((await put('/api/admin/ttr-status', { status: 'irgendwas' })).status, 400);
  assert.equal((await put('/api/admin/ttr', { spieler: [{ name: 'Muster, Anna', ttr: 1678 }] })).status, 200);
  const stand = (await me()).ttrStatus.stand;
  assert.equal((await me()).ttrStatus.status, 'ok');
  assert.equal((await put('/api/admin/ttr-status', { status: 'abgelaufen' })).status, 200);
  const s1 = (await me()).ttrStatus;
  assert.equal(s1.status, 'abgelaufen');
  assert.equal(s1.stand, stand);
  await put('/api/admin/ttr-status', { status: 'abgelaufen' });
  assert.equal((await me()).ttrStatus.seit, s1.seit);
  assert.ok(env.TT.m.get('ttr'), 'alte TTR-Werte bleiben');
  await put('/api/admin/ttr', { spieler: [{ name: 'Muster, Anna', ttr: 1690 }] });
  assert.equal((await me()).ttrStatus.status, 'ok');
});

test('TTR-Status ohne neuen Upload übernimmt den Stand der gespeicherten Werte', async () => {
  const env = setup();
  await upload(env);
  await handle(req('/api/admin/ttr', { method: 'PUT', headers: { authorization: 'Bearer dummy-upload-token-for-tests' }, body: JSON.stringify({ spieler: [{ name: 'A, B', ttr: 1500 }] }) }), env, deps);
  env.TT.m.delete('ttrstatus');
  await handle(req('/api/admin/ttr-status', { method: 'PUT', headers: { authorization: 'Bearer dummy-upload-token-for-tests' }, body: JSON.stringify({ status: 'fehler', grund: 'Zeitüberschreitung' }) }), env, deps);
  const s = JSON.parse(env.TT.m.get('ttrstatus'));
  assert.equal(s.status, 'fehler');
  assert.equal(s.grund, 'Zeitüberschreitung');
  assert.ok(s.stand);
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

test('App-Symbol wird als PNG ausgeliefert', async () => {
  const r = await handle(req('/apple-touch-icon.png'), setup(), deps);
  assert.equal(r.headers.get('content-type'), 'image/png');
  const b = new Uint8Array(await r.arrayBuffer());
  assert.deepEqual([...b.slice(1, 4)], [80, 78, 71]);
});

test('Lehrvideos: alle lesen die Startliste, nur Admins pflegen', async () => {
  const env = setup();
  const mf = { 'cf-access-jwt-assertion': await token('mf1@example.org') };
  const admin = { 'cf-access-jwt-assertion': await token('ralf@example.org') };
  let r = await handle(req('/api/videos', { headers: mf }), env, deps);
  assert.equal(r.status, 200);
  let j = await r.json();
  assert.equal(j.videos.length, 15);
  assert.equal(j.istAdmin, false);
  assert.ok(j.videos.every((v) => v.url.startsWith('https://www.youtube.com/watch?v=')));
  const neu = { titel: 'Aufschlag kurz', url: 'https://youtu.be/abcdefghijk', kategorie: 'Technik', faehigkeiten: ['Aufschlag'] };
  const post = (h) => req('/api/videos', { method: 'POST', headers: { ...h, origin: 'https://app.test', 'content-type': 'application/json' }, body: JSON.stringify(neu) });
  assert.equal((await handle(post(mf), env, deps)).status, 403);
  r = await handle(post(admin), env, deps);
  assert.equal(r.status, 200);
  const angelegt = await r.json();
  assert.equal(JSON.parse(env.TT.m.get('videos')).length, 16);
  r = await handle(req('/api/videos/' + angelegt.id, { method: 'PUT', headers: { ...admin, origin: 'https://app.test', 'content-type': 'application/json' }, body: JSON.stringify({ ...neu, titel: 'Aufschlag lang' }) }), env, deps);
  assert.equal((await r.json()).titel, 'Aufschlag lang');
  r = await handle(req('/api/videos/v01', { method: 'DELETE', headers: { ...admin, origin: 'https://app.test' } }), env, deps);
  assert.equal(r.status, 200);
  j = await (await handle(req('/api/videos', { headers: mf }), env, deps)).json();
  assert.equal(j.videos.length, 15);
  assert.ok(!j.videos.some((v) => v.id === 'v01'));
  r = await handle(req('/api/videos', { method: 'POST', headers: { ...admin, origin: 'https://evil.test', 'content-type': 'application/json' }, body: JSON.stringify(neu) }), env, deps);
  assert.equal(r.status, 403);
});

test('Meine Mannschaft: Namensabgleich, festes Feld, Mannschaftsführer, laufende Runde', async () => {
  const { namensSchluessel, laufendeMeldung, meineMannschaften } = await import('../src/index.js');
  assert.equal(namensSchluessel('Müller, Hans-Peter'), namensSchluessel('Hans Peter Mueller'));
  const vr = [{ klasse: 'Erwachsene', mannschaften: [{ name: 'Erwachsene', spieler: [{ name: 'Muster, Max' }] }, { name: 'Erwachsene II', spieler: [{ name: 'Jung, Jan' }] }] },
    { klasse: 'Jugend 15', mannschaften: [{ name: 'Jugend 15', spieler: [{ name: 'Jung, Jan' }] }] }];
  const rr = [{ klasse: 'Erwachsene', mannschaften: [{ name: 'Erwachsene III', spieler: [{ name: 'Muster, Max' }] }] }];
  assert.equal(laufendeMeldung({ vorrunde: vr, rueckrunde: rr }, new Date('2026-12-09')), vr);
  assert.equal(laufendeMeldung({ vorrunde: vr, rueckrunde: rr }, new Date('2027-01-15')), rr);
  assert.equal(laufendeMeldung({ vorrunde: vr }, new Date('2027-01-15')), vr);
  const stamm = { mitglieder: [{ name: 'Max Muster', email: 'max@x.de', rolle: 'spieler' }, { name: 'Jannik J.', email: 'jan@x.de', rolle: 'spieler', spieler: 'Jung, Jan' }, { name: 'Niemand', email: 'n@x.de', rolle: 'spieler' }],
    mannschaften: [{ team: 'Erwachsene IV', fuehrer: [{ name: 'Max', email: 'max@x.de' }] }] };
  assert.deepEqual(meineMannschaften('max@x.de', stamm, vr).sort(), ['Erwachsene', 'Erwachsene IV']);
  assert.deepEqual(meineMannschaften('jan@x.de', stamm, vr).sort(), ['Erwachsene II', 'Jugend 15']);
  assert.deepEqual(meineMannschaften('n@x.de', stamm, vr), []);
});

test('Meine Mannschaft: /api/me liefert Mannschaften, Stammdaten speichern das Feld „spieler“', async () => {
  const env = setup(); await upload(env);
  const daten = { saison: '2026/27', qttr: { stichtage: [], spieler: [] }, meldungen: { vorrunde: [{ klasse: 'Erwachsene', mannschaften: [{ name: 'Erwachsene II', spieler: [{ name: 'Muster, Max' }] }] }] } };
  await handle(req('/api/admin/spieler', { method: 'PUT', headers: { authorization: 'Bearer dummy-upload-token-for-tests' }, body: JSON.stringify(daten) }), env, deps);
  assert.equal((await stammPut(env, { mitglieder: [{ name: 'M', email: 'max@example.org', rolle: 'spieler', spieler: 'Muster, Max' }], mannschaften: [] })).status, 200);
  const me = await (await handle(req('/api/me', { headers: { 'cf-access-jwt-assertion': await token('max@example.org') } }), env, deps)).json();
  assert.deepEqual(me.meine, ['Erwachsene II']);
  const g = await (await handle(req('/api/stammdaten', { headers: { 'cf-access-jwt-assertion': await token('ralf@example.org') } }), env, deps)).json();
  assert.deepEqual(g.spielerNamen, ['Muster, Max']);
  assert.deepEqual(g.zuordnung['max@example.org'], ['Erwachsene II']);
});

test('Upload click-TT-Seiten: nur mit Token, gibt fehlende Seiten weiter und speichert erst vollständige', async () => {
  const env = setup();
  const put = (body, auth = 'Bearer dummy-upload-token-for-tests') => handle(req('/api/admin/clicktt', { method: 'PUT', headers: { authorization: auth }, body: JSON.stringify(body) }), env, deps2);
  let antwort = { fehlendeSeiten: ['clubMeetings?x=1'] };
  const deps2 = { ...deps, abrufen: async (e, o) => { assert.equal(o.sammeln, true); return antwort; } };
  assert.equal((await put({ seiten: {} }, 'Bearer falsch')).status, 401);
  assert.equal((await put({ seiten: { a: 1 } })).status, 400);
  assert.deepEqual(await (await put({ seiten: {} })).json(), { fehlendeSeiten: ['clubMeetings?x=1'] });
  assert.equal(env.TT.m.get('clicktt:seiten'), undefined);
  antwort = { spiele: 4 };
  assert.equal((await put({ seiten: { 'clubMeetings?x=1': '<html>' } })).status, 200);
  assert.ok(env.TT.m.get('clicktt:seiten').includes('clubMeetings'));
});
