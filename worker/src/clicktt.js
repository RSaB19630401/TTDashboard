// Parser für öffentliche click-TT-Seiten (nuLiga). Nur Seiten, die robots.txt erlaubt:
// clubMeetings (Vereinsspielplan), groupPage (Tabelle), clubMeetingReport (Spielbericht), clubInfoDisplay (Spiellokale).
// Bewusst ohne DOM-Bibliothek, damit dieselben Funktionen im Worker und in Node laufen.

export const BASIS = 'https://battv.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/';
export const VEREIN = { club: '6817', name: 'TV Brühl' };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', middot: '·', ndash: '–' };
export function text(html) {
  return String(html ?? '').replace(/\s+/g, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|h\d|tr|li)>/gi, '\n').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m)
    .replace(/[ \t\r\f\v ]+/g, ' ').replace(/ *\n */g, '\n').trim();
}
const attr = (s) => text(s);
// Zeilen der Seitenüberschrift (durch <br/> getrennt): Spielklasse/Saison, Liga, Zusatz.
const h1Zeilen = (html) => ((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '').split(/<br\s*\/?>/i)
  .map((z) => text(z).replace(/\s+/g, ' ').replace(/ ,/g, ',').trim()).filter(Boolean);

// Alle <table class="result-set"> einer Seite als Liste von Zeilen (je Zeile: Zellen-HTML).
export function tabellen(html) {
  const out = [];
  const re = /<table[^>]*class="[^"]*result-set[^"]*"[^>]*>([\s\S]*?)<\/table>/gi;
  for (const m of html.matchAll(re)) {
    const zeilen = [];
    for (const z of m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const zellen = [...z[1].matchAll(/<t([dh])([^>]*)>([\s\S]*?)<\/t\1>/gi)].map((c) => ({ th: c[1].toLowerCase() === 'h', attrs: c[2], html: c[3] }));
      if (zellen.length) zeilen.push(zellen);
    }
    out.push(zeilen);
  }
  return out;
}

function link(html, aktion) {
  const m = html.match(new RegExp(`href="([^"]*\\b${aktion}\\?[^"]*)"`, 'i'));
  if (!m) return null;
  const href = attr(m[1]);
  const q = new URLSearchParams(href.split('?')[1] || '');
  return { href, q };
}

// "18.09.2026" -> "2026-09-18"
export const isoDatum = (d) => { const m = /(\d{2})\.(\d{2})\.(\d{4})/.exec(d || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };

// Spielzeile (Vereinsspielplan oder Gruppen-Spielplan). mitLiga: Vereinsspielplan hat Spalten Nr. und Liga.
function spielZeile(z, mitLiga, letztesDatum) {
  const t = (i) => text(z[i]?.html);
  const zeitHtml = z[2].html + z[2].attrs;
  const verlegt = /verlegt/i.test(zeitHtml) || /\bv\b/.test(t(2).replace(/\d{1,2}:\d{2}/, ''));
  const ursprung = (zeitHtml.match(/urspr\S*\s+Termin:\s*([^"<]*)/i) || [])[1]?.trim() || null;
  const ort = link(z[3].html, 'clubInfoDisplay');
  const o = mitLiga ? 2 : 0; // Versatz durch Spalten Nr. + Liga
  const ergZelle = z[6 + o]?.html || '';
  const ergAttrs = z[6 + o]?.attrs || '';
  const bericht = link(ergZelle, 'clubMeetingReport') || link(ergZelle, 'groupMeetingReport');
  const ergebnis = (text(ergZelle).match(/\d+:\d+/) || [null])[0];
  const datum = isoDatum(t(1)) || letztesDatum;
  return {
    datum,
    zeit: (t(2).match(/\d{1,2}:\d{2}/) || [''])[0],
    verlegt, ursprung,
    ortClub: ort ? ort.q.get('club') : null,
    ortNr: (t(3).match(/\((\d+)\)/) || [])[1] || null,
    nr: mitLiga ? t(4) || null : null,
    liga: mitLiga ? t(5) : null,
    heim: t(4 + o), gast: t(5 + o),
    ergebnis,
    // Ohne Ergebnis, aber mit Text (z. B. "kampflos", "nicht angetreten"): roh übernehmen.
    hinweis: !ergebnis && text(ergZelle) ? text(ergZelle) : null,
    meeting: bericht ? bericht.q.get('meeting') : null,
    championship: bericht ? bericht.q.get('championship') : null,
    group: bericht ? bericht.q.get('group') : null,
    nichtAngetreten: /nicht angetreten/i.test(ergAttrs),
    genehmigt: z.some((c) => /check\.gif/i.test(c.html)),
  };
}

function spielTabelle(zeilen, mitLiga) {
  const spiele = [];
  let letztes = null;
  for (const z of zeilen) {
    if (z.some((c) => c.th) || z.length < (mitLiga ? 9 : 7)) continue;
    const s = spielZeile(z, mitLiga, letztes);
    if (!s.datum || !s.heim) continue;
    letztes = s.datum;
    spiele.push(s);
  }
  return spiele;
}

// wa/clubMeetings: ganze Saison des Vereins.
export function parseVereinsspielplan(html) {
  const t = tabellen(html).find((tab) => tab.some((z) => z.some((c) => c.th && /Liga/i.test(text(c.html)))));
  return t ? spielTabelle(t, true) : [];
}

// wa/groupPage: Liganame, Tabelle und Spielplan der Gruppe.
export function parseGruppe(html) {
  const kopf = h1Zeilen(html);
  const ueberschrift = kopf.join(' · ');
  const liga = kopf[1] || '';
  const tabs = tabellen(html);
  const tabelle = [];
  const tab = tabs.find((t) => t.some((z) => z.some((c) => c.th && /Rang/i.test(text(c.html)))));
  for (const z of tab || []) {
    if (z.some((c) => c.th) || z.length < 10) continue;
    const t = (i) => text(z[i].html);
    const icon = (z[0].html.match(/icons\/([a-z_]+?)(?:_?\d+x\d+)?\.gif/i) || [])[1] || '';
    tabelle.push({
      rang: +t(1) || null,
      mannschaft: t(2),
      begegnungen: +t(3), s: +t(4), u: +t(5), n: +t(6),
      spiele: t(7), diff: t(8), punkte: t(9),
      tendenz: /^up_grey/.test(icon) ? 'relegation-auf' : /^up/.test(icon) ? 'aufstieg' : /^down_grey/.test(icon) ? 'relegation-ab' : /^down/.test(icon) ? 'abstieg' : null,
    });
  }
  const plan = tabs.find((t) => t !== tab && t.some((z) => z.some((c) => c.th && /Heimmannschaft/i.test(text(c.html)))));
  return { ueberschrift, liga, tabelle, spielplan: plan ? spielTabelle(plan, false) : [] };
}

function spielerListe(html) {
  const out = [];
  for (const m of html.matchAll(/<a[^>]*href="([^"]*playerPortrait[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const q = new URLSearchParams(attr(m[1]).split('?')[1] || '');
    out.push({ name: text(m[2]), person: q.get('person'), club: q.get('club') });
  }
  if (!out.length) {
    // Ohne Link (z. B. Name nicht veröffentlicht): Zeilen als Text übernehmen.
    for (const n of text(html).split('\n').map((s) => s.trim()).filter(Boolean)) out.push({ name: n, person: null, club: null });
  }
  return out;
}

// wa/clubMeetingReport: Einzel- und Doppelergebnisse einer Begegnung.
export function parseBericht(html) {
  const kopfZeilen = h1Zeilen(html);
  const titel = kopfZeilen.join(' · ');
  const liga = kopfZeilen[1] || '';
  const tab = tabellen(html).find((t) => t.some((z) => z.some((c) => c.th && /Satz/i.test(text(c.html)))));
  const kopf = (tab || []).find((z) => z.some((c) => c.th)) || [];
  const heimTeam = text(kopf[1]?.html), gastTeam = text(kopf[2]?.html);
  const spiele = [];
  for (const z of tab || []) {
    if (z.some((c) => c.th) || z.length < 9) continue;
    const t = (i) => text(z[i].html);
    const n = z.length;
    const saetze = z.slice(3, n - 2).map((c) => text(c.html)).filter((s) => /\d+:\d+/.test(s));
    const [eh, eg] = (t(n - 1).match(/(\d+):(\d+)/) || []).slice(1).map(Number);
    spiele.push({
      paarung: t(0),
      doppel: /^D/i.test(t(0)),
      heim: spielerListe(z[1].html), gast: spielerListe(z[2].html),
      saetze, saetzeStand: (t(n - 2).match(/\d+:\d+/) || [null])[0],
      sieger: eh > eg ? 'heim' : eg > eh ? 'gast' : null,
    });
  }
  const fuss = text(html.replace(/<table[\s\S]*?<\/table>/gi, ' '));
  const feld = (name) => (fuss.match(new RegExp(name + ':[ \\t]*([^\\n]*?)(?=\\s+-\\s+Spielende|\\n|$)', 'i')) || [])[1]?.trim() || null;
  const genehmigt = /durch Spielleiter genehmigt/i.test(fuss) && !/noch nicht genehmigt/i.test(fuss);
  return { titel, liga, genehmigt, heimTeam, gastTeam, spiele, beginn: feld('Spielbeginn'), ende: feld('Spielende'), bemerkungen: feld('Bemerkungen') };
}

// wa/clubInfoDisplay: Abschnitte <h2>Spiellokal n</h2><p>Halle<br/>Straße, PLZ Ort<br/>…</p>
export function parseSpiellokale(html) {
  const out = {};
  for (const m of html.matchAll(/<h2[^>]*>\s*Spiellokal\s*(\d+)\s*<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const zeilen = m[2].split(/<br\s*\/?>/i).filter((z) => !/<a\b/i.test(z)).map(text).filter(Boolean);
    out[m[1]] = { name: zeilen[0] || '', adresse: zeilen.slice(1).join(', ') };
  }
  return out;
}
