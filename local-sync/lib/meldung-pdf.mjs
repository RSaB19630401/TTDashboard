// Liest die vereinsweite „Mannschaftsmeldung (Vorrunde|Rückrunde)“ (nu.Dokument 011b).
// Das zweispaltige Layout mischt Kontakt- und Legendentext mit Spielerzeilen, teils zwei Spieler pro
// Zeile. Deshalb werden alle Spieler-Treffer pro Zeile gesucht. Die Altersklasse (Erwachsene,
// Jugend 15, Jugend 19 …) ergibt sich aus der zuletzt gesehenen Mannschaftsüberschrift; die Ziffer
// vor dem Punkt ist die Mannschaft innerhalb der Altersklasse.
const VERMERK = '(?:NES|JES|RES|WES|SES|SPV|DE|SBEM|SBE|Antrag|ab \\d{2}\\.\\d{2}\\.)';
const SPIELER = new RegExp(
  `(\\d{1,2}\\.\\d{1,2})\\s+(\\d+\\*?|-)\\s+([^()]+?)\\s+\\((\\d{4})\\/?([ow])?\\)?\\s*([A-Z]{3})\\s*(gA|eA|A)?\\s+(\\d{3,})` +
  `((?:\\s*,?\\s*${VERMERK})*)`, 'g');
const KLASSE = /(?:^|\s)(Erwachsene|Senioren|Damen|Herren|Jugend \d{2}|Jungen \d{2}|Mädchen \d{2})(?:\s+(II|III|IV|V|VI|VII|VIII|IX|X))?(?=\s|$)/;

const ROEMISCH = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
export const mannschaftsName = (klasse, nr) => `${klasse}${ROEMISCH[nr] ?? ` ${nr}`}`;

export function meldungAuswerten(zeilen) {
  const titel = zeilen.find((z) => /^Mannschaftsmeldung \((Vorrunde|Rückrunde)\)$/.test(z));
  if (!titel) throw new Error('Unbekanntes PDF: keine Mannschaftsmeldung');
  const runde = titel.includes('Rück') ? 'rueckrunde' : 'vorrunde';
  const klassen = new Map(); // klasse -> Map(nr -> spieler[])
  let klasse = null;
  for (const z of zeilen) {
    const k = KLASSE.exec(z);
    if (k) klasse = k[1];
    for (const m of z.matchAll(SPIELER)) {
      if (!klasse) continue;
      const [, pos, q, name, jahrgang, geschlecht, nat, auslaender, lizenz, rest] = m;
      const [nr, platz] = pos.split('.').map(Number);
      const vermerke = (rest.match(new RegExp(VERMERK, 'g')) || []);
      if (!klassen.has(klasse)) klassen.set(klasse, new Map());
      const team = klassen.get(klasse);
      if (!team.has(nr)) team.set(nr, []);
      team.get(nr).push({
        platz, name: name.trim(), jahrgang: Number(jahrgang), geschlecht: geschlecht || null,
        qttr: q === '-' ? null : Number(q.replace('*', '')), wenigEinsaetze: q.endsWith('*'),
        nat, auslaender: auslaender || null, lizenz, vermerke,
      });
    }
  }
  const gruppen = [...klassen].map(([k, teams]) => ({
    klasse: k,
    mannschaften: [...teams].sort((a, b) => a[0] - b[0]).map(([nr, spieler]) => ({
      name: mannschaftsName(k, nr),
      spieler: spieler.sort((a, b) => a.platz - b.platz).map(({ platz, ...s }) => s),
    })),
  }));
  return { runde, gruppen };
}
