// Abruf mit nachgebauten Seiten (kein Netz): prüft Ablauf, Zwischenspeicher und Schonung von click-TT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrufen, saisonZeitraum } from '../src/abruf.js';
import { VEREINSPLAN, GRUPPE, BERICHT } from './clicktt-fixtures.mjs';

function memoryKV() {
  const m = new Map();
  return { m, async get(k, t) { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); }, async list() { return { keys: [] }; } };
}
const LOKAL = '<h2>Spiellokal 1</h2><p>TV Halle<br/>Wiesenplätz 2, 68782 Brühl<br/></p>';
function fakeFetch() {
  const aufrufe = [];
  const holen = async (url, opts) => {
    aufrufe.push({ url, ua: opts.headers['user-agent'] });
    if (url.startsWith('https://www.mytischtennis.de/')) return new Response(`<table><tr><td>1</td><td>5</td><td><span>m</span><span>Anna Muster</span></td><td>V</td><td>1662</td></tr></table>`);
    const pfad = url.split('/wa/')[1];
    const body = pfad.startsWith('clubMeetings') ? VEREINSPLAN : pfad.startsWith('groupPage') ? GRUPPE
      : pfad.startsWith('clubMeetingReport') ? BERICHT : pfad.startsWith('clubInfoDisplay') ? LOKAL : null;
    return body ? new Response(body) : new Response('x', { status: 404 });
  };
  return { holen, aufrufe };
}

test('Saisonzeitraum wechselt am 1. Juli', () => {
  assert.equal(saisonZeitraum(new Date('2026-12-06')).saison, '2026/27');
  assert.equal(saisonZeitraum(new Date('2027-06-30')).von, '01.07.2026');
  assert.equal(saisonZeitraum(new Date('2027-07-01')).saison, '2027/28');
});

test('Abruf speichert Spiele, Tabellen, Berichte, Bilanzen; nur erlaubte Seiten', async () => {
  const env = { TT: memoryKV() };
  const { holen, aufrufe } = fakeFetch();
  const r = await abrufen(env, { holen, pause: 0, jetzt: new Date('2026-12-06T03:10:00Z') });
  assert.equal(r.spiele, 4);
  assert.equal(r.berichte, 3);
  for (const a of aufrufe) {
    if (a.url.startsWith('https://www.mytischtennis.de/rankings/andro-rangliste?')) continue;
    assert.match(a.url, /\/wa\/(clubMeetings|groupPage|clubMeetingReport|clubInfoDisplay)\?/);
    assert.doesNotMatch(a.url, /Portrait|groupMeetingReport|nuDokument/);
    assert.match(a.ua, /TTDashboard/);
  }
  assert.match(aufrufe.find((a) => /clubMeetings/.test(a.url)).url, /searchTimeRangeFrom=01.07.2026.*searchTimeRangeTo=30.06.2027/);
  const d = JSON.parse(env.TT.m.get('spiele'));
  assert.equal(d.saison, '2026/27');
  assert.equal(d.gruppen['523368'].tabelle[0].mannschaft, 'TV Brühl');
  assert.equal(d.gruppen['523368'].liga, 'Erwachsene Kreisliga Staffel 2');
  assert.deepEqual(d.lokale['6817:1'], { name: 'TV Halle', adresse: 'Wiesenplätz 2, 68782 Brühl' });
  assert.ok(d.spiele[1].bericht.html.includes('ttb-spielbericht'));
  assert.ok(d.bilanzen.length > 0);
  assert.deepEqual(d.qttrAktuell.spieler, [{ name: 'Muster, Anna', personId: null, qttr: 1662, dRang: 5 }]);

  // Zweiter Lauf: genehmigte Berichte und Spiellokale kommen aus dem Speicher.
  const zweiter = fakeFetch();
  await abrufen(env, { holen: zweiter.holen, pause: 0 });
  assert.equal(zweiter.aufrufe.filter((a) => /clubInfoDisplay/.test(a.url)).length, 0);
  assert.equal(zweiter.aufrufe.filter((a) => /clubMeetingReport/.test(a.url)).length, 0, 'genehmigte Berichte werden nicht erneut geholt');
});

test('Nachhol-Lauf ohne offene Berichte ruft nichts ab', async () => {
  const env = { TT: memoryKV() };
  env.TT.m.set('spiele', JSON.stringify({ spiele: [], offeneBerichte: [] }));
  const { holen, aufrufe } = fakeFetch();
  assert.deepEqual(await abrufen(env, { holen, pause: 0, nurNachholen: true }), { uebersprungen: true });
  assert.equal(aufrufe.length, 0);
});

test('Leerer Spielplan bricht ab, ohne gespeicherte Daten zu überschreiben', async () => {
  const env = { TT: memoryKV() };
  env.TT.m.set('spiele', '{"spiele":[1]}');
  await assert.rejects(abrufen(env, { holen: async () => new Response('<html></html>'), pause: 0 }), /leer/);
  assert.equal(env.TT.m.get('spiele'), '{"spiele":[1]}');
});

test('Seiten vom PC: fehlende Seiten werden gemeldet, erst vollständig wird gespeichert', async () => {
  const env = { TT: memoryKV() };
  const { holen: quelle } = fakeFetch();
  const keinNetz = async (url) => { if (url.includes('click-tt')) throw new Error('kein click-TT-Abruf erlaubt'); return quelle(url, { headers: {} }); };
  const jetzt = new Date('2026-12-06T03:10:00Z');
  const seiten = {};
  let r;
  for (let runde = 0; runde < 5; runde++) {
    r = await abrufen(env, { holen: keinNetz, pause: 0, jetzt, seiten, sammeln: true, kiBudget: 0 });
    if (!r.fehlendeSeiten) break;
    assert.equal(env.TT.m.get('spiele'), undefined);
    for (const p of r.fehlendeSeiten) seiten[p] = await (await quelle('https://battv.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/' + p, { headers: {} })).text();
  }
  assert.ok(!r.fehlendeSeiten);
  assert.equal(r.spiele, 4);
  assert.ok(JSON.parse(env.TT.m.get('spiele')).spiele.length === 4);
});

test('Gespeicherte Seiten werden ohne click-TT-Abruf genutzt', async () => {
  const env = { TT: memoryKV() };
  const { holen: quelle } = fakeFetch();
  const jetzt = new Date('2026-12-06T03:10:00Z');
  const seiten = {};
  for (let i = 0; i < 5; i++) {
    const r = await abrufen(env, { holen: quelle, pause: 0, jetzt, seiten, sammeln: true, kiBudget: 0 });
    if (!r.fehlendeSeiten) break;
    for (const p of r.fehlendeSeiten) seiten[p] = await (await quelle('https://x/wa/' + p, { headers: {} })).text();
  }
  env.TT.m.set('clicktt:seiten', JSON.stringify(seiten));
  const urls = [];
  const r = await abrufen(env, { holen: async (u, o) => { urls.push(u); return quelle(u, o); }, pause: 0, jetzt, ki: null });
  assert.equal(r.spiele, 4);
  assert.ok(!urls.some((u) => u.includes('click-tt')));
});

test('Abruf merkt Herbstmeister vor, sobald die Vorrunde in der Tabelle beendet ist', async () => {
  const env = { TT: memoryKV() };
  const basis = fakeFetch().holen;
  const holen = async (url, opt) => {
    const r = await basis(url, opt);
    if (!/groupPage/.test(String(url))) return r;
    // 3 Mannschaften: Vorrunde = 2 Begegnungen. In der Vorlage hat jede Mannschaft 8.
    const html = (await r.text()).replaceAll('<td align="center">8</td>', '<td align="center">2</td>');
    return new Response(html, { status: 200 });
  };
  await abrufen(env, { holen, pause: 0, jetzt: new Date('2026-12-22T05:00:00Z') });
  const v = Object.values(JSON.parse(env.TT.m.get('vorschlaege')));
  assert.ok(v.some((x) => x.wer === 'Erwachsene I' && x.saison === '2026/27' && x.wettbewerb === 'Erwachsene Kreisliga Staffel 2'), JSON.stringify(v));
});
