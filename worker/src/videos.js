// Lehrvideos (Reiter „Training“). Entschieden von Ralf 2026-12-09: einmalig aus der App TT-Training
// (tttraining.pages.dev, D1-Tabelle videos) kopiert und ab jetzt im Dashboard gepflegt.
// Alle Angemeldeten sehen die Videos, nur Admins legen an, ändern und löschen.
// Es sind fremde YouTube-Videos: nur verlinken bzw. eingebettet abspielen, nie herunterladen oder kopieren.

export const KATEGORIEN = ['Technik', 'Taktik', 'Athletik', 'Allgemein'];
export const FAEHIGKEITEN = [
  'Vorhand-Konter', 'Rückhand-Konter', 'Vorhand-Topspin', 'Rückhand-Topspin',
  'Vorhand-Unterschnitt', 'Rückhand-Unterschnitt', 'Vorhand-Block', 'Rückhand-Block',
  'Aufschlag', 'Rückschlag', 'Beinarbeit', 'Schnelligkeit', 'Koordination', 'Taktik',
];
export const MAX_VIDEOS = 500;

// Stand aus TT-Training vom 2026-12-09 (15 YouTube-Videos; zwei Bing-Suchlinks ohne echtes Video wurden weggelassen).
const yt = (id, t) => 'https://www.youtube.com/watch?v=' + id + (t ? '&t=' + t : '');
export const START_VIDEOS = [
  ['v01', 'Grundlagen', 'Allgemein', yt('zcAUackUYjQ', '249s'), []],
  ['v02', 'Laufen wie die Profis: Beinarbeit Vorhand', 'Athletik', yt('uJjCdeHHRZY'), []],
  ['v03', 'Durchziehen wie Fan Zhendong: Druckvoller Topspin', 'Technik', yt('RcbKWrqsXe4'), ['Vorhand-Topspin']],
  ['v04', 'Rückhand Block', 'Technik', yt('aNHDgQF69PA'), ['Rückhand-Block']],
  ['v05', 'Rückhand Eröffnung mit maximaler Rotation', 'Technik', yt('KymYo3Dfq1c', '263s'), ['Rückhand-Topspin']],
  ['v06', 'Rückhand Konter', 'Technik', yt('SSwBaxUwRy4'), ['Rückhand-Konter']],
  ['v07', 'Rückhand Schupf', 'Technik', yt('wNwCndkoHaQ'), ['Rückhand-Unterschnitt']],
  ['v08', 'Rückhand Topspin', 'Technik', yt('f3xhE7hxaQM'), []],
  ['v09', 'Vorhand Block', 'Technik', yt('XsrF3-dKD_A'), []],
  ['v10', 'Vorhand Eröffnung mit maximaler Rotation', 'Technik', yt('DHPqwCdE1ac'), ['Vorhand-Topspin']],
  ['v11', 'Vorhand Konter', 'Technik', yt('nDeNpl3-QEQ', '106s'), ['Vorhand-Konter']],
  ['v12', 'Vorhand Schupf', 'Technik', yt('W4aoJjmRX_A'), ['Vorhand-Unterschnitt']],
  ['v13', 'Vorhand Topspin', 'Technik', yt('9sUGV30oLlA'), ['Vorhand-Topspin']],
  ['v14', 'Vorhand Topspin von A-Z', 'Technik', yt('J2dSr7pooCU'), ['Vorhand-Topspin']],
  ['v15', 'Wechseln zwischen Vorhand und Rückhand', 'Technik', yt('7MCN5pWs1MY'), []],
].map(([id, titel, kategorie, url, faehigkeiten]) => ({ id, titel, beschreibung: '', kategorie, url, faehigkeiten, quelle: 'TT-Training' }));

const txt = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// YouTube-ID und Startsekunde aus den üblichen Adressformen (watch, youtu.be, shorts, embed). null = kein YouTube.
export function youtubeInfo(adresse) {
  let u;
  try { u = new URL(String(adresse)); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else { const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/); if (m) id = m[1]; }
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
  const m = String(t).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  const start = m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
  return { id, start };
}

// Prüft und normalisiert einen Eintrag. Wirft bei ungültigen Eingaben einen lesbaren Fehler.
export function pruefeVideo(e) {
  const titel = txt(e?.titel, 120);
  const beschreibung = txt(e?.beschreibung, 500);
  const kategorie = String(e?.kategorie ?? '');
  const url = String(e?.url ?? '').trim().slice(0, 500);
  if (!titel) throw new Error('Bitte einen Titel angeben');
  if (!KATEGORIEN.includes(kategorie)) throw new Error('Bitte eine Kategorie wählen');
  let u;
  try { u = new URL(url); } catch { throw new Error('Bitte eine gültige Video-Adresse angeben'); }
  if (u.protocol !== 'https:') throw new Error('Die Video-Adresse muss mit https:// beginnen');
  const faehigkeiten = [...new Set((Array.isArray(e?.faehigkeiten) ? e.faehigkeiten : []).map((f) => txt(f, 40)).filter(Boolean))].slice(0, 10);
  return { titel, beschreibung, kategorie, url: u.href, faehigkeiten };
}

// Sortierung für die Anzeige: Kategorie in fester Reihenfolge, dann Titel.
export function videosSortieren(liste) {
  const rang = (k) => { const i = ['Technik', 'Taktik', 'Athletik', 'Allgemein'].indexOf(k); return i < 0 ? 99 : i; };
  return [...liste].sort((a, b) => rang(a.kategorie) - rang(b.kategorie) || a.titel.localeCompare(b.titel, 'de'));
}
