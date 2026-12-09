// Liest die click-TT „Q-TTR-Liste“ (nu.Dokument 003a).
// Zeilenaufbau: <Q-TTR Stichtag 1>   Name, Vorname (Jahrgang/m|w)   <Spielberechtigung|->   <Stichtag 2>   <Stichtag 3>   <Stichtag 4>
// Die Stichtage stehen in der Kopfzeile (z. B. „11.08.26   11.05.26   11.02.26   11.12.25“) und verschieben sich.
const STICHTAGE = /^(\d{2}\.\d{2}\.\d{2})(?:\s+(\d{2}\.\d{2}\.\d{2}))+$/;
const WERT = '(\\d+\\*?|-)';
const ZEILE = new RegExp(`^${WERT}\\s+(.+?)\\s+\\((\\d{4})\\/([mwod])\\)\\s+(-|[A-Za-z]+(?:,\\s*[A-Za-z]+)*)\\s+${WERT}\\s+${WERT}\\s+${WERT}$`);

export function wert(text) {
  if (text === '-' || text == null) return null;
  return { qttr: Number(text.replace('*', '')), wenigEinsaetze: text.endsWith('*') };
}

const datumVoll = (d) => { const [t, m, j] = d.split('.'); return `20${j}-${m}-${t}`; };

export function qttrListeAuswerten(zeilen) {
  if (!zeilen.some((z) => /^Q-TTR-Liste$/.test(z))) throw new Error('Unbekanntes PDF: keine Q-TTR-Liste');
  const kopf = zeilen.find((z) => STICHTAGE.test(z));
  if (!kopf) throw new Error('Stichtage in der Q-TTR-Liste nicht gefunden');
  const stichtage = kopf.split(/\s+/).map(datumVoll);
  if (stichtage.length !== 4) throw new Error(`Erwartet 4 Stichtage, gefunden ${stichtage.length}`);
  const spieler = [];
  const unerkannt = [];
  let imKoerper = false;
  for (const z of zeilen) {
    if (z === kopf) { imKoerper = true; continue; }
    if (/^Legende$/.test(z)) imKoerper = false;
    if (!imKoerper || /^nu\.Dokument/.test(z)) continue;
    const m = ZEILE.exec(z);
    if (!m) { if (/\(\d{4}\//.test(z)) unerkannt.push(z); continue; }
    const [, w1, name, jahrgang, geschlecht, berechtigung, w2, w3, w4] = m;
    const werte = {};
    [w1, w2, w3, w4].forEach((w, i) => { werte[stichtage[i]] = wert(w); });
    spieler.push({
      name, jahrgang: Number(jahrgang), geschlecht,
      berechtigung: berechtigung === '-' ? [] : berechtigung.split(/,\s*/),
      werte,
    });
  }
  return { stichtage, spieler, unerkannt };
}

// Q-TTR zum Stichtag der Runde: Vorrunde 11.05., Rückrunde 11.12. (Hinweis im PDF).
// Liefert den Wert des passenden Stichtags oder, falls noch nicht vorhanden, den neuesten mit Kennzeichnung.
export function stichtagFuer(runde, saison) {
  const [start] = saison.split('/').map(Number); // „2026/27“ -> 2026
  return runde === 'rueckrunde' ? `${start}-12-11` : `${start}-05-11`;
}
