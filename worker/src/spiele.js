// Auswertungen aus den click-TT-Daten: Spielberichte, Spielerbilanzen, Kalender (ICS).
import { VEREIN } from './clicktt.js';

const istUnser = (team) => /^TV Brühl\b/.test(team || '');
export const unsereSeite = (s) => (istUnser(s.heim) ? 'heim' : istUnser(s.gast) ? 'gast' : null);
const nameKurz = (n) => { const [nach, vor] = String(n).split(',').map((x) => x.trim()); return vor ? `${vor} ${nach}` : nach; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const datumLang = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };

// Anzeigename unserer Mannschaft wie bei den Spielcodes: Altersklasse aus dem Liganamen + Nummer.
// "Erwachsene Kreisliga" + "TV Brühl II" -> "Erwachsene II"; "Jungen 15 Verbandsliga" + "TV Brühl" -> "Jugend 15"
export function mannschaftsName(liga, team) {
  const l = String(liga || '');
  const m = l.match(/(?:Jugend|Jungen|Mädchen|Schüler)\D*(\d{2})/i);
  const klasse = m ? 'Jugend ' + m[1] : 'Erwachsene';
  const nr = (String(team || '').match(/\s([IVX]+)$/) || [])[1];
  return nr && nr !== 'I' ? klasse + ' ' + nr : klasse;
}
// Feste Reihenfolge: Erwachsene I–IV, Jugend 19, Jugend 15, Jugend 15 II … (Ralf 2026-12-06)
export function mannschaftsRang(name) {
  const r = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
  const m = String(name).match(/^(\D+?)(?: (\d{2}))?(?: ([IVX]+))?$/) || [];
  const klasse = m[1] === 'Erwachsene' ? 0 : 100 - Number(m[2] || 0);
  return klasse * 100 + (r[m[3]] || 1);
}

// Spielerbilanzen der eigenen Spieler aus allen Spielberichten (nur eigene Begegnungen).
export function bilanzen(berichte) {
  const sp = new Map();
  const eintrag = (p, team) => {
    const k = p.person || p.name;
    if (!sp.has(k)) sp.set(k, { name: p.name, person: p.person, mannschaften: new Set(), einzel: { s: 0, n: 0 }, doppel: { s: 0, n: 0 }, saetze: { s: 0, n: 0 }, positionen: new Set() });
    const e = sp.get(k); e.mannschaften.add(team); return e;
  };
  for (const { spiel, bericht } of berichte) {
    const seite = unsereSeite(spiel); if (!seite || !bericht || spiel.nichtAngetreten) continue;
    const team = spiel.team || mannschaftsName(spiel.liga, seite === 'heim' ? spiel.heim : spiel.gast);
    for (const s of bericht.spiele) {
      if (!s.sieger) continue;
      const gewonnen = s.sieger === seite;
      const [a, b] = (s.saetzeStand || '0:0').split(':').map(Number);
      for (const p of s[seite]) {
        if (p.club && p.club !== VEREIN.club) continue;
        const e = eintrag(p, team);
        const art = s.doppel ? e.doppel : e.einzel;
        art[gewonnen ? 's' : 'n']++;
        e.saetze.s += seite === 'heim' ? a : b; e.saetze.n += seite === 'heim' ? b : a;
        if (!s.doppel) { const pos = s.paarung.split('-')[seite === 'heim' ? 0 : 1]; if (pos) e.positionen.add(pos); }
      }
    }
  }
  return [...sp.values()].map((e) => ({ ...e, mannschaften: [...e.mannschaften].sort(), positionen: [...e.positionen].sort() }))
    .sort((x, y) => (y.einzel.s - y.einzel.n) - (x.einzel.s - x.einzel.n) || x.name.localeCompare(y.name));
}

// Automatischer Spielbericht als Text und als HTML zum Einbetten in die Vereinsseite.
export function spielbericht(spiel, bericht) {
  const seite = unsereSeite(spiel);
  const wir = seite === 'gast' ? spiel.gast : spiel.heim;
  const die = seite === 'gast' ? spiel.heim : spiel.gast;
  const [h, g] = (spiel.ergebnis || '0:0').split(':').map(Number);
  const [unsere, deren] = seite === 'gast' ? [g, h] : [h, g];
  const ausgang = unsere > deren ? (unsere - deren >= 6 ? 'gewinnt deutlich' : 'gewinnt') : unsere < deren ? 'verliert' : 'spielt unentschieden';
  const ort = seite === 'heim' ? 'zu Hause' : 'auswärts';
  const satz = spiel.nichtAngetreten
    ? `${wir} ${unsere > deren ? 'gewinnt' : 'verliert'} ${ort} kampflos ${unsere}:${deren} gegen ${die}, weil eine Mannschaft nicht angetreten ist.`
    : `${wir} ${ausgang} ${ort} ${unsere}:${deren} gegen ${die}.`;
  const sp = spiel.nichtAngetreten ? [] : bericht?.spiele || [];
  const unsereSpieler = (s) => s[seite || 'heim'].map((p) => nameKurz(p.name)).join('/');
  const andere = (s) => s[seite === 'gast' ? 'heim' : 'gast'].map((p) => nameKurz(p.name)).join('/');
  const d = sp.filter((s) => s.doppel);
  const dSieg = d.filter((s) => s.sieger === seite).length;
  const absaetze = [satz];
  if (d.length) absaetze.push(`Aus den Doppeln ging es mit ${dSieg}:${d.length - dSieg} in die Einzel.`);
  // Punktesammler: wer hat seine Einzel alle gewonnen?
  const einzel = sp.filter((s) => !s.doppel && s.sieger);
  const proSpieler = new Map();
  for (const s of einzel) for (const p of s[seite || 'heim']) {
    const k = nameKurz(p.name); const e = proSpieler.get(k) || { s: 0, n: 0 };
    e[s.sieger === seite ? 's' : 'n']++; proSpieler.set(k, e);
  }
  const ungeschlagen = [...proSpieler].filter(([, e]) => e.s >= 2 && !e.n).map(([n, e]) => `${n} (${e.s}:0)`);
  if (ungeschlagen.length) absaetze.push(`Ungeschlagen blieb${ungeschlagen.length > 1 ? 'en' : ''} ${ungeschlagen.join(', ')}.`);
  const knapp = einzel.filter((s) => s.saetzeStand === '3:2' || s.saetzeStand === '2:3').filter((s) => s.sieger === seite);
  if (knapp.length) absaetze.push(`Knapp im fünften Satz gewann${knapp.length > 1 ? 'en' : ''} ${knapp.map((s) => `${unsereSpieler(s)} gegen ${andere(s)}`).join(' und ')}.`);
  const punkte = [...proSpieler].filter(([, e]) => e.s).map(([n, e]) => `${n} ${e.s}`);
  if (punkte.length) absaetze.push(`Punkte im Einzel: ${punkte.join(', ')}.`);
  const titel = `${spiel.heim} – ${spiel.gast} ${spiel.ergebnis || ''}`.trim();
  const tabelleHtml = sp.length ? `<table class="ttb-bericht"><thead><tr><th></th><th>${esc(spiel.heim)}</th><th>${esc(spiel.gast)}</th><th>Sätze</th></tr></thead><tbody>${sp.map((s) => `<tr><td>${esc(s.paarung)}</td><td>${esc(s.heim.map((p) => nameKurz(p.name)).join(' / '))}</td><td>${esc(s.gast.map((p) => nameKurz(p.name)).join(' / '))}</td><td>${esc(s.saetzeStand || '')} <small>(${esc(s.saetze.join(', '))})</small></td></tr>`).join('')}</tbody></table>` : '';
  const html = `<article class="ttb-spielbericht"><h3>${esc(titel)}</h3><p><small>${esc(spiel.liga || '')} · ${esc(datumLang(spiel.datum))}</small></p>${absaetze.map((a) => `<p>${esc(a)}</p>`).join('')}${tabelleHtml}</article>`;
  return { titel, text: absaetze.join(' '), html };
}

// Kalender im iCalendar-Format (RFC 5545), Zeiten in Europe/Berlin.
export function ics(spiele, lokale = {}, jetzt = new Date()) {
  const fold = (z) => { const out = []; let s = z; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
  const icsText = (s) => String(s ?? '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const stempel = jetzt.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const z = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TV Bruehl Tischtennis//Dashboard//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:TV Brühl Tischtennis', 'X-WR-TIMEZONE:Europe/Berlin',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'];
  for (const s of spiele) {
    if (!s.datum || !s.zeit) continue;
    const [hh, mm] = s.zeit.split(':').map(Number);
    const start = `${s.datum.replace(/-/g, '')}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const endeH = hh + 3; // Begegnungen dauern meist 2,5 bis 3,5 Stunden
    const ende = endeH < 24 ? `${s.datum.replace(/-/g, '')}T${String(endeH).padStart(2, '0')}${String(mm).padStart(2, '0')}00` : `${s.datum.replace(/-/g, '')}T235900`;
    const lokal = lokale[`${s.ortClub}:${s.ortNr || '1'}`];
    z.push('BEGIN:VEVENT',
      `UID:${s.meeting || `${s.datum}-${s.heim}-${s.gast}`.replace(/[^\w-]/g, '')}@ttdashboard`,
      `DTSTAMP:${stempel}`, `DTSTART;TZID=Europe/Berlin:${start}`, `DTEND;TZID=Europe/Berlin:${ende}`,
      fold(`SUMMARY:${icsText(`${s.heim} – ${s.gast}${s.ergebnis ? ' ' + s.ergebnis : ''}`)}`),
      fold(`DESCRIPTION:${icsText([s.liga, s.verlegt ? 'verlegt' + (s.ursprung ? ', ursprünglich ' + s.ursprung : '') : ''].filter(Boolean).join('\n'))}`));
    if (lokal) z.push(fold(`LOCATION:${icsText([lokal.name, lokal.adresse].filter(Boolean).join(', '))}`));
    z.push('END:VEVENT');
  }
  z.push('END:VCALENDAR');
  return z.join('\r\n') + '\r\n';
}

// Link "In Google Kalender eintragen" und Maps-Link
export function googleKalenderLink(s, lokal) {
  const [hh, mm] = s.zeit.split(':').map(Number);
  const d = s.datum.replace(/-/g, '');
  const p = (n) => String(n).padStart(2, '0');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${s.heim} – ${s.gast}`, dates: `${d}T${p(hh)}${p(mm)}00/${d}T${p(Math.min(hh + 3, 23))}${p(mm)}00`, ctz: 'Europe/Berlin', details: s.liga || '' });
  if (lokal) q.set('location', [lokal.name, lokal.adresse].filter(Boolean).join(', '));
  return 'https://calendar.google.com/calendar/render?' + q;
}
export const mapsLink = (lokal) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([lokal.name, lokal.adresse].filter(Boolean).join(', '));
