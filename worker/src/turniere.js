// Turnierergebnisse (manuell erfasst, für den Pressewart). Entschieden von Ralf 2026-12-09:
// alle Freigeschalteten tragen ein und ändern ihre eigenen Einträge, Admins ändern und löschen alles.
// Nur Platzierungen, keine Einzelergebnisse. Mixed wird als Doppel mit Klasse „Mixed“ geführt.

export const PLAETZE = ['1.', '2.', '3.', '5.–8.', '9.–16.', 'Gruppenphase'];
const ARTEN = ['intern', 'extern'];
const WETTBEWERBE = ['einzel', 'doppel'];
export const MAX_EINTRAEGE = 2000;

const txt = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Prüft und normalisiert einen Eintrag. Wirft bei ungültigen Eingaben einen lesbaren Fehler.
export function pruefeTurnierEintrag(e) {
  const turnier = txt(e?.turnier, 120);
  const datum = String(e?.datum ?? '');
  const ort = txt(e?.ort, 80);
  const art = String(e?.art ?? '');
  const wettbewerb = String(e?.wettbewerb ?? '');
  const klasse = txt(e?.klasse, 60);
  const spieler = txt(e?.spieler, 80);
  const partner = txt(e?.partner, 80);
  const platz = txt(e?.platz, 30);
  if (!turnier) throw new Error('Bitte den Turniernamen angeben');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || Number.isNaN(Date.parse(datum + 'T12:00:00Z'))) throw new Error('Bitte ein gültiges Datum angeben');
  if (!ARTEN.includes(art)) throw new Error('Bitte intern oder extern wählen');
  if (!WETTBEWERBE.includes(wettbewerb)) throw new Error('Bitte Einzel oder Doppel wählen');
  if (!klasse) throw new Error('Bitte die Klasse angeben');
  if (!spieler) throw new Error('Bitte den Spieler angeben');
  if (wettbewerb === 'doppel' && !partner) throw new Error('Bitte beim Doppel den Partner angeben');
  if (!platz) throw new Error('Bitte die Platzierung angeben');
  return { turnier, datum, ort, art, wettbewerb, klasse, spieler, partner: wettbewerb === 'doppel' ? partner : '', platz };
}

// Gruppiert nach Turnier (Name + Datum), neueste zuerst; innerhalb nach Klasse, Einzel vor Doppel, Platz.
export function turniereGruppieren(eintraege) {
  const platzRang = (p) => { const i = ['1.', '2.', '3.', '5.–8.', '9.–16.', 'Gruppenphase'].indexOf(p); const z = parseInt(p, 10); return i >= 0 ? [1, 2, 3, 5, 9, 17][i] : Number.isFinite(z) ? z : 99; };
  const gruppen = new Map();
  for (const e of eintraege) {
    const k = e.datum + '|' + e.turnier.toLowerCase();
    if (!gruppen.has(k)) gruppen.set(k, { turnier: e.turnier, datum: e.datum, ort: e.ort, art: e.art, eintraege: [] });
    const g = gruppen.get(k); if (!g.ort && e.ort) g.ort = e.ort; g.eintraege.push(e);
  }
  const liste = [...gruppen.values()].sort((a, b) => b.datum.localeCompare(a.datum) || a.turnier.localeCompare(b.turnier));
  for (const g of liste) g.eintraege.sort((a, b) => a.klasse.localeCompare(b.klasse) || a.wettbewerb.localeCompare(b.wettbewerb) * -1 || platzRang(a.platz) - platzRang(b.platz) || a.spieler.localeCompare(b.spieler));
  return liste;
}

// Fertiger Text für den Pressebericht.
export function berichtText(gruppen) {
  const datumDE = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
  const platzWort = (p) => (/^\d+\.$/.test(p) ? 'Platz ' + p.slice(0, -1) : /^\d/.test(p) ? 'Platz ' + p : p);
  const teile = [];
  for (const g of gruppen) {
    const zeilen = [g.turnier + ' (' + datumDE(g.datum) + (g.ort ? ', ' + g.ort : '') + ')'];
    for (const e of g.eintraege) {
      const wer = e.wettbewerb === 'doppel' ? e.spieler + ' / ' + e.partner : e.spieler;
      zeilen.push('- ' + e.klasse + ' ' + (e.wettbewerb === 'doppel' ? 'Doppel' : 'Einzel') + ': ' + platzWort(e.platz) + ' ' + wer);
    }
    teile.push(zeilen.join('\n'));
  }
  return teile.join('\n\n');
}
