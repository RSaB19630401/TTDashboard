// Erfolge (Reiter „Erfolge“): besondere Saisonergebnisse zum Nachschlagen und für den Pressewart.
// Entschieden von Ralf 2026-12-22: sichtbar für alle Angemeldeten, Pflege nur durch Admins.
// Turnierplatzierungen tragen Mitglieder weiter unter „Turniere“ ein; Admins übernehmen Wichtiges von dort (turnierId).
// Das Datum ist freiwillig, damit auch ältere Erfolge ohne genauen Tag erfasst werden können; die Saison ist Pflicht.

import { mannschaftsName } from './spiele.js';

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

// Meisterschaften aus den click-TT-Tabellen (Ralf 2026-12-22: App schlägt vor, ein Admin bestätigt).
// Eine Runde gilt erst als beendet, wenn alle Mannschaften der Gruppe gleich viele Begegnungen haben: n-1 nach der
// Vorrunde, 2(n-1) am Saisonende. Vorher (z. B. offene Nachholspiele) gibt es keinen Vorschlag.
// Rückgabe: { id, treffer } – treffer ist der Vorschlag oder null, wenn ein anderer Verein vorn liegt. null = Runde läuft noch.
export function meisterAusTabelle(group, gruppe, spiele, saison) {
  const tabelle = gruppe?.tabelle || [];
  const runde = tabelle.length - 1;
  if (runde < 1) return null;
  const gespielt = tabelle[0].begegnungen;
  if (tabelle.some((z) => z.begegnungen !== gespielt) || (gespielt !== runde && gespielt !== 2 * runde)) return null;
  const teams = gruppe.teams || [];
  // Gruppen ohne Rückrunde: nach n-1 Begegnungen ist schon die Meisterschaft entschieden.
  const geplant = Math.max(0, ...teams.map((t) => spiele.filter((s) => s.group === group && (s.heim === t || s.gast === t)).length));
  const art = gespielt === 2 * runde || geplant <= runde ? 'Meisterschaft' : 'Herbstmeisterschaft';
  const id = saison.replace('/', '-') + '_' + group + '_' + (art === 'Meisterschaft' ? 'm' : 'h');
  const erster = tabelle.find((z) => z.rang === 1);
  if (!erster || !teams.includes(erster.mannschaft)) return { id, treffer: null };
  const name = mannschaftsName(gruppe.liga, erster.mannschaft);
  // Tag unseres letzten Spiels der Runde; der genaue Tag der Entscheidung steht nicht in der Tabelle.
  const datum = spiele.filter((s) => s.group === group && s.ergebnis && (s.heim === erster.mannschaft || s.gast === erster.mannschaft)).map((s) => s.datum).sort().at(-1) || '';
  return { id, treffer: {
    id, saison, datum, art, wer: name === 'Erwachsene' ? 'Erwachsene I' : name, wettbewerb: gruppe.liga || '',
    ergebnis: (erster.n === 0 ? 'ungeschlagen, ' : '') + erster.punkte + ' Punkte, ' + erster.spiele + ' Spiele', notiz: '',
  } };
}

// Führt die gespeicherten Vorschläge fort (KV vorschlaege). Der Herbstmeister bleibt erhalten, wenn die Rückrunde läuft;
// korrigiert click-TT eine beendete Runde, ändert oder entfällt der Vorschlag. Verworfene bleiben verworfen.
export function vorschlaegeFortschreiben(bisher, gruppen, spiele, saison) {
  const neu = { ...bisher };
  for (const [group, g] of Object.entries(gruppen)) {
    const m = meisterAusTabelle(group, g, spiele, saison);
    if (!m || neu[m.id]?.verworfen) continue;
    if (m.treffer) neu[m.id] = m.treffer; else delete neu[m.id];
  }
  return neu;
}

// Vorschläge, über die noch niemand entschieden hat (auch nicht durch einen gleichen Eintrag von Hand).
export function offeneVorschlaege(vorschlaege, erfolge) {
  return Object.values(vorschlaege || {}).filter((v) => !v.verworfen
    && !erfolge.some((e) => e.vorschlagId === v.id || (e.saison === v.saison && e.art === v.art && e.wer.toLowerCase() === v.wer.toLowerCase())));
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
