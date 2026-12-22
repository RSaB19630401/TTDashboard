// Tests mit nachgebauten Ausschnitten der öffentlichen click-TT-Seiten (Namen sind Platzhalter).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVereinsspielplan, parseGruppe, parseBericht, parseSpiellokale } from '../src/clicktt.js';
import { bilanzen, spielbericht, ics, googleKalenderLink } from '../src/spiele.js';
import { VEREINSPLAN, GRUPPE, BERICHT, zeile, B } from './clicktt-fixtures.mjs';



test('Vereinsspielplan: Termine, Verlegung, Ergebnis, Bericht-Link, nicht angetreten', () => {
  const s = parseVereinsspielplan(VEREINSPLAN);
  assert.equal(s.length, 4);
  assert.deepEqual([s[0].datum, s[0].zeit, s[0].verlegt, s[0].ortClub, s[0].ortNr, s[0].liga], ['2026-09-17', '19:40', true, '6590', '1', 'E Kr Kl B']);
  assert.match(s[0].ursprung, /16\.09\.2026/);
  assert.equal(s[0].gast, 'TV Brühl III');
  assert.equal(s[1].ergebnis, '10:0');
  assert.equal(s[1].meeting, '16093688');
  assert.equal(s[1].championship, 'SK Bz. HD 26/27');
  assert.equal(s[1].group, '523368');
  assert.equal(s[1].genehmigt, true);
  assert.equal(s[1].verlegt, false);
  assert.equal(s[2].nichtAngetreten, true);
  assert.equal(s[3].ergebnis, null);
  assert.equal(s[3].meeting, null);
});


test('Gruppenseite: Liganame, Tabelle mit Tendenz, Spielplan', () => {
  const g = parseGruppe(GRUPPE);
  assert.equal(g.liga, 'Erwachsene Kreisliga Staffel 2');
  assert.equal(g.tabelle.length, 3);
  assert.deepEqual(g.tabelle[0], { rang: 1, mannschaft: 'TV Brühl', begegnungen: 8, s: 7, u: 1, n: 0, spiele: '60:20', diff: '+40', punkte: '15:1', tendenz: 'aufstieg' });
  assert.equal(g.tabelle[1].tendenz, 'relegation-auf');
  assert.equal(g.tabelle[2].tendenz, null);
  assert.equal(g.spielplan.length, 2);
  assert.equal(g.spielplan[0].ergebnis, '7:3');
  assert.equal(g.spielplan[1].datum, '2026-11-26', 'Datum der Vorzeile wird übernommen');
});


test('Spielbericht: Kopf, Doppel/Einzel, Sätze, Fußzeile', () => {
  const b = parseBericht(BERICHT);
  assert.equal(b.liga, 'Erwachsene Kreisliga Staffel 2');
  assert.match(b.titel, /TV Brühl - Gast B II, 18\.09\.2026, 20:30 Uhr/);
  assert.equal(b.spiele.length, 6, 'Leer- und Summenzeile werden ignoriert');
  const d1 = b.spiele[0];
  assert.equal(d1.doppel, true);
  assert.deepEqual(d1.heim.map((p) => p.name), ['Muster, Anna', 'Beispiel, Ben']);
  assert.equal(d1.heim[0].person, '1');
  assert.equal(d1.heim[0].club, '6817');
  assert.deepEqual(d1.saetze, ['11:7', '11:7', '11:8']);
  assert.equal(d1.sieger, 'heim');
  assert.equal(b.spiele[3].saetzeStand, '3:2');
  assert.equal(b.beginn, '20:30 Uhr');
  assert.equal(b.ende, '22:15 Uhr');
  assert.equal(b.bemerkungen, null);
  assert.equal(b.genehmigt, true);
});

test('Spielbericht kampflos: „nicht anwesend“ ohne Sieger', () => {
  const html = `<table class="result-set"><tr><th></th><th>TV Brühl II</th><th>Gast C</th><th>1. Satz</th><th>2. Satz</th><th>3. Satz</th><th>4. Satz</th><th>5. Satz</th><th>Sätze</th><th>Spiele</th></tr>
${zeile('3-3', B(5, 'Jung, Jan'), ' nicht anwesend ', [], '&nbsp;', '&nbsp;')}</table><p>Spielbericht noch nicht genehmigt.</p>`;
  const b = parseBericht(html);
  assert.equal(b.spiele[0].gast[0].name, 'nicht anwesend');
  assert.equal(b.spiele[0].sieger, null);
  assert.equal(b.genehmigt, false);
});

test('Spiellokale der Vereinsseite', () => {
  const html = `<h2>Kontaktadresse</h2><p>X<br/> X, 68782 Brühl</p><h2>Spiellokal 1</h2>
<p>TV Halle<br/>
Wiesenplätz 2, 68782 Brühl<br/>
<a href="https://example.org/" target="_blank">https://example.org/</a><br />
<a href="https://www.google.com/maps/dir/?api=1&amp;destination=x" target="_blank">Routenplaner</a><br />
</p><h2>Spiellokal 2</h2><p>Schulhalle<br/>Schulstr. 1, 68782 Brühl<br/></p>`;
  assert.deepEqual(parseSpiellokale(html), {
    1: { name: 'TV Halle', adresse: 'Wiesenplätz 2, 68782 Brühl' },
    2: { name: 'Schulhalle', adresse: 'Schulstr. 1, 68782 Brühl' },
  });
});

test('Bilanzen nur für eigene Spieler, Doppel getrennt', () => {
  const spiel = parseVereinsspielplan(VEREINSPLAN)[1];
  const liste = bilanzen([{ spiel, bericht: parseBericht(BERICHT) }]);
  const anna = liste.find((s) => s.name === 'Muster, Anna');
  assert.deepEqual([anna.einzel, anna.doppel], [{ s: 2, n: 0 }, { s: 1, n: 0 }]);
  assert.deepEqual(anna.positionen, ['1']);
  const tom = liste.find((s) => s.name === 'Test, Tom');
  assert.deepEqual([tom.einzel, tom.doppel], [{ s: 0, n: 1 }, { s: 0, n: 1 }]);
  assert.ok(!liste.some((s) => s.name.startsWith('Gegner')));
  // Getrennt je Mannschaft: Jugend-Pokalspiel zählt nicht zu den Erwachsenen
  const zwei = bilanzen([{ spiel: { ...spiel, team: 'Erwachsene' }, bericht: parseBericht(BERICHT) }, { spiel: { ...spiel, team: 'Jugend 15' }, bericht: parseBericht(BERICHT) }]);
  const a2 = zwei.find((s) => s.name === 'Muster, Anna');
  assert.deepEqual(a2.einzel, { s: 4, n: 0 });
  assert.deepEqual(a2.proTeam['Erwachsene'].einzel, { s: 2, n: 0 });
  assert.deepEqual(a2.proTeam['Jugend 15'].positionen, ['1']);
});

test('Automatischer Spielbericht mit HTML ohne Skript-Einschleusung', () => {
  const spiel = { ...parseVereinsspielplan(VEREINSPLAN)[1], ergebnis: '4:2', gast: 'Gast <b>B</b> II' };
  const r = spielbericht(spiel, parseBericht(BERICHT));
  assert.match(r.text, /^TV Brühl gewinnt zu Hause 4:2 gegen Gast <b>B<\/b> II\./);
  assert.match(r.text, /Doppeln ging es mit 1:1/);
  assert.match(r.text, /Ungeschlagen blieb Anna Muster \(2:0\)/);
  assert.match(r.text, /fünften Satz gewann Ben Beispiel gegen Gert Gegner/);
  assert.ok(!r.html.includes('<b>B</b>'));
  assert.ok(r.html.includes('Gast &lt;b&gt;B&lt;/b&gt; II'));
});

test('Kalender: gültiges ICS mit Ort und Zeitzone', () => {
  const spiele = parseVereinsspielplan(VEREINSPLAN);
  const k = ics(spiele, { '6817:1': { name: 'TV Halle', adresse: 'Wiesenplätz 2, 68782 Brühl' } }, new Date('2026-12-06T10:00:00Z'));
  assert.match(k, /^BEGIN:VCALENDAR\r\n/);
  assert.equal((k.match(/BEGIN:VEVENT/g) || []).length, 4);
  assert.match(k, /DTSTART;TZID=Europe\/Berlin:20260918T203000/);
  assert.match(k, /LOCATION:TV Halle\\, Wiesenplätz 2\\, 68782 Brühl/);
  assert.match(k, /UID:16093688@ttdashboard/);
  assert.ok(k.split('\r\n').every((z) => z.length <= 75));
  const g = new URL(googleKalenderLink(spiele[3], { name: 'TV Halle', adresse: 'Wiesenplätz 2, 68782 Brühl' }));
  assert.equal(g.searchParams.get('dates'), '20261211T200000/20261211T230000');
});

test('Spielbericht bei nicht angetretener Mannschaft ohne Einzelauswertung', () => {
  const spiel = parseVereinsspielplan(VEREINSPLAN)[2];
  const r = spielbericht(spiel, parseBericht(BERICHT));
  assert.equal(r.text, 'TV Brühl II gewinnt zu Hause kampflos 10:0 gegen Gast C, weil eine Mannschaft nicht angetreten ist.');
});

test('Mannschaftsnamen und feste Reihenfolge', async () => {
  const { mannschaftsName, mannschaftsRang } = await import('../src/spiele.js');
  assert.equal(mannschaftsName('Erwachsene Kreisliga Staffel 2', 'TV Brühl'), 'Erwachsene');
  assert.equal(mannschaftsName('Erwachsene Kreisklasse D Staffel 2', 'TV Brühl IV'), 'Erwachsene IV');
  assert.equal(mannschaftsName('Jungen 15 Verbandsliga', 'TV Brühl'), 'Jugend 15');
  assert.equal(mannschaftsName('Jugend 15 Kreisklasse A', 'TV Brühl II'), 'Jugend 15 II');
  assert.equal(mannschaftsName('Jungen 19 Verbandsklasse Nord', 'TV Brühl'), 'Jugend 19');
  assert.equal(mannschaftsName('Ju 15 Pok', 'TV Brühl'), 'Jugend 15');
  assert.equal(mannschaftsName('Ju 19 Pok', 'TV Brühl'), 'Jugend 19');
  assert.equal(mannschaftsName('E Kr Li', 'TV Brühl'), 'Erwachsene');
  const namen = ['Jugend 15 II', 'Erwachsene III', 'Jugend 15', 'Erwachsene', 'Jugend 19', 'Erwachsene IV', 'Erwachsene II'];
  assert.deepEqual(namen.sort((a, b) => mannschaftsRang(a) - mannschaftsRang(b)),
    ['Erwachsene', 'Erwachsene II', 'Erwachsene III', 'Erwachsene IV', 'Jugend 19', 'Jugend 15', 'Jugend 15 II']);
});

test('myTischtennis-Rangliste: Remix-Daten und HTML-Ersatz', async () => {
  const { parseRangliste } = await import('../src/mytt.js');
  const ctx = { state: { loaderData: { x: { blockLoaderData: { 'u-1': { currentPage: 0, maxRows: 2, entries: [
    { rank: 1, fedRank: 1662, lastname: 'Muster', firstname: 'Anna', personId: 'NU1', germanRank: 13748 },
    { rank: 2, fedRank: 1580, lastname: 'Beispiel', firstname: 'Ben', personId: 'NU2', germanRank: 20000 }] } } } } } };
  const html = `<script>window.__remixContext = ${JSON.stringify(ctx)};</script>`;
  assert.deepEqual(parseRangliste(html), [
    { name: 'Muster, Anna', personId: 'NU1', qttr: 1662, dRang: 13748 },
    { name: 'Beispiel, Ben', personId: 'NU2', qttr: 1580, dRang: 20000 }]);
  const tabelle = `<table><tr><th>Rang</th></tr><tr class="false"><td>1</td><td>13748</td><td><span aria-label="weiblich">w</span><span>Anna<!-- --> <!-- -->Muster</span></td><td><a class="link" href="/x">TV Brühl 1912 e.V.</a></td><td><span class="w-[4ch] tabular-nums">1662</span></td></tr></table>`;
  assert.deepEqual(parseRangliste(tabelle), [{ name: 'Muster, Anna', personId: null, qttr: 1662, dRang: 13748 }]);
});

test('myTischtennis-Rangliste angemeldet: Spalte TTR, Name als Link, person-ID', async () => {
  const { parseRanglisteTabelle } = await import('../src/mytt.js');
  const html = `<table><thead><tr><th>Rang</th><th>D-Rang</th><th>Spieler</th><th>Verein</th><th>TTR</th></tr></thead><tbody>
<tr class="false"><td>1</td><td>12250</td><td><span aria-label="männlich">m</span><a class="link" data-testid="click-tt-player-popup.trigger.2366043" href="/community/external-profile?user-id=x">Anna Muster</a></td><td><a class="link" href="/v">TV Brühl 1912 e.V.</a></td><td><span class="w-[4ch] tabular-nums">1678</span></td></tr>
<tr class="false"><td>2</td><td>30000</td><td><span aria-label="männlich">m</span><span>Ben<!-- --> <!-- -->von Beispiel</span></td><td>V</td><td><span>1400</span></td></tr></tbody></table>`;
  const r = parseRanglisteTabelle(html);
  assert.equal(r.wert, 'TTR');
  assert.deepEqual(r.spieler[0], { name: 'Muster, Anna', personId: '2366043', ttr: 1678, dRang: 12250 });
  assert.equal(r.spieler[1].ttr, 1400);
  assert.equal(parseRanglisteTabelle(html.replace('<th>TTR</th>', '<th>Q-TTR</th>')).wert, 'Q-TTR');
});

test('Erzählender Bericht: Ton nach Ergebnis, kampflos sachlich, nur echte Daten', async () => {
  const { erzaehlung } = await import('../src/spiele.js');
  const spiel = parseVereinsspielplan(VEREINSPLAN)[1];
  const b = parseBericht(BERICHT);
  const sieg = erzaehlung({ ...spiel, ergebnis: '9:7' }, b);
  assert.ok(sieg.absaetze.some((a) => /12:10 im Entscheidungssatz/.test(a)));
  assert.ok(sieg.absaetze.some((a) => /Ungeschlagen blieb Anna Muster \(2:0\)/.test(a)));
  assert.ok(sieg.absaetze.some((a) => /1 Stunde und 45 Minuten/.test(a)));
  const niederlage = erzaehlung({ ...spiel, ergebnis: '1:9' }, b);
  assert.ok(!/Sieg|gewinnt|stolz/.test(niederlage.ueberschrift + niederlage.absaetze.at(-1)));
  const kampflos = erzaehlung(parseVereinsspielplan(VEREINSPLAN)[2], b);
  assert.equal(kampflos.absaetze.length, 1);
  assert.match(kampflos.absaetze[0], /nicht antreten/);
  assert.equal(erzaehlung({ ...spiel, ergebnis: '9:7' }, b).ueberschrift, sieg.ueberschrift, 'gleiche Eingabe, gleicher Text');
  assert.ok(spielbericht({ ...spiel, ergebnis: '9:7', gast: '<b>X</b>' }, b).prosa.html.includes('&lt;b&gt;X'));
});

test('Einsatzübersicht: Spalten nach Position, Ersatz rechts, Doppel getrennt', async () => {
  const { einsatzMatrix } = await import('../src/spiele.js');
  const P = (n) => ({ name: n, person: n });
  const e = (paarung, doppel, uns, sieg) => ({ paarung, doppel, sieger: sieg ? 'heim' : 'gast', heim: uns.map(P), gast: uns.map(() => P('Gegner, G')) });
  const spiele = [
    { datum: '2026-10-01', heim: 'TV Brühl III', gast: 'SV A', ergebnis: '3:1', team: 'Erwachsene III', einzel: [e('D1-D1', true, ['B, b', 'A, a'], true), e('1-1', false, ['A, a'], true), e('2-2', false, ['B, b'], false), e('1-2', false, ['A, a'], true)] },
    { datum: '2026-09-01', heim: 'SV B', gast: 'TV Brühl III', ergebnis: '1:1', team: 'Erwachsene III', einzel: [{ ...e('D1-D1', true, ['A, a', 'B, b'], true), heim: [P('X'), P('Y')], gast: [P('A, a'), P('B, b')], sieger: 'gast' }, { paarung: '2-1', doppel: false, sieger: 'heim', heim: [P('Z')], gast: [P('E, e')] }] },
  ];
  const bil = [{ name: 'E, e', person: 'E, e', proTeam: { 'Erwachsene IV': { einzel: { s: 5, n: 0 }, doppel: { s: 0, n: 0 } }, 'Erwachsene III': { einzel: { s: 0, n: 1 }, doppel: { s: 0, n: 0 } } } }];
  const m = einsatzMatrix(spiele, 'Erwachsene III', bil);
  assert.deepEqual(m.zeilen.map((z) => z.gegner), ['SV B', 'SV A']);
  assert.deepEqual(m.einzel.spalten.map((s) => [s.name, s.ersatz]), [['A, a', false], ['B, b', false], ['E, e', true]]);
  assert.deepEqual(m.einzel.matrix[1], [{ s: 2, n: 0 }, { s: 0, n: 1 }, null]);
  assert.deepEqual(m.einzel.summe[0], { einsaetze: 1, s: 2, n: 0 });
  assert.equal(m.doppel.spalten.length, 1, 'gleiche Paarung in anderer Reihenfolge ist eine Spalte');
  assert.deepEqual(m.doppel.summe[0], { einsaetze: 2, s: 2, n: 0 });
});

test('Pokalspiele erkennen und lesbar benennen', async () => {
  const { istPokal, ligaAnzeige } = await import('../src/spiele.js');
  assert.ok(istPokal({ liga: 'Ju 15 Pok', championship: null }));
  assert.ok(istPokal({ liga: '', championship: 'Pokal Bz. HD 26/27' }));
  assert.ok(istPokal({ wettbewerb: 'Pokal' }));
  assert.ok(!istPokal({ liga: 'Jungen 15 Verbandsliga', championship: 'VSK Bad. 26/27' }));
  assert.equal(ligaAnzeige({ liga: 'Ju 15 Pok' }), 'Pokal Jugend 15');
  assert.equal(ligaAnzeige({ liga: 'Erwachsene Kreisliga Staffel 2' }), 'Erwachsene Kreisliga Staffel 2');
});
