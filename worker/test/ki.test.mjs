// KI-Spielberichte ohne Netz: Fakten, Prüfung der Antwort, Zwischenspeicher, Fehlerbehandlung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kiFakten, antwortPruefen, kiBerichte, faktenHash, MODELL } from '../src/ki.js';
import { parseBericht } from '../src/clicktt.js';
import { abrufen } from '../src/abruf.js';
import { BERICHT, VEREINSPLAN, GRUPPE } from './clicktt-fixtures.mjs';

function memoryKV() {
  const m = new Map();
  return { m, async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); }, async list() { return { keys: [] }; } };
}
const SPIEL = { meeting: 'm1', datum: '2026-09-18', zeit: '20:30', heim: 'TV Brühl', gast: 'Gast B II', ergebnis: '10:0', liga: 'Erwachsene Kreisliga Staffel 2', team: 'Erwachsene' };
const bericht = () => parseBericht(BERICHT);
const ANTWORT = 'Klarer Heimsieg\n\nDer TV Brühl gewann mit 10:0 gegen Gast B II.\n\nEin starker Abend.';
function fakeClient(text = ANTWORT, opts = {}) {
  const anfragen = [];
  return { anfragen, beta: { messages: { create: async (p) => {
    anfragen.push(p);
    if (opts.fehler) throw Object.assign(new Error('x'), { status: opts.fehler });
    return { model: MODELL, stop_reason: opts.stop || 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] };
  } } } };
}

test('Fakten aus Sicht des TV Brühl, ohne Fakten bei kampflos', () => {
  const f = kiFakten(SPIEL, bericht());
  assert.match(f, /Endergebnis \(TV Brühl zuerst\): 10:0 – Sieg/);
  assert.match(f, /Heimspiel/);
  assert.match(f, /Zwischenstand 1:0/);
  assert.equal(kiFakten({ ...SPIEL, nichtAngetreten: true }, bericht()), null);
  // Als Gast werden Sätze und Ergebnis gedreht
  const g = kiFakten({ ...SPIEL, heim: 'Gast B II', gast: 'TV Brühl', ergebnis: '0:10' }, { ...bericht(), spiele: bericht().spiele.map((e) => ({ ...e, heim: e.gast, gast: e.heim, sieger: e.sieger === 'heim' ? 'gast' : 'heim', saetze: e.saetze.map((x) => x.split(':').reverse().join(':')), saetzeStand: e.saetzeStand?.split(':').reverse().join(':') })) });
  assert.match(g, /Endergebnis \(TV Brühl zuerst\): 10:0 – Sieg/);
  assert.equal(g.split('Spielverlauf')[1], f.split('Spielverlauf')[1]);
});

test('Antwort wird zerlegt; erfundene Ergebnisse werden abgelehnt', () => {
  const f = kiFakten(SPIEL, bericht());
  assert.deepEqual(antwortPruefen('# **Klarer Sieg**\n\nAbsatz eins mit 10:0.\n\nAbsatz zwei.', f), { ueberschrift: 'Klarer Sieg', absaetze: ['Absatz eins mit 10:0.', 'Absatz zwei.'] });
  assert.throws(() => antwortPruefen('Titel\n\nEs stand 7:3.', f), /7:3/);
  assert.throws(() => antwortPruefen('Nur eine Zeile', f), /Überschrift/);
  assert.doesNotThrow(() => antwortPruefen('Titel\n\nNach 2:1-Satzführung gewann sie.', f));
});

test('Jeder Bericht wird einmal geschrieben und gespeichert', async () => {
  const env = { TT: memoryKV() };
  const client = fakeClient();
  const liste = [{ spiel: SPIEL, bericht: bericht() }, { spiel: { ...SPIEL, meeting: 'm2' }, bericht: { ...bericht(), genehmigt: false } }];
  const r1 = await kiBerichte(env, liste, { client });
  assert.equal(r1.aufrufe, 2, 'auch noch nicht genehmigte Berichte werden geschrieben');
  const p = client.anfragen[0];
  assert.equal(p.model, 'claude-opus-5-5');
  assert.deepEqual(p.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(p.fallbacks, 'default');
  assert.equal(p.temperature, undefined);
  assert.equal(r1.texte.get('m1').ueberschrift, 'Klarer Heimsieg');
  assert.equal(JSON.parse(env.TT.m.get('prosa:m1')).hash, faktenHash(kiFakten(SPIEL, bericht())));
  const r2 = await kiBerichte(env, liste, { client });
  assert.equal(r2.aufrufe, 0);
  const geaendert = await kiBerichte(env, [{ spiel: { ...SPIEL, meeting: 'm2', ergebnis: '9:1' }, bericht: bericht() }], { client });
  assert.equal(geaendert.aufrufe, 1, 'geänderter Bericht wird neu geschrieben');
  assert.equal(r2.texte.get('m1').absaetze.length, 2);
});

test('Budget, Fehlversuche und ungültiger Schlüssel', async () => {
  const env = { TT: memoryKV() };
  const liste = ['a', 'b', 'c'].map((m) => ({ spiel: { ...SPIEL, meeting: m }, bericht: bericht() }));
  const r = await kiBerichte(env, liste, { client: fakeClient(), budget: 2 });
  assert.equal(r.aufrufe, 2); assert.equal(r.offen, 1);
  // Erfundenes Ergebnis: dreimal versuchen, dann aufgeben (regelbasierter Text bleibt)
  const env2 = { TT: memoryKV() };
  const schlecht = fakeClient('Titel\n\nEs stand 7:3.');
  for (let i = 0; i < 4; i++) await kiBerichte(env2, liste.slice(0, 1), { client: schlecht });
  assert.equal(schlecht.anfragen.length, 3);
  // 401: Lauf bricht ab
  const env3 = { TT: memoryKV() };
  const r3 = await kiBerichte(env3, [...liste, ...liste.map((x) => ({ ...x, spiel: { ...x.spiel, meeting: x.spiel.meeting + '2' } }))], { client: fakeClient(ANTWORT, { fehler: 401 }), budget: 10 });
  assert.ok(r3.abbruch); assert.equal(r3.aufrufe, 5);
  // Ohne Schlüssel: nichts tun
  const r4 = await kiBerichte({ TT: memoryKV() }, liste, { client: null });
  assert.equal(r4.aufrufe, 0); assert.equal(r4.offen, 0);
});

test('Abruf nutzt KI-Text im Spielbericht', async () => {
  const env = { TT: memoryKV() };
  const holen = async (url) => {
    if (url.startsWith('https://www.mytischtennis.de/')) return new Response('<html></html>');
    const pfad = url.split('/wa/')[1];
    return new Response(pfad.startsWith('clubMeetings') ? VEREINSPLAN : pfad.startsWith('groupPage') ? GRUPPE : pfad.startsWith('clubMeetingReport') ? BERICHT : '');
  };
  const r = await abrufen(env, { holen, pause: 0, ki: fakeClient(), jetzt: new Date('2026-12-06T03:10:00Z') });
  assert.ok(r.kiTexte >= 1);
  const d = JSON.parse(env.TT.m.get('spiele'));
  const s = d.spiele.find((x) => x.meeting === '16093688');
  assert.equal(s.bericht.prosa.quelle, 'claude');
  assert.equal(s.bericht.prosa.ueberschrift, 'Klarer Heimsieg');
  const kampflos = d.spiele.find((x) => x.meeting === '16308094');
  assert.equal(kampflos.bericht.prosa.quelle, 'regel');
});

test('Namen unserer Spieler werden markiert (voller Name und Nachname)', async () => {
  const { namenMarkieren } = await import('../src/spiele.js');
  const teile = namenMarkieren('Ida Kalous gewann, danach siegte Kalous gegen Ries. Kalousek nicht.', ['Kalous, Ida']);
  assert.deepEqual(teile.filter((x) => x.spieler).map((x) => x.t), ['Ida Kalous', 'Kalous']);
  assert.equal(teile.map((x) => x.t).join(''), 'Ida Kalous gewann, danach siegte Kalous gegen Ries. Kalousek nicht.');
});
