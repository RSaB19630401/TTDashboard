import test from 'node:test';
import assert from 'node:assert';
import { meldungAuswerten } from './meldung-pdf.mjs';
import { qttrListeAuswerten } from './qttr.mjs';

// Aufbau wie in den echten PDFs, Namen, Werte und Lizenznummern sind erfunden.
test('Mannschaftsmeldung: verschachtelte Zeilen, zwei Spieler pro Zeile, Vermerke, Altersklassen', () => {
  const zeilen = [
    'Heidelberg | 2026/27', 'Musterverein (999)', 'Mannschaftsmeldung (Vorrunde)',
    'Kontaktadresse   Erwachsene Muster, Max; [Kontakt]   2.2   1300   Beta, Bernd (1980/o)   GER   222222',
    'Rg. Q-TTR Name, Vorname   Nat. A   Lizenz-   Status',
    'Spiellokal 1   [Kontakt]   2.1   1400   Alpha, Anna (1990/w)   POL eA 111111',
    'SBE   ... Spielberechtigung für den Erwachsenensport',
    'A   ... Ausländer   1.1   1500   Gamma, Gerd (1970/o) GER   333333   2.10 900   Delta, Dora (1960/w)   GER   444444',
    '1.2   1023*   Epsilon, Emil (1985/o)   GER   555555   SPV, RES',
    'Langername, Vorname   1.3   -   Schwabedissen, Marcusxx (1968/ GER   666666',
    'nu.Dokument 011b, erstellt am 29.11.2026 20:14 | Seite 1 von 2',
    'Jugend 15 Muster, Max; [Kontakt]',
    '1.1   1100   Zeta, Zoe (2012/w)   GER   777777   NES',
    'SPV   ... Sperrvermerk/Rückstufung   2.1   -   Eta, Erik (2018/o)   GER   888888   ab 10.09.',
  ];
  const m = meldungAuswerten(zeilen);
  assert.equal(m.runde, 'vorrunde');
  assert.deepEqual(m.gruppen.map((g) => g.klasse), ['Erwachsene', 'Jugend 15']);
  const e = m.gruppen[0].mannschaften;
  assert.deepEqual(e.map((t) => t.name), ['Erwachsene', 'Erwachsene II']);
  assert.deepEqual(e[0].spieler.map((s) => s.name), ['Gamma, Gerd', 'Epsilon, Emil', 'Schwabedissen, Marcusxx']);
  assert.deepEqual(e[1].spieler.map((s) => s.name), ['Alpha, Anna', 'Beta, Bernd', 'Delta, Dora']);
  assert.equal(e[0].spieler[1].qttr, 1023);
  assert.equal(e[0].spieler[1].wenigEinsaetze, true);
  assert.deepEqual(e[0].spieler[1].vermerke, ['SPV', 'RES']);
  assert.equal(e[0].spieler[2].qttr, null);
  assert.equal(e[1].spieler[0].auslaender, 'eA');
  const j = m.gruppen[1].mannschaften;
  assert.deepEqual(j.map((t) => t.name), ['Jugend 15', 'Jugend 15 II']);
  assert.deepEqual(j[0].spieler[0].vermerke, ['NES']);
  assert.deepEqual(j[1].spieler[0].vermerke, ['ab 10.09.']);
});

test('Q-TTR-Liste: Stichtage aus dem Kopf, Werte mit * und -, Folgeseite', () => {
  const kopf = ['Badischer Tischtennis-Verband e.V.', 'Musterverein (999)', 'Q-TTR-Liste',
    'Q-TTR   Q-TTR   Q-TTR   Q-TTR', 'Name, Vorname   Spielberechtigung', '11.08.26   11.05.26   11.02.26   11.12.25'];
  const zeilen = [...kopf,
    '1601   Alpha, Anna (2012/m)   SBNM   1611   1439   1487',
    '1369*   Beta, Bernd (1995/m)   SBEM, SBSM   1369*   -   -',
    'nu.Dokument 003a, erstellt am 29.11.2026 20:14 | Seite 1 von 2',
    ...kopf,
    '1336   Gamma, Gerd (1968/m)   -   1336   1336   1336',
    '-   Delta, Dora (2012/w)   SBNM   -   -   -',
    'Legende', 'Q-TTR-Zusatz = *   ... aufgrund weniger als 10 Einsätze nicht vergleichbar'];
  const q = qttrListeAuswerten(zeilen);
  assert.deepEqual(q.stichtage, ['2026-08-11', '2026-05-11', '2026-02-11', '2025-12-11']);
  assert.equal(q.spieler.length, 4);
  assert.deepEqual(q.unerkannt, []);
  assert.deepEqual(q.spieler[0].werte['2026-05-11'], { qttr: 1611, wenigEinsaetze: false });
  assert.deepEqual(q.spieler[1].berechtigung, ['SBEM', 'SBSM']);
  assert.equal(q.spieler[1].werte['2026-08-11'].wenigEinsaetze, true);
  assert.equal(q.spieler[1].werte['2026-02-11'], null);
  assert.deepEqual(q.spieler[2].berechtigung, []);
  assert.equal(q.spieler[3].werte['2026-08-11'], null);
});
