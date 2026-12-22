// Auswertungen aus den click-TT-Daten: Spielberichte, Spielerbilanzen, Kalender (ICS).
import { VEREIN } from './clicktt.js';

const istUnser = (team) => /^TV Brühl\b/.test(team || '');
export const unsereSeite = (s) => (istUnser(s.heim) ? 'heim' : istUnser(s.gast) ? 'gast' : null);
const nameKurz = (n) => { const [nach, vor] = String(n).split(',').map((x) => x.trim()); return vor ? `${vor} ${nach}` : nach; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const datumLang = (iso) => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };

// Anzeigename unserer Mannschaft wie bei den Spielcodes: Altersklasse aus dem Liganamen + Nummer.
// "Erwachsene Kreisliga" + "TV Brühl II" -> "Erwachsene II"; "Jungen 15 Verbandsliga" + "TV Brühl" -> "Jugend 15"
export function mannschaftsName(liga, team) {
  const l = String(liga || '');
  // Auch Kurzformen wie im Pokal: "Ju 15 Pok", "Mä 13 Pok"
  const m = l.match(/(?:^|\s)(?:Jugend|Jungen|Mädchen|Schüler|Ju|Mä|Sch)\.?\s*\D*?(\d{2})\b/i);
  const klasse = m ? 'Jugend ' + m[1] : 'Erwachsene';
  const nr = (String(team || '').match(/\s([IVX]+)$/) || [])[1];
  return nr && nr !== 'I' ? klasse + ' ' + nr : klasse;
}
// Pokalspiel? click-TT kürzt im Vereinsspielplan ab ("Ju 15 Pok"); hochgeladene Spielcodes tragen wettbewerb: 'Pokal'.
export function istPokal(s) {
  return s.wettbewerb === 'Pokal' || /pokal|\bpok\b/i.test((s.liga || '') + ' ' + (s.championship || ''));
}
// Liganame für Kalendereinträge: "Ju 15 Pok" -> "Pokal Jugend 15", Punktspiele unverändert.
export function ligaAnzeige(s) {
  return istPokal(s) ? 'Pokal ' + mannschaftsName(s.liga, '') : s.liga || '';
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
    const leer = () => ({ einzel: { s: 0, n: 0 }, doppel: { s: 0, n: 0 }, saetze: { s: 0, n: 0 }, positionen: new Set() });
    if (!sp.has(k)) sp.set(k, { name: p.name, person: p.person, mannschaften: new Set(), ...leer(), proTeam: {} });
    const e = sp.get(k); e.mannschaften.add(team);
    e.proTeam[team] ||= leer();
    return [e, e.proTeam[team]];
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
        // Gesamtbilanz und Bilanz je Mannschaft (für den Mannschaftsfilter)
        for (const e of eintrag(p, team)) {
          const art = s.doppel ? e.doppel : e.einzel;
          art[gewonnen ? 's' : 'n']++;
          e.saetze.s += seite === 'heim' ? a : b; e.saetze.n += seite === 'heim' ? b : a;
          if (!s.doppel) { const pos = s.paarung.split('-')[seite === 'heim' ? 0 : 1]; if (pos) e.positionen.add(pos); }
        }
      }
    }
  }
  return [...sp.values()].map((e) => ({ ...e, mannschaften: [...e.mannschaften].sort(), positionen: [...e.positionen].sort(),
    proTeam: Object.fromEntries(Object.entries(e.proTeam).map(([t, v]) => [t, { ...v, positionen: [...v.positionen].sort() }])) }))
    .sort((x, y) => (y.einzel.s - y.einzel.n) - (x.einzel.s - x.einzel.n) || x.name.localeCompare(y.name));
}

// Text in Abschnitte zerlegen, Namen unserer Spieler markiert (voller Name, sonst Nachname; längste Treffer zuerst).
// namen: ['Nachname, Vorname', ...]. Rückgabe: [{ t, spieler }]
export function namenMarkieren(text, namen) {
  const such = [];
  for (const n of namen || []) {
    const [nach, vor] = String(n).split(',').map((x) => x.trim());
    if (vor) such.push(vor + ' ' + nach);
    if (nach) such.push(nach);
  }
  const muster = [...new Set(such)].filter((x) => x.length > 2).sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!muster.length) return [{ t: text, spieler: false }];
  const re = new RegExp('(?<![\\p{L}])(' + muster.join('|') + ')(?![\\p{L}])', 'gu');
  const out = [];
  let i = 0;
  for (const m of String(text).matchAll(re)) {
    if (m.index > i) out.push({ t: text.slice(i, m.index), spieler: false });
    out.push({ t: m[0], spieler: true });
    i = m.index + m[0].length;
  }
  if (i < text.length) out.push({ t: text.slice(i), spieler: false });
  return out;
}

// Namen unserer Spieler aus den Einzelergebnissen eines Spiels.
export function unsereNamen(spiel, einzel) {
  const seite = unsereSeite(spiel);
  return seite ? [...new Set((einzel || []).flatMap((e) => e[seite].map((p) => p.name)))] : [];
}

// Einsatzübersicht einer Mannschaft: Spiele in Zeilen, Spieler (Einzel) bzw. Doppelpaarungen in Spalten,
// Zelle = Spielverhältnis an diesem Spieltag. Spalten nach gespielter Position, Ersatzspieler (Stammmannschaft
// laut meisten Einsätzen in den Bilanzen eine andere) rechts. Eigenständig, weil sie auch im Browser läuft.
export function einsatzMatrix(spiele, team, bilanzen) {
  const wir = (t) => t === 'TV Brühl' || String(t || '').indexOf('TV Brühl ') === 0;
  const kurz = (n) => String(n).split(',')[0].trim();
  const stamm = new Map();
  for (const b of bilanzen || []) {
    let best = null, max = -1;
    for (const [t, v] of Object.entries(b.proTeam || {})) { const n = v.einzel.s + v.einzel.n + v.doppel.s + v.doppel.n; if (n > max) { max = n; best = t; } }
    stamm.set(b.person || b.name, best);
  }
  const liste = (spiele || []).filter((x) => x.team === team && x.ergebnis).sort((a, b) => (a.datum + (a.zeit || '')).localeCompare(b.datum + (b.zeit || '')));
  const zeilen = liste.map((x) => { const seite = wir(x.heim) ? 'heim' : 'gast'; return { datum: x.datum, gegner: seite === 'heim' ? x.gast : x.heim, kampflos: !!x.nichtAngetreten, seite, einzel: x.nichtAngetreten ? [] : x.einzel || [] }; });
  const tabelle = (doppel) => {
    const spalten = new Map();
    const zellen = zeilen.map(() => new Map());
    zeilen.forEach((z, i) => {
      for (const e of z.einzel) {
        if (!e.sieger || !!e.doppel !== doppel) continue;
        const spieler = e[z.seite];
        const key = spieler.map((p) => p.person || p.name).sort().join('+'); // gleiche Paarung in anderer Reihenfolge = gleiche Spalte
        const name = doppel ? spieler.map((p) => kurz(p.name)).join(' / ') : spieler.map((p) => p.name).join(' / ');
        const pos = parseInt(String(e.paarung).replace(/^D/i, '').split('-')[z.seite === 'heim' ? 0 : 1], 10) || 99;
        if (!spalten.has(key)) spalten.set(key, { key, name, positionen: [], ersatz: false, stamm: null });
        const sp = spalten.get(key); sp.positionen.push(pos);
        const c = zellen[i].get(key) || { s: 0, n: 0 }; c[e.sieger === z.seite ? 's' : 'n']++; zellen[i].set(key, c);
      }
    });
    for (const sp of spalten.values()) {
      const teams = sp.key.split('+').map((k) => stamm.get(k)).filter(Boolean);
      const fremd = teams.find((t) => t !== team);
      sp.ersatz = !!fremd && !teams.includes(team); sp.stamm = sp.ersatz ? fremd : null;
      const h = new Map(); for (const p of sp.positionen) h.set(p, (h.get(p) || 0) + 1);
      sp.position = [...h].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
      sp.einsaetze = zellen.filter((m) => m.has(sp.key)).length;
    }
    const sortiert = [...spalten.values()].sort((a, b) => a.ersatz - b.ersatz || a.position - b.position || b.einsaetze - a.einsaetze || a.name.localeCompare(b.name));
    const matrix = zellen.map((m) => sortiert.map((sp) => m.get(sp.key) || null));
    const summe = sortiert.map((sp, j) => matrix.reduce((acc, r) => (r[j] ? { einsaetze: acc.einsaetze + 1, s: acc.s + r[j].s, n: acc.n + r[j].n } : acc), { einsaetze: 0, s: 0, n: 0 }));
    return { spalten: sortiert.map(({ key, name, ersatz, stamm: st, position }) => ({ key, name, ersatz, stamm: st, position })), matrix, summe };
  };
  return { zeilen: zeilen.map(({ datum, gegner, kampflos }) => ({ datum, gegner, kampflos })), einzel: tabelle(false), doppel: tabelle(true) };
}

// Automatischer Spielbericht als Text und als HTML zum Einbetten in die Vereinsseite.
export function spielbericht(spiel, bericht, kiProsa = null) {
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
  const namen = unsereNamen(spiel, bericht?.spiele);
  const prosa = kiProsa ? { ueberschrift: kiProsa.ueberschrift, absaetze: kiProsa.absaetze, quelle: 'claude' } : erzaehlung(spiel, bericht);
  const prosaHtml = prosa ? `<article class="ttb-spielbericht ttb-erzaehlung"><h3>${esc(prosa.ueberschrift)}</h3><p><small>${esc(spiel.liga || '')} · ${esc(datumLang(spiel.datum))}</small></p>${prosa.absaetze.map((a) => `<p>${namenMarkieren(a, namen).map((x) => (x.spieler ? `<span class="ttb-spieler" style="color:#344A98;font-weight:600">${esc(x.t)}</span>` : esc(x.t))).join('')}</p>`).join('')}</article>` : null;
  return { titel, text: absaetze.join(' '), html, prosa: prosa ? { quelle: prosa.quelle || 'regel', ueberschrift: prosa.ueberschrift, text: [prosa.ueberschrift, ...prosa.absaetze].join('\n\n'), html: prosaHtml } : null };
}

// Erzählender Spielbericht. Stützt sich nur auf die Daten des Spielberichts (Reihenfolge, Sätze, Zwischenstände)
// und erfindet nichts dazu (keine Zuschauer, Zitate oder Stimmungen, die nicht aus dem Ergebnis folgen).
// Der Ton richtet sich nach dem Ergebnis: Sieg begeistert, knappe Niederlage kämpferisch, klare Niederlage sachlich.
export function erzaehlung(spiel, bericht) {
  const seite = unsereSeite(spiel);
  if (!seite || !spiel.ergebnis) return null;
  const wir = seite === 'heim' ? spiel.heim : spiel.gast;
  const die = seite === 'heim' ? spiel.gast : spiel.heim;
  const [h, g] = spiel.ergebnis.split(':').map(Number);
  const [u, d] = seite === 'heim' ? [h, g] : [g, h];
  const zuHause = seite === 'heim';
  // Deterministische Auswahl der Formulierung (gleiches Spiel, gleicher Text)
  let saat = 0; for (const c of String(spiel.meeting || spiel.datum + wir)) saat = (saat * 31 + c.charCodeAt(0)) >>> 0;
  const w = (...varianten) => varianten[(saat++) % varianten.length];
  const n = (p) => { const [nach, vor] = String(p.name).split(',').map((x) => x.trim()); return vor ? `${vor} ${nach}` : nach; };
  const unsere = (e) => e[seite].map(n).join(' und ');
  const gegner = (e) => e[seite === 'heim' ? 'gast' : 'heim'].map(n).join(' und ');

  if (spiel.nichtAngetreten) {
    return { ueberschrift: `${wir} ${u > d ? 'kampflos erfolgreich' : 'ohne Punkte'}`, absaetze: [u > d
      ? `Die Punkte gingen diesmal ohne Ballwechsel an ${wir}: ${die} konnte zur Begegnung nicht antreten, die Partie wurde mit ${u}:${d} gewertet.`
      : `Bitter für ${wir}: Die Begegnung gegen ${die} wurde mit ${u}:${d} gewertet, weil keine vollständige Mannschaft antreten konnte.`] };
  }
  const spiele = (bericht?.spiele || []).filter((e) => e.sieger);
  const sieg = u > d, remis = u === d, knapp = Math.abs(u - d) <= 2, deutlich = Math.abs(u - d) >= 6;

  // Überschrift
  const ueberschrift = sieg
    ? (deutlich ? w(`Souveräner ${u}:${d}-Erfolg für ${wir}`, `${wir} lässt nichts anbrennen`, `Klare Sache: ${wir} siegt ${u}:${d}`)
      : knapp ? w(`Nervenstark! ${wir} gewinnt ${u}:${d}`, `Krimi mit Happy End für ${wir}`, `${wir} behält die Nerven`)
        : w(`${wir} siegt verdient mit ${u}:${d}`, `Starker Auftritt von ${wir}`))
    : remis ? w(`Punkteteilung nach spannendem Kampf`, `${u}:${d} – ${wir} holt einen Punkt`)
      : knapp ? w(`Knapp vorbei für ${wir}`, `${wir} verkauft sich teuer`, `Nur haarscharf geschlagen`)
        : deutlich ? `${wir} unterliegt ${die}` : `${wir} muss sich ${die} geschlagen geben`;

  const absaetze = [];
  // Einstieg
  absaetze.push(sieg
    ? w(`${zuHause ? 'Vor heimischer Kulisse' : 'Auswärts bei ' + die} zeigte ${wir} am ${datumLang(spiel.datum)} eine ${deutlich ? 'ganz starke' : 'engagierte'} Leistung und gewann mit ${u}:${d}${zuHause ? ' gegen ' + die : ''}.`,
      `Was für ein Spieltag für ${wir}: ${zuHause ? 'Gegen ' + die : 'Bei ' + die} stand am Ende ein ${u}:${d}-Sieg auf der Anzeigetafel.`)
    : remis ? `${zuHause ? 'In eigener Halle' : 'Auswärts bei ' + die} trennte sich ${wir} ${zuHause ? 'von ' + die + ' ' : ''}mit ${u}:${d} – ein Ergebnis, das den umkämpften Verlauf gut widerspiegelt.`
      : knapp ? `${zuHause ? 'In eigener Halle' : 'Auswärts bei ' + die} war für ${wir} mehr drin: Am Ende stand eine knappe ${u}:${d}-Niederlage${zuHause ? ' gegen ' + die : ''}.`
        : `${zuHause ? 'Gegen ' + die : 'Bei ' + die} musste sich ${wir} mit ${u}:${d} geschlagen geben.`);

  if (spiele.length) {
    // Doppel
    const doppel = spiele.filter((e) => e.doppel && spiele.indexOf(e) < 3);
    if (doppel.length) {
      const ds = doppel.filter((e) => e.sieger === seite).length, dn = doppel.length - ds;
      absaetze.push(ds > dn ? w(`Der Start gelang nach Maß: ${ds}:${dn} aus den Eingangsdoppeln.`, `Schon in den Doppeln legte ${wir} mit ${ds}:${dn} vor.`)
        : ds < dn ? w(`Der Start ging daneben, die Doppel gingen mit ${ds}:${dn} an ${die}.`, `Nach den Doppeln lag ${wir} mit ${ds}:${dn} hinten.`)
          : `Nach den Doppeln stand es ausgeglichen ${ds}:${dn}.`);
    }
    // Verlauf: Zwischenstände, Rückstand, Führungswechsel
    let a = 0, b = 0, maxRueck = 0, maxVor = 0, wechsel = 0, fuehrung = 0, rueckStand = null;
    for (const e of spiele) {
      if (e.sieger === seite) a++; else b++;
      if (b - a > maxRueck) { maxRueck = b - a; rueckStand = `${a}:${b}`; }
      maxVor = Math.max(maxVor, a - b);
      const f = Math.sign(a - b); if (f && fuehrung && f !== fuehrung) wechsel++; if (f) fuehrung = f;
    }
    if (sieg && maxRueck >= 2) absaetze.push(w(`Dabei sah es lange nicht danach aus: Beim Stand von ${rueckStand} lag ${wir} deutlich zurück – doch die Mannschaft kämpfte sich eindrucksvoll zurück.`, `Bemerkenswert war die Moral: Nach einem ${rueckStand}-Rückstand drehte ${wir} die Partie.`));
    else if (!sieg && !remis && maxVor >= 2) absaetze.push(`Dabei hatte ${wir} zwischenzeitlich mit ${maxVor} Punkten vorn gelegen, konnte den Vorsprung aber nicht ins Ziel retten.`);
    else if (wechsel >= 2) absaetze.push(`Die Führung wechselte ${wechsel} Mal hin und her – Spannung pur.`);
    // Fünfsatzspiele
    const fuenf = spiele.filter((e) => !e.doppel && e.saetze.length === 5);
    const fuenfGew = fuenf.filter((e) => e.sieger === seite);
    if (fuenf.length >= 2) absaetze.push(`${fuenf.length} Einzel gingen über die volle Distanz von fünf Sätzen${fuenfGew.length ? `, ${fuenfGew.length} davon entschied ${wir} für sich` : ''}.`);
    // Aufholjagd im Einzel: 0:2 Sätze zurück und gewonnen
    const satzWir = (x) => { const [p, q] = x.split(':').map(Number); return seite === 'heim' ? p > q : q > p; };
    const comeback = spiele.find((e) => !e.doppel && e.sieger === seite && e.saetze.length === 5 && !satzWir(e.saetze[0]) && !satzWir(e.saetze[1]));
    if (comeback) absaetze.push(w(`Ein Sonderlob verdient ${unsere(comeback)}: Nach 0:2-Satzrückstand gegen ${gegner(comeback)} drehte ${n(comeback[seite][0]).split(' ')[0]} das Spiel noch zum Sieg.`, `Besonders sehenswert: ${unsere(comeback)} lag gegen ${gegner(comeback)} bereits 0:2 in Sätzen zurück und gewann trotzdem noch im Entscheidungssatz.`));
    else if (fuenfGew.length === 1 && fuenf.length < 2) { const e = fuenfGew[0]; absaetze.push(`Nervenstark zeigte sich ${unsere(e)} beim ${e.saetze[4].split(':').map(Number).sort((x, y) => y - x).join(':')} im Entscheidungssatz gegen ${gegner(e)}.`); }
    // Verlängerungssätze (12:10 und mehr) zu unseren Gunsten
    const eng = spiele.flatMap((e) => e.saetze).filter((x) => { const [p, q] = x.split(':').map(Number); return Math.max(p, q) >= 12 && satzWir(x); }).length;
    if (eng >= 2) absaetze.push(`${eng} Sätze gewann ${wir} erst in der Verlängerung – ${sieg ? 'die Nerven hielten' : 'umkämpft bis zum letzten Ball'}.`);
    // Ungeschlagene
    const bilanz = new Map();
    for (const e of spiele.filter((x) => !x.doppel)) for (const p of e[seite]) { const k = n(p); const v = bilanz.get(k) || { s: 0, n: 0 }; v[e.sieger === seite ? 's' : 'n']++; bilanz.set(k, v); }
    const stark = [...bilanz].filter(([, v]) => v.s >= 2 && !v.n).map(([k, v]) => `${k} (${v.s}:0)`);
    if (stark.length) absaetze.push(sieg ? `Ungeschlagen blieb${stark.length > 1 ? 'en' : ''} ${stark.join(' und ')} – ${stark.length > 1 ? 'wichtige Bausteine' : 'ein wichtiger Baustein'} zum Erfolg.` : `Lichtblick${stark.length > 1 ? 'e waren' : ' war'} ${stark.join(' und ')} mit einer makellosen Einzelbilanz.`);
    // Entscheidendes Spiel
    const letztes = spiele[spiele.length - 1];
    if ((sieg || !remis) && knapp && !letztes.doppel) {
      absaetze.push(letztes.sieger === seite && sieg ? w(`Den Schlusspunkt setzte ${unsere(letztes)} mit dem ${letztes.saetzeStand ? (seite === 'heim' ? letztes.saetzeStand : letztes.saetzeStand.split(':').reverse().join(':')) : ''}-Erfolg gegen ${gegner(letztes)}.`, `Den entscheidenden Punkt holte ${unsere(letztes)} gegen ${gegner(letztes)}.`)
        : !sieg && letztes.sieger !== seite ? `Im letzten Spiel musste sich ${unsere(letztes)} ${gegner(letztes)} geschlagen geben.` : '');
    }
  }
  const dauer = bericht && bericht.beginn && bericht.ende ? (() => { const [a1, a2] = bericht.beginn.split(':').map(parseFloat); const [b1, b2] = bericht.ende.split(':').map(parseFloat); let m = (b1 * 60 + b2) - (a1 * 60 + a2); if (m < 0) m += 1440; return m; })() : null;
  if (dauer && dauer > 30) absaetze.push(`Nach ${Math.floor(dauer / 60)} Stunde${Math.floor(dauer / 60) === 1 ? '' : 'n'}${dauer % 60 ? ' und ' + (dauer % 60) + ' Minuten' : ''} Spielzeit stand das Ergebnis fest.`);
  // Ausblick
  absaetze.push(sieg ? w('Ein Ergebnis, auf das die Mannschaft stolz sein kann – weiter so!', 'Glückwunsch an das ganze Team!', 'Mit diesem Schwung geht es in die nächsten Aufgaben.')
    : remis ? 'Ein Punkt, mit dem man leben kann – beim nächsten Mal soll es wieder für beide reichen.'
      : knapp ? 'Trotz der Niederlage hat die Mannschaft gezeigt, dass sie mithalten kann. Beim nächsten Mal fällt das Glück vielleicht auf die andere Seite.'
        : 'Abhaken, daraus lernen und im nächsten Spiel wieder angreifen.');
  return { ueberschrift, absaetze: absaetze.filter(Boolean) };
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
      fold(`DESCRIPTION:${icsText([ligaAnzeige(s), s.verlegt ? 'verlegt' + (s.ursprung ? ', ursprünglich ' + s.ursprung : '') : ''].filter(Boolean).join('\n'))}`));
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
