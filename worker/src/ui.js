// Mobile Oberfläche für Spielcodes und PINs. Daten kommen per /api/pins (nur eigene Mannschaften).
import { LOGO } from './logo.js';
import { TOLERANZ, lesePosition, kopie, verschiebe, pruefe } from './meldung.js';

// Meldungslogik wird unverändert in die Seite übernommen (eine Quelle für Server-Tests und Browser).
const LOGIK = `const TOLERANZ = ${JSON.stringify(TOLERANZ)};
${lesePosition.toString()}
const kopie = ${kopie.toString()};
${verschiebe.toString()}
${pruefe.toString()}`;

export const HTML = `<!doctype html>
<html lang="de"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TV Brühl Tischtennis</title>
<meta name="theme-color" content="#344A98">
<meta name="robots" content="noindex">
<style>
:root{--blau:#344A98;--blau-hell:#4E6FE5;--bg:#fff;--flaeche:#fff;--fg:#333;--muted:#666;--line:#e4e6ee;--accent:#344A98;--card:#fff;--kopf:#fff;--auf-blau:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#10131c;--flaeche:#181c28;--fg:#e8eaf2;--muted:#a6abbd;--line:#2a3042;--accent:#8fa3f2;--card:#1b2030;--kopf:#181c28}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:16px/1.45 "Open Sans",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--fg)}
header{padding:10px 16px 0;position:sticky;top:0;z-index:5;background:var(--kopf);box-shadow:0 0 38px rgba(0,0,0,.1)}
.marke{display:flex;align-items:center;gap:12px;max-width:900px;margin:auto}.marke svg{width:56px;height:auto;flex:none}
h1{font:600 18px/1.2 Roboto,"Open Sans",system-ui,sans-serif;margin:0;color:var(--accent)}
h3,.team h3,.stamm h3{font-family:Roboto,"Open Sans",system-ui,sans-serif;font-weight:600;color:var(--accent)}
main{padding:12px 16px 32px;max-width:900px;width:100%;margin:0 auto}
.kopfinhalt{max-width:900px;margin:auto}
footer{border-top:1px solid var(--line);margin-top:auto;padding:12px 16px;color:var(--muted);font-size:13px;text-align:center}
footer::after{content:"";display:block;height:6px;background:var(--blau);margin:12px -16px -12px}
.meta{color:var(--muted);font-size:14px}select{font:inherit;padding:7px;margin-top:8px;width:100%;max-width:320px;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.spiel{background:var(--card);border-radius:18px;padding:12px 16px;margin:12px 0;border:1px solid var(--line);color:var(--accent)}
.spiel .meta,.spiel .wert small{color:var(--accent);opacity:.8}.spiel>div:nth-child(2){font:600 17px/1.3 Roboto,"Open Sans",system-ui,sans-serif}.spiel .wert{color:var(--accent)}
.spiel.vorbei{opacity:.55}.werte{display:flex;gap:16px;flex-wrap:wrap;margin-top:6px}
.wert{font-family:ui-monospace,monospace;font-size:18px}.wert small{display:block;font-family:system-ui;font-size:12px;color:var(--muted)}
button.zeigen{font:500 14px "Open Sans",system-ui,sans-serif;border:0;background:var(--blau);color:#fff;border-radius:5px;padding:4px 12px}
button.zeigen:hover{background:var(--blau-hell)}
a{color:var(--accent)}
nav{margin-top:8px;display:flex;gap:4px}
#tabs{gap:0;margin-top:6px;overflow-x:auto;flex-wrap:nowrap}
#tabs button{font:600 14px Roboto,"Open Sans",system-ui,sans-serif;padding:10px 9px;border:0;border-bottom:3px solid transparent;background:transparent;color:var(--muted);white-space:nowrap}
#tabs button:hover{color:var(--accent)}#tabs button[aria-pressed=true]{color:var(--accent);border-bottom-color:var(--accent)}
.stamm{background:var(--card);border-radius:18px;padding:12px 16px;margin:12px 0;border:1px solid var(--line)}
.stamm h3{margin:0 0 6px;font-size:16px}.person{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.person input{font:inherit;font-size:15px;padding:5px;flex:1 1 140px;min-width:0;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.klein{font:500 14px "Open Sans",system-ui,sans-serif;padding:5px 12px;border:1px solid var(--accent);border-radius:5px;background:transparent;color:var(--accent)}
.haupt{font:500 16px "Open Sans",system-ui,sans-serif;padding:9px 18px;border:0;border-radius:5px;background:var(--blau);color:#fff;margin-top:8px}
.haupt:hover{background:var(--blau-hell)}
#hinweis{margin-top:8px}.fehler{color:#c62828}
nav.klassen{margin:4px 0 8px;flex-wrap:wrap;gap:6px}nav.klassen button{font:500 14px "Open Sans",system-ui,sans-serif;padding:6px 12px;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
nav.klassen button[aria-pressed=true]{background:var(--blau);color:#fff;border-color:var(--blau)}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:4px 6px;border-bottom:1px solid var(--line)}
table{background:var(--card);border-radius:18px;overflow:hidden;border:1px solid var(--line)}
th{font:600 13px Roboto,system-ui,sans-serif;color:#fff;background:var(--blau);position:sticky;top:0}td.zahl,th.zahl{text-align:right;font-variant-numeric:tabular-nums}
.werkzeug{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}.werkzeug input,.werkzeug select{font:inherit;font-size:15px;padding:6px;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.werkzeug input.pos{width:4.5em}.team{background:var(--card);border-radius:18px;padding:10px 14px;margin:12px 0;border:1px solid var(--line)}.team h3{margin:0 0 4px;font-size:16px}
.zeile{display:grid;grid-template-columns:3em 3.6em 1fr auto;gap:6px;padding:3px 0;border-bottom:1px solid var(--line)}.zeile:last-child{border-bottom:0}
.zeile .p{color:var(--muted)}.zeile.neu{background:color-mix(in srgb,var(--accent) 12%,transparent)}.verm{font-size:12px;color:var(--muted)}
.warn{color:#b26a00}.warnliste{margin:8px 0;padding-left:18px}.ok{color:#2e7d32}
@media print{header nav,header select,nav.klassen,.werkzeug,button{display:none!important}body{background:#fff;color:#000}.team{break-inside:avoid;background:#fff;border:1px solid #ccc}}
</style></head><body>
<header><div class="kopfinhalt"><div class="marke">${LOGO}<div><h1>Tischtennis · TV Brühl 1912</h1><div class="meta" id="wer">Lade …</div></div></div>
<nav id="tabs"><button data-tab="liste" aria-pressed="true">Spielcodes</button><button data-tab="qttr" aria-pressed="false">Q-TTR</button><button data-tab="meldung" aria-pressed="false" hidden>Meldung</button><button data-tab="stammdaten" aria-pressed="false" hidden>Stammdaten</button></nav>
<select id="team" aria-label="Mannschaft"></select></div></header>
<main id="liste"></main>
<main id="stammdaten" hidden></main>
<main id="qttr" hidden></main>
<main id="meldung" hidden></main>
<footer>TV Brühl 1912 e.V. · Abteilung Tischtennis · nur für den internen Gebrauch</footer>
<script>
const heute = new Date(); heute.setHours(0,0,0,0);
const datum = (s) => { const [d,m,y] = s.split('.'); return new Date(+y, m-1, +d); };
let daten = {};
function zeige() {
  const team = document.getElementById('team').value;
  const liste = document.getElementById('liste');
  liste.replaceChildren();
  for (const s of (daten[team] || []).sort((a,b) => datum(a.datum) - datum(b.datum))) {
    const el = document.createElement('div');
    el.className = 'spiel' + (datum(s.datum) < heute ? ' vorbei' : '');
    const kopf = document.createElement('div'); kopf.className = 'meta';
    kopf.textContent = s.datum + ' ' + s.zeit + (s.halle ? ' · Halle ' + s.halle : '');
    const paar = document.createElement('div'); paar.textContent = s.heim + ' – ' + s.gast;
    const werte = document.createElement('div'); werte.className = 'werte';
    for (const [k, label] of [['code','Spielcode'],['pin','PIN']]) {
      if (!s[k]) continue;
      const w = document.createElement('div'); w.className = 'wert';
      const l = document.createElement('small'); l.textContent = label;
      const b = document.createElement('button'); b.className = 'zeigen'; b.textContent = 'anzeigen';
      b.onclick = () => { b.replaceWith(document.createTextNode(s[k])); };
      w.append(l, b); werte.append(w);
    }
    el.append(kopf, paar, werte);
    if (s.code) { const a = document.createElement('a'); a.href = 'https://ttde-apps.liga.nu/nuliga/nuscore-tt2/'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'nuScore öffnen'; el.append(a); }
    liste.append(el);
  }
  if (!liste.children.length) liste.textContent = 'Keine Spiele vorhanden.';
}
let stamm = null;
const feld = (wert, platz, typ) => { const i = document.createElement('input'); i.value = wert || ''; i.placeholder = platz; if (typ) i.type = typ; i.autocomplete = 'off'; return i; };
function personZeile(box, p) {
  const z = document.createElement('div'); z.className = 'person';
  const n = feld(p.name, 'Name'); const e = feld(p.email, 'E-Mail', 'email');
  const x = document.createElement('button'); x.className = 'klein'; x.textContent = 'entfernen'; x.onclick = () => z.remove();
  z.append(n, e, x); box.append(z);
}
function zeigeStamm() {
  const wurzel = document.getElementById('stammdaten'); wurzel.replaceChildren();
  const info = document.createElement('p'); info.className = 'meta';
  info.textContent = 'Eingetragene Mannschaftsführer sehen nach der Anmeldung die Spielcodes und PINs ihrer Mannschaft. Änderungen wirken sofort und werden protokolliert.';
  wurzel.append(info);
  const ka = document.createElement('section'); ka.className = 'stamm'; ka.dataset.alle = '1';
  const ha = document.createElement('h3'); ha.textContent = 'Zugriff auf alle Mannschaften';
  const ia = document.createElement('div'); ia.className = 'meta'; ia.textContent = 'Diese Personen sehen Spielcodes und PINs aller Mannschaften. Die Stammdaten ändern kannst nur du.';
  const boxA = document.createElement('div');
  for (const p of stamm.alle || []) personZeile(boxA, p);
  const plusA = document.createElement('button'); plusA.className = 'klein'; plusA.textContent = '+ Person';
  plusA.onclick = () => personZeile(boxA, {});
  ka.append(ha, ia, boxA, plusA); wurzel.append(ka);
  const namen = [...new Set([...stamm.bekannteTeams, ...stamm.mannschaften.map(m => m.team)])].sort();
  for (const team of namen) {
    const m = stamm.mannschaften.find(x => x.team === team) || { team, fuehrer: [] };
    const k = document.createElement('section'); k.className = 'stamm'; k.dataset.team = team;
    const h = document.createElement('h3'); h.textContent = team;
    const box = document.createElement('div');
    for (const p of m.fuehrer) personZeile(box, p);
    const plus = document.createElement('button'); plus.className = 'klein'; plus.textContent = '+ Mannschaftsführer';
    plus.onclick = () => personZeile(box, {});
    k.append(h, box, plus); wurzel.append(k);
  }
  const speichern = document.createElement('button'); speichern.className = 'haupt'; speichern.textContent = 'Speichern';
  const hinweis = document.createElement('div'); hinweis.id = 'hinweis';
  speichern.onclick = async () => {
    const personen = (k) => [...k.querySelectorAll('.person')].map(z => { const [n, e] = z.querySelectorAll('input'); return { name: n.value, email: e.value }; })
      .filter(f => f.name.trim() || f.email.trim());
    const mannschaften = [...wurzel.querySelectorAll('section.stamm[data-team]')].map(k => ({ team: k.dataset.team, fuehrer: personen(k) }));
    const alle = personen(wurzel.querySelector('section.stamm[data-alle]'));
    hinweis.className = ''; hinweis.textContent = 'Speichere …';
    const r = await fetch('/api/stammdaten', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ alle, mannschaften }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { hinweis.className = 'fehler'; hinweis.textContent = 'Nicht gespeichert: ' + (j.error || r.status); return; }
    stamm = { ...j, bekannteTeams: stamm.bekannteTeams }; hinweis.textContent = 'Gespeichert.';
  };
  wurzel.append(speichern, hinweis);
}
const BEREICHE = ['liste', 'stammdaten', 'qttr', 'meldung'];
const geladen = {};
async function tab(name) {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-pressed', b.dataset.tab === name);
  for (const id of BEREICHE) document.getElementById(id).hidden = id !== name;
  document.getElementById('team').hidden = name !== 'liste';
  if (name === 'stammdaten') { if (!stamm) stamm = await fetch('/api/stammdaten').then(r => r.json()); zeigeStamm(); }
  if (name === 'qttr' && !geladen.qttr) { geladen.qttr = await fetch('/api/qttr').then(r => r.json()); zeigeQttr(); }
  if (name === 'meldung' && !geladen.meldung) { await ladeMeldung('vorrunde'); }
}
const el = (tag, attrs = {}, ...kinder) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); } e.append(...kinder); return e; };
const datumDE = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(2, 4) : '';
const wertText = (w) => w ? w.qttr + (w.wenigEinsaetze ? '*' : '') : '–';

function zeigeQttr() {
  const d = geladen.qttr, wurzel = document.getElementById('qttr'); wurzel.replaceChildren();
  if (!d.spieler.length) { wurzel.append(el('p', { class: 'meta', text: 'Noch keine Q-TTR-Liste vorhanden. Sie kommt mit dem nächsten Abruf aus click-TT.' })); return; }
  const filter = el('input', { type: 'search', placeholder: 'Name suchen', 'aria-label': 'Name suchen' });
  const nurAktive = el('input', { type: 'checkbox', id: 'nurAktive', checked: '' });
  wurzel.append(el('p', { class: 'meta', text: 'Stand ' + (d.stand ? new Date(d.stand).toLocaleDateString('de-DE') : '') + ' aus click-TT. * = weniger als 10 Einsätze. Für die Meldung zählt der Q-TTR vom 11.05. (Vorrunde) bzw. 11.12. (Rückrunde).' }),
    el('div', { class: 'werkzeug' }, filter, el('label', {}, nurAktive, ' nur mit Spielberechtigung')));
  const tab = el('table'); const kopf = el('tr', {}, el('th', { text: 'Name' }), el('th', { class: 'zahl', text: 'Jg.' }), ...d.stichtage.map(s => el('th', { class: 'zahl', text: datumDE(s) })), el('th', { text: 'Berechtigung' }));
  const koerper = el('tbody');
  tab.append(el('thead', {}, kopf), koerper); wurzel.append(tab);
  const zeichne = () => {
    const f = filter.value.trim().toLowerCase(); koerper.replaceChildren();
    for (const s of d.spieler) {
      if (f && !s.name.toLowerCase().includes(f)) continue;
      if (nurAktive.checked && !s.berechtigung.length) continue;
      koerper.append(el('tr', {}, el('td', { text: s.name }), el('td', { class: 'zahl', text: String(s.jahrgang) }), ...d.stichtage.map(t => el('td', { class: 'zahl', text: wertText(s.werte[t]) })), el('td', { class: 'verm', text: s.berechtigung.join(', ') })));
    }
  };
  filter.oninput = zeichne; nurAktive.onchange = zeichne; zeichne();
}

// ---- Mannschaftsmeldung ----
${LOGIK}
const M = { runde: 'vorrunde', daten: null, entwurf: null, klasse: null, hinweis: '' };
const schluessel = (s) => s.name + '|' + (s.jahrgang || '');
function qttrZumStichtag(name, runde) {
  const q = M.daten.qttr; if (!q) return { qttr: null };
  const sp = q.spieler.find(s => s.name === name); if (!sp) return { qttr: null };
  const jahr = (M.daten.saison || '').slice(0, 4);
  const tag = runde === 'rueckrunde' ? jahr + '-12-11' : jahr + '-05-11';
  if (sp.werte[tag]) return { ...sp.werte[tag], stichtag: tag };
  const neuester = q.stichtage.find(t => sp.werte[t]);
  return neuester ? { ...sp.werte[neuester], stichtag: neuester, vorlaeufig: true } : { qttr: null };
}
function ausgangsstand() {
  const d = M.daten;
  if (d.clicktt) return { gruppen: kopieTief(d.clicktt), quelle: 'click-TT-Meldung ' + (M.runde === 'rueckrunde' ? 'Rückrunde' : 'Vorrunde') };
  if (M.runde === 'rueckrunde' && d.vorrunde) {
    let vorlaeufig = false;
    const gruppen = kopieTief(d.vorrunde);
    for (const g of gruppen) for (const t of g.mannschaften) for (const s of t.spieler) {
      const w = qttrZumStichtag(s.name, 'rueckrunde'); if (w.vorlaeufig) vorlaeufig = true;
      s.qttr = w.qttr; s.wenigEinsaetze = !!w.wenigEinsaetze;
    }
    return { gruppen, quelle: 'Vorrunden-Meldung mit Q-TTR ' + (vorlaeufig ? 'vom neuesten Stichtag (11.12. noch nicht verfügbar, vorläufig)' : 'vom 11.12.') };
  }
  return null;
}
const kopieTief = (x) => JSON.parse(JSON.stringify(x));
async function ladeMeldung(runde) {
  M.runde = runde;
  M.daten = await fetch('/api/meldung?runde=' + runde).then(r => r.json());
  geladen.meldung = true;
  const basis = ausgangsstand();
  M.basis = basis ? basis.gruppen : null;
  M.quelle = basis ? basis.quelle : '';
  M.entwurf = M.daten.plan ? kopieTief(M.daten.plan.gruppen) : (basis ? kopieTief(basis.gruppen) : null);
  M.klasse = M.entwurf && M.entwurf[0] ? M.entwurf[0].klasse : null;
  M.hinweis = ''; zeigeMeldung();
}
function zeigeMeldung() {
  const wurzel = document.getElementById('meldung'); wurzel.replaceChildren();
  const rundeSel = el('select', { 'aria-label': 'Runde' }, new Option('Vorrunde', 'vorrunde'), new Option('Rückrunde', 'rueckrunde'));
  rundeSel.value = M.runde; rundeSel.onchange = () => ladeMeldung(rundeSel.value);
  wurzel.append(el('div', { class: 'werkzeug' }, rundeSel));
  if (!M.entwurf) { wurzel.append(el('p', { class: 'meta', text: 'Für diese Runde liegt noch keine Meldung aus click-TT vor.' })); return; }
  // Altersklassen als gut sichtbare Schaltflächen (Erwachsene, Jugend 15, Jugend 19 …), jede mit eigener Nummerierung.
  const klassen = el('nav', { class: 'klassen', 'aria-label': 'Altersklasse' });
  for (const g of M.entwurf) {
    const anzahl = g.mannschaften.reduce((n, t) => n + t.spieler.length, 0);
    const b = el('button', { 'aria-pressed': String(g.klasse === M.klasse), text: g.klasse + ' (' + g.mannschaften.length + ' Mannsch., ' + anzahl + ' Sp.)' });
    b.onclick = () => { M.klasse = g.klasse; M.hinweis = ''; zeigeMeldung(); };
    klassen.append(b);
  }
  wurzel.append(klassen);
  const plan = M.daten.plan;
  wurzel.append(el('p', { class: 'meta', text: (plan ? 'Gespeicherter Entwurf vom ' + new Date(plan.geaendert).toLocaleString('de-DE') + '. ' : '') + 'Ausgangsbasis: ' + M.quelle + '.' }));
  const gruppe = M.entwurf.find(g => g.klasse === M.klasse);
  const basisGruppe = (M.basis || []).find(g => g.klasse === M.klasse);
  const basisPos = new Map();
  if (basisGruppe) basisGruppe.mannschaften.forEach((t, i) => t.spieler.forEach((s, p) => basisPos.set(schluessel(s), (i + 1) + '.' + (p + 1))));

  if (M.daten.darfBearbeiten) {
    const von = el('input', { class: 'pos', placeholder: '1.6', 'aria-label': 'von Position', inputmode: 'decimal' });
    const nach = el('input', { class: 'pos', placeholder: '2.2', 'aria-label': 'nach Position', inputmode: 'decimal' });
    const los = el('button', { class: 'klein', text: 'verschieben' });
    los.onclick = () => { try { const neu = verschiebe(gruppe, von.value, nach.value); gruppe.mannschaften = neu.mannschaften; M.hinweis = von.value + ' → ' + nach.value + ' verschoben.'; } catch (e) { M.hinweis = '⚠ ' + e.message; } zeigeMeldung(); };
    nach.onkeydown = (e) => { if (e.key === 'Enter') los.click(); };
    const entfPos = el('input', { class: 'pos', placeholder: '4.13', 'aria-label': 'Position entfernen', inputmode: 'decimal' });
    const entf = el('button', { class: 'klein', text: 'entfernen' });
    entf.onclick = () => { try { const p = lesePosition(entfPos.value); const t = gruppe.mannschaften[p.mannschaft - 1]; if (!t || !t.spieler[p.platz - 1]) throw new Error('Position ' + entfPos.value + ' ist nicht besetzt'); const [s] = t.spieler.splice(p.platz - 1, 1); M.hinweis = s.name + ' entfernt.'; } catch (e) { M.hinweis = '⚠ ' + e.message; } zeigeMeldung(); };
    const vorhanden = new Set(gruppe.mannschaften.flatMap(t => t.spieler.map(s => s.name)));
    const kandidaten = ((M.daten.qttr || {}).spieler || []).filter(s => !vorhanden.has(s.name) && s.berechtigung.length);
    const wer = el('select', { 'aria-label': 'Spieler hinzufügen' }, new Option('Spieler hinzufügen …', ''), ...kandidaten.map(s => new Option(s.name + ' (' + s.jahrgang + ', ' + (qttrZumStichtag(s.name, M.runde).qttr ?? '–') + ')', s.name)));
    const wohin = el('input', { class: 'pos', placeholder: '3.6', 'aria-label': 'an Position', inputmode: 'decimal' });
    const dazu = el('button', { class: 'klein', text: 'einfügen' });
    dazu.onclick = () => {
      try {
        const sp = kandidaten.find(s => s.name === wer.value); if (!sp) throw new Error('Bitte einen Spieler wählen');
        const p = lesePosition(wohin.value); const t = gruppe.mannschaften[p.mannschaft - 1];
        if (!t) { if (p.mannschaft !== gruppe.mannschaften.length + 1) throw new Error('Mannschaft ' + p.mannschaft + ' gibt es nicht'); }
        const ziel = t || { name: M.klasse + ' ' + p.mannschaft, spieler: [] }; if (!t) gruppe.mannschaften.push(ziel);
        if (p.platz < 1 || p.platz > ziel.spieler.length + 1) throw new Error('Position höchstens ' + p.mannschaft + '.' + (ziel.spieler.length + 1));
        const w = qttrZumStichtag(sp.name, M.runde);
        ziel.spieler.splice(p.platz - 1, 0, { name: sp.name, jahrgang: sp.jahrgang, qttr: w.qttr, wenigEinsaetze: !!w.wenigEinsaetze, vermerke: [], neu: true });
        M.hinweis = sp.name + ' auf ' + wohin.value + ' eingefügt.';
      } catch (e) { M.hinweis = '⚠ ' + e.message; }
      zeigeMeldung();
    };
    wurzel.append(el('div', { class: 'werkzeug' }, von, el('span', { text: '→' }), nach, los),
      el('div', { class: 'werkzeug' }, entfPos, entf),
      el('div', { class: 'werkzeug' }, wer, el('span', { text: 'auf' }), wohin, dazu));
  }
  if (M.hinweis) wurzel.append(el('p', { class: M.hinweis.startsWith('⚠') ? 'fehler' : 'meta', text: M.hinweis }));

  const verstoesse = pruefe(gruppe);
  wurzel.append(verstoesse.length
    ? el('div', {}, el('p', { class: 'warn', text: verstoesse.length + ' Hinweis(e) zur Reihenfolge (Toleranz ' + TOLERANZ.innerhalb + ' innerhalb, ' + TOLERANZ.uebergreifend + ' mannschaftsübergreifend):' }), el('ul', { class: 'warnliste' }, ...verstoesse.map(v => el('li', { class: 'warn', text: v.text }))))
    : el('p', { class: 'ok', text: 'Reihenfolge nach Q-TTR in Ordnung.' }));

  gruppe.mannschaften.forEach((t, i) => {
    const box = el('section', { class: 'team' }, el('h3', { text: t.name + ' (' + t.spieler.length + ')' }));
    t.spieler.forEach((s, p) => {
      const pos = (i + 1) + '.' + (p + 1);
      const alt = basisPos.get(schluessel(s));
      const anders = alt !== pos;
      box.append(el('div', { class: 'zeile' + (anders ? ' neu' : '') },
        el('span', { class: 'p', text: pos }),
        el('span', { class: 'zahl', text: s.qttr == null ? '–' : s.qttr + (s.wenigEinsaetze ? '*' : '') }),
        el('span', { text: s.name }),
        el('span', { class: 'verm', text: [...(s.vermerke || []), anders ? (alt ? 'vorher ' + alt : 'neu') : ''].filter(Boolean).join(', ') })));
    });
    wurzel.append(box);
  });

  if (M.daten.darfBearbeiten) {
    const speichern = el('button', { class: 'haupt', text: 'Entwurf speichern' });
    const zurueck = el('button', { class: 'klein', text: 'auf click-TT-Stand zurücksetzen' });
    const drucken = el('button', { class: 'klein', text: 'drucken / PDF' });
    const status = el('div', { class: 'meta' });
    speichern.onclick = async () => {
      status.textContent = 'Speichere …';
      const r = await fetch('/api/meldung?runde=' + M.runde, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gruppen: M.entwurf }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { M.daten.plan = j; status.textContent = 'Gespeichert.'; } else status.textContent = 'Nicht gespeichert: ' + (j.error || r.status);
    };
    zurueck.onclick = async () => {
      await fetch('/api/meldung?runde=' + M.runde, { method: 'DELETE' });
      M.daten.plan = null; M.entwurf = M.basis ? kopieTief(M.basis) : null; M.hinweis = 'Auf click-TT-Stand zurückgesetzt.'; zeigeMeldung();
    };
    drucken.onclick = () => window.print();
    wurzel.append(el('div', { class: 'werkzeug' }, speichern, zurueck, drucken), status);
  }
}

(async () => {
  const me = await fetch('/api/me').then(r => r.ok ? r.json() : null);
  if (!me) { document.getElementById('wer').textContent = 'Kein Zugriff. Bitte beim Verein freischalten lassen.'; return; }
  document.getElementById('wer').textContent = me.email + (me.role !== 'captain' ? ' · alle Mannschaften' : '');
  for (const b of document.querySelectorAll('#tabs button')) {
    if (b.dataset.tab === 'meldung' && me.role !== 'captain') b.hidden = false;
    if (b.dataset.tab === 'stammdaten' && me.role === 'admin') b.hidden = false;
    b.onclick = () => tab(b.dataset.tab);
  }
  daten = await fetch('/api/pins').then(r => r.json());
  const sel = document.getElementById('team');
  for (const t of Object.keys(daten).sort()) sel.append(new Option(t, t));
  sel.onchange = zeige; zeige();
})();
</script></body></html>`;
