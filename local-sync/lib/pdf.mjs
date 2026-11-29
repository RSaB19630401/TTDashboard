// Liest die nuLiga-PDFs "Spiel-Erfassungs-Codes" und "Spiel-PINs" (nu.Dokument 018 / 032).
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

// PDF -> Textzeilen; Spalten werden durch mindestens zwei Leerzeichen getrennt.
export async function pdfZuZeilen(daten) {
  const doc = await getDocument({ data: new Uint8Array(daten), useSystemFonts: true }).promise;
  const zeilen = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    const nachY = new Map();
    for (const it of items) {
      if (!it.str.trim()) continue;
      const y = Math.round(it.transform[5]);
      if (!nachY.has(y)) nachY.set(y, []);
      nachY.get(y).push({ x: it.transform[4], w: it.width, s: it.str });
    }
    for (const y of [...nachY.keys()].sort((a, b) => b - a)) {
      const teile = nachY.get(y).sort((a, b) => a.x - b.x);
      let zeile = '';
      let ende = null;
      for (const t of teile) {
        if (ende !== null) zeile += t.x - ende > 8 ? '   ' : (t.x - ende > 1 ? ' ' : '');
        zeile += t.s;
        ende = t.x + t.w;
      }
      zeilen.push(zeile.trim());
    }
  }
  return zeilen;
}

// Für Diagnose: Codes und PINs am Zeilenende unkenntlich machen.
export const maskiere = (z) => z.replace(/\b[A-Z0-9]{8,16}\s*$/, '[CODE]').replace(/\b\d{4,6}\s*$/, '[PIN]');

const DATUM = /^(Mo|Di|Mi|Do|Fr|Sa|So)\.\s*(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2})\s*(.*)$/;

export function zeilenAuswerten(zeilen) {
  const titel = zeilen.findIndex((z) => /^Spiel-(Erfassungs-Codes|PINs)$/.test(z));
  if (titel < 1) throw new Error('Unbekanntes PDF: weder Spielcodes noch PINs');
  const art = zeilen[titel] === 'Spiel-PINs' ? 'pin' : 'code';
  const mannschaft = zeilen[titel - 1];
  const spiele = [];
  const unerkannt = [];
  for (const z of zeilen) {
    const spalten = z.split(/\s{2,}/);
    const sieht_aus_wie_spiel = /^(Mo|Di|Mi|Do|Fr|Sa|So)\.\s*\d{2}\.\d{2}\.\d{4}/.test(z);
    if (spalten.length < 4) { if (sieht_aus_wie_spiel) unerkannt.push(maskiere(z)); continue; }
    const wert = spalten.at(-1);
    const m = DATUM.exec(spalten[0]);
    if (!m) { if (sieht_aus_wie_spiel) unerkannt.push(maskiere(z)); continue; }
    if (art === 'pin' ? !/^\d{4,6}$/.test(wert) : !/^[A-Z0-9]{8,16}$/.test(wert)) { if (sieht_aus_wie_spiel) unerkannt.push(maskiere(z)); continue; }
    spiele.push({
      datum: m[2], zeit: m[3], halle: m[4].replace(/[()]/g, '').trim(),
      heim: spalten[1], gast: spalten[2], [art]: wert,
    });
  }
  if (!spiele.length) throw new Error(`Keine Spiele im PDF gefunden (${mannschaft})`);
  return { mannschaft, art, spiele, unerkannt };
}

// Führt Codes und PINs pro Spiel zusammen (Codes gibt es nur für Heimspiele).
export function zusammenfuehren(...dokumente) {
  const proMannschaft = {};
  for (const d of dokumente) {
    const spiele = (proMannschaft[d.mannschaft] ||= new Map());
    for (const s of d.spiele) {
      const key = `${s.datum}|${s.heim}|${s.gast}`;
      spiele.set(key, { ...(spiele.get(key) || {}), ...s });
    }
  }
  return Object.fromEntries(Object.entries(proMannschaft).map(([m, map]) => [m, [...map.values()]]));
}
