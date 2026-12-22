// Erfolge (Reiter „Erfolge“): besondere Saisonergebnisse zum Nachschlagen und für den Pressewart.
// Entschieden von Ralf 2026-12-22: sichtbar für alle Angemeldeten, Pflege nur durch Admins.
// Turnierplatzierungen tragen Mitglieder weiter unter „Turniere“ ein; Admins übernehmen Wichtiges von dort (turnierId).
// Das Datum ist freiwillig, damit auch ältere Erfolge ohne genauen Tag erfasst werden können; die Saison ist Pflicht.

export const ERFOLG_ARTEN = ['Meisterschaft', 'Herbstmeisterschaft', 'Aufstieg', 'Relegation', 'Pokal', 'Vereinsmeisterschaft', 'Rangliste', 'Turnier', 'Sonstiges'];
// Bei diesen Arten sagt die Art allein nicht, wie es ausgegangen ist.
export const ERGEBNIS_PFLICHT = ['Relegation', 'Pokal', 'Rangliste', 'Turnier', 'Sonstiges'];
export const MAX_ERFOLGE = 2000;

const txt = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Saison zu einem Datum (Juli bis Juni), z. B. 2026-12-12 -> 2026/27.
export function saisonVon(iso) {
  const jahr = Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) < 7 ? 1 : 0);
  return jahr + '/' + String((jahr + 1) % 100).padStart(2, '0');
}

// Nimmt 2018/19, 2018/2019 und 2018-19 an und liefert 2018/19; sonst null.
export function pruefeSaison(wert) {
  const m = String(wert ?? '').trim().match(/^((?:19|20)\d{2})\s*[/-]\s*(\d{2}|\d{4})$/);
  if (!m) return null;
  const folge = String(Number(m[1]) + 1);
  return m[2] === folge || m[2] === folge.slice(2) ? m[1] + '/' + folge.slice(2) : null;
}

// Prüft und normalisiert einen Eintrag. Wirft bei ungültigen Eingaben einen lesbaren Fehler.
export function pruefeErfolg(e) {
  const saison = pruefeSaison(e?.saison);
  const datum = String(e?.datum ?? '').trim();
  const art = String(e?.art ?? '');
  const wer = txt(e?.wer, 170);
  const wettbewerb = txt(e?.wettbewerb, 200);
  const ergebnis = txt(e?.ergebnis, 80);
  const notiz = txt(e?.notiz, 500);
  if (!saison) throw new Error('Bitte die Saison im Format 2026/27 angeben');
  if (datum) {
    const tag = new Date(datum + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || Number.isNaN(tag.getTime()) || tag.toISOString().slice(0, 10) !== datum) throw new Error('Bitte ein gültiges Datum angeben oder das Feld leer lassen');
    if (saisonVon(datum) !== saison) throw new Error('Das Datum liegt in der Saison ' + saisonVon(datum) + ', eingetragen ist ' + saison);
  }
  if (!ERFOLG_ARTEN.includes(art)) throw new Error('Bitte die Art des Erfolgs wählen');
  if (!wer) throw new Error('Bitte Mannschaft oder Spieler angeben');
  if (!ergebnis && ERGEBNIS_PFLICHT.includes(art)) throw new Error('Bitte das Ergebnis angeben, z. B. Platz 2, Sieger oder Teilnahme');
  return { saison, datum, art, wer, wettbewerb, ergebnis, notiz };
}

// Gruppiert nach Saison, neueste zuerst; innerhalb nach Datum (neueste zuerst, ohne Datum am Ende), dann Art und Name.
export function erfolgeGruppieren(eintraege, arten) {
  const gruppen = new Map();
  for (const e of eintraege) {
    if (!gruppen.has(e.saison)) gruppen.set(e.saison, []);
    gruppen.get(e.saison).push(e);
  }
  return [...gruppen].sort((a, b) => b[0].localeCompare(a[0])).map(([saison, liste]) => ({
    saison,
    eintraege: liste.sort((a, b) => b.datum.localeCompare(a.datum) || arten.indexOf(a.art) - arten.indexOf(b.art) || a.wer.localeCompare(b.wer, 'de')),
  }));
}

// Fertiger Text für den Pressewart.
export function erfolgeText(gruppen) {
  const datumLang = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
  return gruppen.map((g) => ['Erfolge Saison ' + g.saison, ...g.eintraege.map((e) =>
    '- ' + e.art + ': ' + e.wer + [e.wettbewerb, e.ergebnis].filter(Boolean).map((t) => ', ' + t).join('')
    + (e.datum ? ' (' + datumLang(e.datum) + ')' : '') + (e.notiz ? '\n  ' + e.notiz : ''))].join('\n')).join('\n\n');
}

// Vorbelegung des Formulars aus einem Eintrag unter „Turniere“.
export function erfolgAusTurnier(t) {
  const name = t.turnier.toLowerCase();
  const art = name.includes('rangliste') ? 'Rangliste' : name.includes('vereinsmeister') ? 'Vereinsmeisterschaft' : name.includes('pokal') ? 'Pokal' : 'Turnier';
  return {
    turnierId: t.id, saison: saisonVon(t.datum), datum: t.datum, art,
    wer: t.wettbewerb === 'doppel' ? t.spieler + ' / ' + t.partner : t.spieler,
    wettbewerb: t.turnier + ', ' + t.klasse + ' ' + (t.wettbewerb === 'doppel' ? 'Doppel' : 'Einzel'),
    ergebnis: /^\d+\.$/.test(t.platz) ? 'Platz ' + t.platz.slice(0, -1) : /^\d/.test(t.platz) ? 'Platz ' + t.platz : t.platz,
    notiz: '',
  };
}
