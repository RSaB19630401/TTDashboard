// Mobile Oberfläche für Spielcodes und PINs. Daten kommen per /api/pins (nur eigene Mannschaften).
import { LOGO } from './logo.js';
import { TOLERANZ, lesePosition, kopie, verschiebe, spielstaerke, ohneWert, pruefe } from './meldung.js';
import { mannschaftsName, istPokal, ligaAnzeige, mannschaftsRang, namenMarkieren, einsatzMatrix } from './spiele.js';
import { PLAETZE, turniereGruppieren, berichtText } from './turniere.js';
import { ERFOLG_ARTEN, ERGEBNIS_PFLICHT, saisonVon, erfolgeGruppieren, erfolgeText, erfolgAusTurnier } from './erfolge.js';
import { KATEGORIEN, FAEHIGKEITEN, youtubeInfo, videosSortieren } from './videos.js';

// Meldungslogik wird unverändert in die Seite übernommen (eine Quelle für Server-Tests und Browser).
// Wrangler bündelt mit keepNames: esbuild setzt dann __name(...) in die Funktionen, die per toString() in die Seite wandern.
// Im Browser gibt es __name nicht, deshalb hier ein Ersatz (sonst bricht z. B. die Einsatzübersicht still ab).
const LOGIK = `var __name = (f) => f;
const TOLERANZ = ${JSON.stringify(TOLERANZ)};
${lesePosition.toString()}
const kopie = ${kopie.toString()};
${verschiebe.toString()}
${spielstaerke.toString()}
${ohneWert.toString()}
${pruefe.toString()}
${mannschaftsName.toString()}
${istPokal.toString()}
${ligaAnzeige.toString()}
${mannschaftsRang.toString()}
${namenMarkieren.toString()}
${einsatzMatrix.toString()}
const PLAETZE = ${JSON.stringify(PLAETZE)};
${turniereGruppieren.toString()}
${berichtText.toString()}
const ERFOLG_ARTEN = ${JSON.stringify(ERFOLG_ARTEN)};
const ERGEBNIS_PFLICHT = ${JSON.stringify(ERGEBNIS_PFLICHT)};
${saisonVon.toString()}
${erfolgeGruppieren.toString()}
${erfolgeText.toString()}
${erfolgAusTurnier.toString()}
const KATEGORIEN = ${JSON.stringify(KATEGORIEN)};
const FAEHIGKEITEN = ${JSON.stringify(FAEHIGKEITEN)};
${youtubeInfo.toString()}
${videosSortieren.toString()}`;

export const HTML = `<!doctype html>
<html lang="de"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TV Brühl Tischtennis</title>
<meta name="theme-color" content="#344A98"><meta name="color-scheme" content="light">
<meta name="robots" content="noindex">
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="icon" type="image/png" href="/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="TVB Tischtennis">
<style>
:root{--blau:#344A98;--blau-hell:#4E6FE5;--bg:#fff;--flaeche:#fff;--fg:#333;--muted:#666;--line:#e4e6ee;--accent:#344A98;--card:#fff;--kopf:#fff;--auf-blau:#fff}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;font:16px/1.45 "Open Sans",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--fg)}
header{padding:10px 16px 0;position:sticky;top:0;z-index:5;background:var(--kopf);box-shadow:0 0 38px rgba(0,0,0,.1)}
.marke{display:flex;align-items:center;gap:12px;max-width:900px;margin:auto}.marke>svg{width:56px;height:auto;flex:none}
#aktualisieren{margin-left:auto;flex:none;width:40px;height:40px;border:0;border-radius:50%;background:var(--blau);color:#fff;display:grid;place-items:center;cursor:pointer}
span.spieler{color:var(--blau);font-weight:600}#aktualisieren:hover{background:var(--blau-hell)}#aktualisieren:disabled{opacity:.7}#aktualisieren[hidden]{display:none}#aktualisieren.dreht svg{animation:dreh 1s linear infinite}
@keyframes dreh{to{transform:rotate(360deg)}}#abrufstatus{max-width:900px;margin:4px auto 0}
h1{font:600 18px/1.2 Roboto,"Open Sans",system-ui,sans-serif;margin:0;color:var(--accent)}
h3,.team h3,.stamm h3{font-family:Roboto,"Open Sans",system-ui,sans-serif;font-weight:600;color:var(--accent)}
main{padding:12px 16px 32px;max-width:900px;width:100%;margin:0 auto}
.kopfinhalt{max-width:900px;margin:auto}
footer{border-top:1px solid var(--line);margin-top:auto;padding:12px 16px;color:var(--muted);font-size:13px;text-align:center}
footer::after{content:"";display:block;height:6px;background:var(--blau);margin:12px -16px -12px}
.meta{color:var(--muted);font-size:14px}select{font:inherit;padding:7px;margin-top:8px;width:100%;max-width:320px;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.spiel{background:var(--card);border-radius:18px;padding:12px 16px;margin:12px 0;border:1px solid var(--line)}
.spiel>div:nth-child(2){font:600 17px/1.3 Roboto,"Open Sans",system-ui,sans-serif;color:var(--fg)}
.spiel.vorbei{opacity:.55}.werte{display:flex;gap:16px;flex-wrap:wrap;margin-top:6px}
.wert{font-family:ui-monospace,monospace;font-size:18px}.wert small{display:block;font-family:system-ui;font-size:12px;color:var(--muted)}
button.zeigen{font:500 14px "Open Sans",system-ui,sans-serif;border:0;background:var(--blau);color:#fff;border-radius:5px;padding:4px 12px}
button.zeigen:hover{background:var(--blau-hell)}
a{color:var(--blau);text-decoration:underline}a:hover{color:var(--blau-hell)}
nav{margin-top:8px;display:flex;gap:4px}
#tabs{gap:0;margin-top:6px;overflow-x:auto;flex-wrap:nowrap}
#tabs button{font:600 14px Roboto,"Open Sans",system-ui,sans-serif;padding:10px 9px;border:0;border-bottom:3px solid transparent;background:transparent;color:var(--muted);white-space:nowrap}
#tabs button:hover{color:var(--accent)}#tabs button[aria-pressed=true]{color:var(--accent);border-bottom-color:var(--accent)}
.stamm{background:var(--card);border-radius:18px;padding:12px 16px;margin:12px 0;border:1px solid var(--line)}
.stamm h3{margin:0 0 6px;font-size:16px}.person{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.person select{margin-top:0;width:auto;flex:0 0 auto}.person input{font:inherit;font-size:15px;padding:5px;flex:1 1 140px;min-width:0;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.klein{font:500 14px "Open Sans",system-ui,sans-serif;padding:5px 12px;border:0;border-radius:5px;background:var(--blau);color:#fff}
.klein:hover{background:var(--blau-hell)}
.haupt{font:500 16px "Open Sans",system-ui,sans-serif;padding:9px 18px;border:0;border-radius:5px;background:var(--blau);color:#fff;margin-top:8px}
.haupt:hover{background:var(--blau-hell)}
#hinweis{margin-top:8px}.fehler{color:#c62828}
nav.klassen{margin:4px 0 8px;flex-wrap:wrap;gap:6px}nav.klassen button{font:500 14px "Open Sans",system-ui,sans-serif;padding:6px 12px;border:2px solid var(--blau);border-radius:5px;background:var(--blau);color:#fff;opacity:.75}
nav.klassen button[aria-pressed=true]{opacity:1;box-shadow:0 0 0 2px #fff inset}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:4px 6px;border-bottom:1px solid var(--line)}
table{background:var(--card);border-radius:18px;overflow:hidden;border:1px solid var(--line)}
th{font:600 13px Roboto,system-ui,sans-serif;color:#fff;background:var(--blau);position:sticky;top:0}td.zahl,th.zahl{text-align:right;font-variant-numeric:tabular-nums}
.werkzeug{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}.werkzeug input,.werkzeug select{font:inherit;font-size:15px;padding:6px;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.werkzeug input.pos{width:4.5em}.team{background:var(--card);border-radius:18px;padding:10px 14px;margin:12px 0;border:1px solid var(--line)}.team h3{margin:0 0 4px;font-size:16px}
.zeile{display:grid;grid-template-columns:3em 3.6em 1fr auto;gap:6px;padding:3px 0;border-bottom:1px solid var(--line)}.zeile:last-child{border-bottom:0}
.zeile .p{color:var(--muted)}.zeile.neu{background:color-mix(in srgb,var(--accent) 12%,transparent)}.verm{font-size:12px;color:var(--muted)}
.filter{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}.filter select{margin-top:0;width:auto}
button.meine{font:500 14px "Open Sans",system-ui,sans-serif;padding:6px 12px;border:2px solid var(--blau);border-radius:5px;background:#fff;color:var(--blau)}button.meine[aria-pressed=true]{background:var(--blau);color:#fff}
.umschalter{display:flex;gap:0}.umschalter button{font:500 14px "Open Sans",system-ui,sans-serif;padding:6px 12px;border:2px solid var(--blau);background:#fff;color:var(--blau)}
.umschalter button:first-child{border-radius:5px 0 0 5px}.umschalter button:last-child{border-radius:0 5px 5px 0}.umschalter button[aria-pressed=true]{background:var(--blau);color:#fff}
.erg{float:right;font:600 20px Roboto,system-ui,sans-serif;color:var(--fg)}.erg.sieg{color:#2e7d32}.erg.nied{color:#c62828}
.links{display:flex;gap:14px;flex-wrap:wrap;margin-top:6px;font-size:14px}.marke-v{font-size:12px;color:#b26a00}.marke-p{font:600 12px "Open Sans",system-ui,sans-serif;padding:2px 8px;border-radius:10px;background:#f5d76e;color:#4a3b00;margin-right:6px}
details.bericht{margin-top:8px}details.bericht summary{cursor:pointer;color:var(--blau);font-weight:600}
.bericht table{font-size:13px;margin-top:6px}.bericht td small{color:var(--muted)}
tr.wir td{font-weight:700;background:color-mix(in srgb,var(--blau) 8%,transparent)}
.matrix{overflow:auto;max-height:75vh;border-radius:18px;border:1px solid var(--line)}.matrix{display:inline-block;max-width:100%}.matrix table{border-collapse:separate;border-spacing:0;min-width:0;width:auto}.matrix td.z{min-width:34px}.matrix th.dreh{vertical-align:bottom;padding:8px 4px;min-width:34px}.matrix th.dreh span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;display:inline-block}.matrix th.dreh.ersatz{background:#7d88b3}.matrix th.dreh small{font-weight:400}.matrix .fest{position:sticky;left:0;z-index:2;background:#fff;white-space:nowrap}.matrix thead th.fest{z-index:3;background:var(--blau)}.matrix td.z{text-align:center;white-space:nowrap}.matrix td.z.g{color:#2e7d32;font-weight:600}.matrix td.z.v{color:#c62828}.matrix tr.summe td{font-weight:700;border-top:2px solid var(--blau)}.matrix h4{margin:0}.scroll{overflow-x:auto;border-radius:18px}.scroll table{min-width:100%}td.rang{white-space:nowrap}
.erzaehlung{margin-top:14px;padding-top:10px;border-top:1px solid var(--line)}.erzaehlung h4{margin:0 0 4px;font:600 14px Roboto,system-ui,sans-serif;color:var(--muted)}.erzaehlung .titel{font:600 17px Roboto,system-ui,sans-serif;color:var(--blau);margin:4px 0}
.abo{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:10px 16px;margin:12px 0;font-size:14px}
.banner{margin:6px 0 0;padding:5px 10px;border-radius:5px;border:1px solid #f0c36d;background:#fff8e1;color:#6d4c00;font-size:13px}.banner code{font-size:13px;background:#fff;padding:1px 4px;border-radius:3px}
.warn{color:#b26a00}.warnliste{margin:8px 0;padding-left:18px}.ok{color:#2e7d32}
.turnier .tkopf{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.marke-i,.marke-e{font:600 12px "Open Sans",system-ui,sans-serif;padding:2px 8px;border-radius:10px;background:#e8ecf8;color:var(--blau)}.marke-e{background:#fff3e0;color:#b26a00}
.platz{display:grid;grid-template-columns:2.6em 1fr auto;gap:8px;padding:5px 0;border-bottom:1px solid var(--line);align-items:center}.platz:last-child{border-bottom:0}
.medaille{font:700 13px Roboto,system-ui,sans-serif;text-align:center;border-radius:50%;width:2.4em;height:2.4em;display:grid;place-items:center;background:#eee}.m1{background:#f5d76e}.m2{background:#d7dbe0}.m3{background:#e3b38a}
.klasse{font-size:13px;color:var(--muted)}button.stift{border:0;background:none;color:var(--blau);font-size:16px;cursor:pointer;padding:4px 8px}
.formular .feld{display:block;font-size:13px;color:var(--muted);margin-top:10px}.formular input,.formular select{font:inherit;font-size:15px;padding:7px;width:100%;max-width:none;margin-top:3px;border:1px solid var(--line);border-radius:5px;background:var(--flaeche);color:var(--fg)}
.formular .umschalter{margin-top:3px}.formular .feld[hidden],.formular input[hidden],button[hidden]{display:none}.zwei{display:grid;grid-template-columns:1fr 1fr;gap:10px}
button.umrand{background:#fff;color:var(--blau);border:2px solid var(--blau)}button.umrand:hover{background:#eef1fb;color:var(--blau)}button.loeschen{background:#c62828}button:disabled{opacity:.5}
.filter input[type=search]{font:inherit;font-size:15px;padding:8px 10px;border:1px solid var(--line);border-radius:5px;flex:1 1 160px;min-width:0}.video{padding:14px 16px}.video h3{margin:0}.vkopf{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.spieler-rahmen{position:relative;width:100%;aspect-ratio:16/9;margin-top:10px;border-radius:12px;overflow:hidden;background:#000}.spieler-rahmen iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.schlagworte{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.schlagwort{font:600 12px "Open Sans",system-ui,sans-serif;padding:2px 8px;border-radius:10px;background:#e8ecf8;color:var(--blau)}.vknoepfe{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}.vknoepfe a{font-size:14px}
.formular textarea{font:inherit;font-size:15px;padding:7px;width:100%;margin-top:3px;border:1px solid var(--line);border-radius:5px;min-height:60px}.wahl{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.wahl button{font-size:13px;padding:4px 10px;border-radius:14px;border:1px solid var(--blau);background:#fff;color:var(--blau)}.wahl button[aria-pressed=true]{background:var(--blau);color:#fff}
.erfolg{display:grid;grid-template-columns:1fr auto;gap:8px;padding:9px 0;border-bottom:1px solid var(--line);align-items:start}.erfolg:last-child{border-bottom:0}.erfolg .kopfz{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}.erfolg p{margin:4px 0 0;font-size:14px}
button.stern{border:0;background:none;color:var(--blau);font:500 13px "Open Sans",system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:4px 0}.rechts{display:flex;align-items:center;gap:4px}
@media print{header nav,header select,nav.klassen,.werkzeug,button{display:none!important}body{background:#fff;color:#000}.team{break-inside:avoid;background:#fff;border:1px solid #ccc}}
</style></head><body>
<header><div class="kopfinhalt"><div class="marke">${LOGO}<div><h1>Tischtennis · TV Brühl 1912</h1><div class="meta" id="wer">Lade …</div></div><button id="aktualisieren" type="button" title="Aus click-TT aktualisieren" aria-label="Aus click-TT aktualisieren" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg></button></div>
<div id="abrufstatus" class="meta" hidden></div>
<div id="ttrhinweis" class="banner" role="status" hidden></div>
<nav id="tabs"><button data-tab="spiele" aria-pressed="true">Spiele</button><button data-tab="tabellen" aria-pressed="false">Tabellen</button><button data-tab="bilanzen" aria-pressed="false">Bilanzen</button><button data-tab="liste" aria-pressed="false">Spielcodes</button><button data-tab="qttr" aria-pressed="false">TTR</button><button data-tab="erfolge" aria-pressed="false">Erfolge</button><button data-tab="training" aria-pressed="false">Training</button><button data-tab="meldung" aria-pressed="false" hidden>Meldung</button><button data-tab="stammdaten" aria-pressed="false" hidden>Stammdaten</button></nav>
<select id="team" aria-label="Mannschaft" hidden></select></div></header>
<main id="spiele"></main>
<main id="tabellen" hidden></main>
<main id="bilanzen" hidden></main>
<main id="liste" hidden></main>
<main id="stammdaten" hidden></main>
<main id="qttr" hidden></main>
<main id="meldung" hidden></main>
<main id="erfolge" hidden></main>
<main id="training" hidden></main>
<footer>TV Brühl 1912 e.V. · Abteilung Tischtennis · nur für den internen Gebrauch</footer>
<script>
const heute = new Date(); heute.setHours(0,0,0,0);
const datum = (s) => { const [d,m,y] = s.split('.'); return new Date(+y, m-1, +d); };
let daten = {};
function zeige() {
  const sel = document.getElementById('team');
  const liste = document.getElementById('liste');
  liste.replaceChildren();
  const k = meinKnopf(zeige); if (k) liste.append(el('div', { class: 'filter' }, k));
  if (PINSTAND) {
    const t = new Date(PINSTAND), alt = Date.now() - t > 2 * 864e5;
    liste.append(el('p', { class: 'meta' + (alt ? ' warn' : ''), text: 'Stand der Spielcodes und PINs: ' + t.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) + (alt ? ' – älter als 2 Tage, bitte vor dem Spiel mit click-TT abgleichen' : '') }));
  }
  sel.disabled = S.team === '#M';
  const auswahl = S.team === '#M' ? MEINE.filter(t => daten[t]) : [sel.value];
  for (const team of auswahl) {
  if (auswahl.length > 1) liste.append(el('h3', { text: teamLabel(team) }));
  for (const s of (daten[team] || []).sort((a,b) => datum(a.datum) - datum(b.datum))) {
    const el = document.createElement('div');
    el.className = 'spiel' + (datum(s.datum) < heute ? ' vorbei' : '');
    const kopf = document.createElement('div'); kopf.className = 'meta';
    kopf.textContent = s.datum + ' ' + s.zeit + (s.halle ? ' · Halle ' + s.halle : '');
    if (istPokal(s)) kopf.prepend(pokalMarke());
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
  }
  if (!liste.querySelector('.spiel')) liste.append(document.createTextNode('Keine Spiele vorhanden.'));
}
let stamm = null;
const feld = (wert, platz, typ) => { const i = document.createElement('input'); i.value = wert || ''; i.placeholder = platz; if (typ) i.type = typ; i.autocomplete = 'off'; return i; };
const ROLLEN_TEXT = { admin: 'Admin', mannschaftsfuehrer: 'Mannschaftsführer', spieler: 'Spieler' };
function personZeile(box, p, mitRolle) {
  const z = document.createElement('div'); z.className = 'person';
  const n = feld(p.name, 'Name'); const e = feld(p.email, 'E-Mail', 'email');
  const x = document.createElement('button'); x.className = 'klein'; x.textContent = 'entfernen'; x.onclick = () => z.remove();
  if (mitRolle) {
    const r = el('select', { class: 'rolle', 'aria-label': 'Rolle' }, ...Object.entries(ROLLEN_TEXT).map(([k, t]) => new Option(t, k)));
    r.value = p.rolle || 'spieler';
    // Zuordnung zur click-TT-Meldung für „Meine Mannschaft“: automatisch über den Namen oder fest gewählt.
    const namen = (stamm && stamm.spielerNamen) || [];
    const sp = el('select', { class: 'spieler', 'aria-label': 'Spieler in click-TT' }, new Option('Spieler in click-TT: automatisch', ''), ...namen.map(x => new Option(x, x)));
    if (p.spieler && !namen.includes(p.spieler)) sp.append(new Option(p.spieler, p.spieler));
    sp.value = p.spieler || '';
    const teams = p.email && stamm && stamm.zuordnung ? stamm.zuordnung[p.email] : null;
    const info = el('div', { class: 'verm' + (teams && !teams.length ? ' warn' : ''), style: 'flex-basis:100%', text: teams ? (teams.length ? 'Mannschaft(en): ' + teams.map(teamLabel).join(', ') : 'In keiner Meldung gefunden – bitte „Spieler in click-TT“ wählen') : '' });
    z.append(n, e, r, sp, x, info);
  } else z.append(n, e, x);
  box.append(z);
}
function zeigeStamm() {
  const wurzel = document.getElementById('stammdaten'); wurzel.replaceChildren();
  const info = document.createElement('p'); info.className = 'meta';
  info.textContent = 'Wer hier eingetragen ist, kann sich mit seiner E-Mail-Adresse anmelden und sieht alle Bereiche, auch Spielcodes, PINs und die veröffentlichte Meldung. Nur Admins können Stammdaten und Meldung ändern. Änderungen wirken sofort und werden protokolliert.';
  wurzel.append(info);
  const ka = document.createElement('section'); ka.className = 'stamm'; ka.dataset.mitglieder = '1';
  const ha = document.createElement('h3'); ha.textContent = 'Mitglieder (' + (stamm.mitglieder || []).length + ')';
  const ia = document.createElement('div'); ia.className = 'meta'; ia.textContent = 'Mannschaftsführer und Spieler haben derzeit dieselben Rechte.';
  const boxA = document.createElement('div');
  // Sortiert nach Vorname, dann Nachname (Name steht als „Vorname Nachname“ in der Liste; Ralf 2026-12-09).
  for (const p of [...(stamm.mitglieder || [])].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'de', { sensitivity: 'base' }))) personZeile(boxA, p, true);
  const plusA = document.createElement('button'); plusA.className = 'klein'; plusA.textContent = '+ Mitglied';
  plusA.onclick = () => personZeile(boxA, {}, true);
  const speichernOben = document.createElement('button'); speichernOben.className = 'klein'; speichernOben.textContent = 'Speichern';
  speichernOben.onclick = () => speichern.click();
  const hinweisOben = document.createElement('span'); hinweisOben.id = 'hinweisOben'; hinweisOben.className = 'meta'; hinweisOben.style.marginLeft = '8px';
  ka.append(ha, ia, boxA, el('div', { class: 'werkzeug' }, plusA, speichernOben, hinweisOben)); wurzel.append(ka);
  wurzel.append(el('p', { class: 'meta', text: 'Mannschaftsführer je Mannschaft (Zuordnung für spätere Funktionen; eingetragene Personen erhalten ebenfalls Zugang):' }));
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
    const personen = (k) => [...k.querySelectorAll('.person')].map(z => { const [n, e] = z.querySelectorAll('input'); const r = z.querySelector('select.rolle'); const sp = z.querySelector('select.spieler'); return { name: n.value, email: e.value, ...(r ? { rolle: r.value } : {}), ...(sp && sp.value ? { spieler: sp.value } : {}) }; })
      .filter(f => f.name.trim() || f.email.trim());
    const mannschaften = [...wurzel.querySelectorAll('section.stamm[data-team]')].map(k => ({ team: k.dataset.team, fuehrer: personen(k) }));
    const mitglieder = personen(wurzel.querySelector('section.stamm[data-mitglieder]'));
    const zeigeHinweis = (t, k) => { for (const h of [hinweis, hinweisOben]) { h.className = k || 'meta'; h.textContent = t; } };
    zeigeHinweis('Speichere …');
    const r = await fetch('/api/stammdaten', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mitglieder, mannschaften }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { zeigeHinweis('Nicht gespeichert: ' + (j.error || r.status), 'fehler'); return; }
    stamm = await fetch('/api/stammdaten').then(x => x.json()); zeigeStamm(); for (const id of ['hinweis', 'hinweisOben']) document.getElementById(id).textContent = 'Gespeichert.';
  };
  wurzel.append(speichern, hinweis);
}
const BEREICHE = ['spiele', 'tabellen', 'bilanzen', 'liste', 'stammdaten', 'qttr', 'meldung', 'erfolge', 'training'];
const geladen = {};
async function tab(name) {
  for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-pressed', b.dataset.tab === name);
  for (const id of BEREICHE) document.getElementById(id).hidden = id !== name;
  document.getElementById('team').hidden = name !== 'liste';
  if (name === 'stammdaten') { if (!stamm) stamm = await fetch('/api/stammdaten').then(r => r.json()); zeigeStamm(); }
  if (['spiele', 'tabellen', 'bilanzen'].includes(name)) { await ladeSpiele(); ({ spiele: zeigeSpiele, tabellen: zeigeTabellen, bilanzen: zeigeBilanzen })[name](); }
  if (name === 'bilanzen' && !geladen.qttr) { geladen.qttr = await fetch('/api/qttr').then(r => r.json()); zeigeBilanzen(); }
  if (name === 'qttr') { if (!geladen.qttr) geladen.qttr = await fetch('/api/qttr').then(r => r.json()); await ladeSpiele(); zeigeQttr(); }
  if (name === 'meldung' && !geladen.meldung) { await ladeMeldung('vorrunde'); }
  if (name === 'erfolge') zeigeErfolge();
  if (name === 'training') zeigeTraining();
}
const el = (tag, attrs = {}, ...kinder) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); } e.append(...kinder); return e; };
const datumDE = (iso) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(2, 4) : '';
const wertText = (w) => w ? w.qttr + (w.wenigEinsaetze ? '*' : '') : '–';

// Umschalter: TTR aktuell (myTischtennis Premium, PC-Sync), Q-TTR aktuell (öffentliche myTT-Rangliste)
// und Q-TTR zu den Stichtagen (click-TT, maßgeblich für die Mannschaftsmeldung).
let qttrSicht = null;
function zeigeQttr() {
  const d = geladen.qttr, wurzel = document.getElementById('qttr'); wurzel.replaceChildren();
  const akt = S.daten && S.daten.qttrAktuell;
  const sichten = [];
  if (d.ttr && d.ttr.spieler.length) sichten.push(['ttr', 'TTR aktuell']);
  if (akt && akt.spieler.length) sichten.push(['aktuell', 'Q-TTR aktuell']);
  sichten.push(['stichtag', 'Stichtage (Meldung)']);
  if (!sichten.some(x => x[0] === qttrSicht)) qttrSicht = sichten[0][0];
  if (sichten.length > 1) {
    const u = el('div', { class: 'umschalter', role: 'group', 'aria-label': 'Ansicht' });
    for (const [k, t] of sichten) { const b = el('button', { 'aria-pressed': String(qttrSicht === k), text: t }); b.onclick = () => { qttrSicht = k; zeigeQttr(); }; u.append(b); }
    wurzel.append(el('div', { class: 'filter' }, u));
  }
  if (qttrSicht === 'ttr' && ttrProblem()) wurzel.append(el('p', { class: 'meta warn', text: '⚠ ' + ttrProblem() + ' Die Werte werden wieder aktuell, sobald die Anmeldung am PC erneuert ist.' }));
  else if (qttrSicht === 'ttr' && Date.now() - new Date(d.ttr.stand) > 8 * 864e5) wurzel.append(el('p', { class: 'meta warn', text: '⚠ Die TTR-Werte sind älter als eine Woche (Stand ' + tagDE(d.ttr.stand) + ').' }));
  if (qttrSicht === 'ttr') { zeigeWertListe(wurzel, d.ttr, 'ttr', 'TTR', 'Tagesaktueller TTR aus myTischtennis (Premium), abgerufen am ', d); return; }
  if (qttrSicht === 'aktuell') { zeigeWertListe(wurzel, akt, 'qttr', 'Q-TTR', 'Aktueller Q-TTR aus der öffentlichen Vereinsrangliste von myTischtennis, abgerufen am ', d); return; }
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

function zeigeWertListe(wurzel, akt, feld, titel, einleitung, d) {
  const filter = el('input', { type: 'search', placeholder: 'Name suchen', 'aria-label': 'Name suchen' });
  wurzel.append(el('p', { class: 'meta', text: einleitung + new Date(akt.stand).toLocaleDateString('de-DE') + '. ± = Veränderung zum letzten Q-TTR-Stichtag aus click-TT. Für die Mannschaftsmeldung zählt weiterhin der Stichtagswert.' }), el('div', { class: 'werkzeug' }, filter));
  const alt = new Map(((d && d.spieler) || []).map(s => [s.name, s]));
  const letzter = ((d && d.stichtage) || [])[0];
  const t = el('table'); t.append(el('thead', {}, el('tr', {}, ...['Nr.', 'Name', titel, '±', 'D-Rang'].map((x, i) => el('th', { class: i === 1 ? '' : 'zahl', text: x })))));
  const tb = el('tbody'); t.append(tb); wurzel.append(el('div', { class: 'scroll' }, t));
  const zeichne = () => {
    const f = filter.value.trim().toLowerCase(); tb.replaceChildren();
    akt.spieler.forEach((s, i) => {
      if (f && !s.name.toLowerCase().includes(f)) return;
      const a = alt.get(s.name); const w = a && letzter && a.werte[letzter]; const diff = w ? s[feld] - w.qttr : null;
      tb.append(el('tr', {}, el('td', { class: 'zahl verm', text: String(i + 1) }), el('td', { text: s.name }), el('td', { class: 'zahl', text: String(s[feld]) }),
        el('td', { class: 'zahl ' + (diff > 0 ? 'ok' : diff < 0 ? 'fehler' : ''), text: diff == null ? '' : diff > 0 ? '+' + diff : String(diff) }), el('td', { class: 'zahl verm', text: s.dRang ? String(s.dRang) : '' })));
    });
  };
  filter.oninput = zeichne; zeichne();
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
  if (d.clicktt) {
    // Die Q-TTR im Meldungs-PDF können älter sein als der Stichtag der Runde: mit der Q-TTR-Liste abgleichen.
    const gruppen = kopieTief(d.clicktt); let neu = 0;
    for (const g of gruppen) for (const t of g.mannschaften) for (const s of t.spieler) {
      const w = qttrZumStichtag(s.name, M.runde); if (w.qttr == null || w.vorlaeufig) continue;
      if (s.qttr !== w.qttr) neu++;
      s.qttr = w.qttr; s.wenigEinsaetze = !!w.wenigEinsaetze;
    }
    const tag = M.runde === 'rueckrunde' ? '11.12.' : '11.05.';
    return { gruppen, quelle: 'click-TT-Meldung ' + (M.runde === 'rueckrunde' ? 'Rückrunde' : 'Vorrunde') + (neu ? ', ' + neu + ' Q-TTR auf den Stichtag ' + tag + ' aktualisiert' : '') };
  }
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
  // Gespeicherte Entwürfe tragen die Q-TTR vom Zeitpunkt des Speicherns: beim Laden auf den Stichtag der Runde aktualisieren.
  M.qttrAktualisiert = 0;
  if (M.daten.plan && M.entwurf) for (const g of M.entwurf) for (const t of g.mannschaften) for (const sp of t.spieler) {
    const w = qttrZumStichtag(sp.name, runde);
    if (w.qttr == null || (w.vorlaeufig && runde !== 'rueckrunde')) continue;
    if (sp.qttr !== w.qttr) M.qttrAktualisiert++;
    sp.qttr = w.qttr; sp.wenigEinsaetze = !!w.wenigEinsaetze;
  }
  M.klasse = M.entwurf && M.entwurf[0] ? M.entwurf[0].klasse : null;
  M.hinweis = M.qttrAktualisiert ? M.qttrAktualisiert + ' Q-TTR-Wert(e) im Entwurf auf den Stichtag der Runde aktualisiert' + (M.daten.darfBearbeiten ? ' (wird mit dem nächsten Speichern übernommen).' : '.') : '';
  zeigeMeldung();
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
  const zeit = (iso) => new Date(iso).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  const pub = M.daten.veroeffentlicht;
  if (M.daten.darfBearbeiten) {
    wurzel.append(el('p', { class: 'meta', text: (plan ? 'Gespeicherter Entwurf vom ' + zeit(plan.geaendert) + '. ' : '') + 'Ausgangsbasis: ' + M.quelle + '.' }),
      el('p', { class: pub ? 'ok' : 'meta', text: pub ? 'Für alle Mitglieder veröffentlicht am ' + zeit(pub.am) + '. Spätere Änderungen sehen Mitglieder erst nach erneutem Veröffentlichen.' : 'Nicht veröffentlicht: Mitglieder sehen nur die Meldung aus click-TT.' }));
  } else {
    wurzel.append(el('p', { class: 'meta', text: plan ? 'Geplante Meldung, veröffentlicht am ' + zeit(pub.am) + '. Markiert sind Änderungen gegenüber der ' + M.quelle + '.' : 'Stand: ' + M.quelle + '.' }));
  }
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
    // Fügt einen Spieler an einer Position ein; eine neue Mannschaft entsteht nur direkt hinter der letzten.
    const einfuegen = (posText, spieler) => {
      const p = lesePosition(posText); const t = gruppe.mannschaften[p.mannschaft - 1];
      if (!t && p.mannschaft !== gruppe.mannschaften.length + 1) throw new Error('Mannschaft ' + p.mannschaft + ' gibt es nicht');
      const laenge = t ? t.spieler.length : 0;
      if (p.platz < 1 || p.platz > laenge + 1) throw new Error('Position höchstens ' + p.mannschaft + '.' + (laenge + 1));
      const ziel = t || { name: M.klasse + ' ' + p.mannschaft, spieler: [] }; if (!t) gruppe.mannschaften.push(ziel);
      ziel.spieler.splice(p.platz - 1, 0, spieler);
    };
    dazu.onclick = () => {
      try {
        const sp = kandidaten.find(s => s.name === wer.value); if (!sp) throw new Error('Bitte einen Spieler wählen');
        const w = qttrZumStichtag(sp.name, M.runde);
        einfuegen(wohin.value, { name: sp.name, jahrgang: sp.jahrgang, qttr: w.qttr, wenigEinsaetze: !!w.wenigEinsaetze, vermerke: [], neu: true });
        M.hinweis = sp.name + ' auf ' + wohin.value + ' eingefügt.';
      } catch (e) { M.hinweis = '⚠ ' + e.message; }
      zeigeMeldung();
    };
    // Spieler ohne Q-TTR (z. B. Neuzugang, noch nicht in der Q-TTR-Liste): Name frei, Wert nur aus der Einstufung des Verbands.
    const zahlOderNull = (text) => { const t = String(text).trim(); if (!t) return null; const n = Number(t); if (!Number.isInteger(n) || n < 0 || n > 3500) throw new Error('„' + t + '“ ist kein gültiger TTR-Wert'); return n; };
    const neuName = el('input', { placeholder: 'Nachname, Vorname', 'aria-label': 'Name des Spielers ohne Q-TTR', style: 'flex:1;min-width:10em' });
    const neuJahr = el('input', { class: 'pos', placeholder: 'Jahrg.', 'aria-label': 'Jahrgang', inputmode: 'numeric' });
    const neuWert = el('input', { class: 'pos', placeholder: 'Einst.', 'aria-label': 'Einstufung durch den Verband (leer, solange sie fehlt)', inputmode: 'numeric' });
    const neuPos = el('input', { class: 'pos', placeholder: '4.7', 'aria-label': 'an Position', inputmode: 'decimal' });
    const neuLos = el('button', { class: 'klein', text: 'ohne Q-TTR einfügen' });
    neuLos.onclick = () => {
      try {
        const name = neuName.value.trim().replace(/\\s+/g, ' ');
        if (!/^[^,]+,\\s*\\S/.test(name)) throw new Error('Bitte den Namen als „Nachname, Vorname“ eingeben');
        if (gruppe.mannschaften.some(t => t.spieler.some(s => s.name === name))) throw new Error(name + ' steht bereits in der Meldung');
        const jahr = neuJahr.value.trim(); if (jahr && !/^(19|20)\\d\\d$/.test(jahr)) throw new Error('Jahrgang bitte vierstellig, z. B. 2011');
        const einstufung = zahlOderNull(neuWert.value);
        einfuegen(neuPos.value, { name, jahrgang: jahr ? Number(jahr) : null, qttr: null, einstufung, ohneQttr: true, vermerke: [], neu: true });
        M.hinweis = name + ' (ohne Q-TTR' + (einstufung != null ? ', Einstufung ' + einstufung : ', Einstufung durch den Verband steht aus') + ') auf ' + neuPos.value + ' eingefügt.';
      } catch (e) { M.hinweis = '⚠ ' + e.message; }
      zeigeMeldung();
    };
    // Einstufung nachtragen oder ändern, sobald der Verband sie mitteilt (nur für Spieler ohne Q-TTR).
    const einstPos = el('input', { class: 'pos', placeholder: '4.7', 'aria-label': 'Position des Spielers', inputmode: 'decimal' });
    const einstWert = el('input', { class: 'pos', placeholder: 'Wert', 'aria-label': 'Einstufung durch den Verband', inputmode: 'numeric' });
    const einstLos = el('button', { class: 'klein', text: 'Einstufung eintragen' });
    einstLos.onclick = () => {
      try {
        const p = lesePosition(einstPos.value); const t = gruppe.mannschaften[p.mannschaft - 1]; const s = t && t.spieler[p.platz - 1];
        if (!s) throw new Error('Position ' + einstPos.value + ' ist nicht besetzt');
        if (typeof s.qttr === 'number') throw new Error(s.name + ' hat einen Q-TTR (' + s.qttr + '), eine Einstufung ist nicht nötig');
        s.einstufung = zahlOderNull(einstWert.value);
        M.hinweis = s.einstufung == null ? 'Einstufung bei ' + s.name + ' entfernt.' : 'Einstufung ' + s.einstufung + ' bei ' + s.name + ' eingetragen.';
      } catch (e) { M.hinweis = '⚠ ' + e.message; }
      zeigeMeldung();
    };
    wurzel.append(el('div', { class: 'werkzeug' }, von, el('span', { text: '→' }), nach, los),
      el('div', { class: 'werkzeug' }, entfPos, entf),
      el('div', { class: 'werkzeug' }, wer, el('span', { text: 'auf' }), wohin, dazu),
      el('div', { class: 'werkzeug' }, neuName, neuJahr, neuWert, el('span', { text: 'auf' }), neuPos, neuLos),
      el('div', { class: 'werkzeug' }, einstPos, einstWert, einstLos));
  }
  if (M.hinweis) wurzel.append(el('p', { class: M.hinweis.startsWith('⚠') ? 'fehler' : 'meta', text: M.hinweis }));

  const verstoesse = pruefe(gruppe);
  wurzel.append(verstoesse.length
    ? el('div', {}, el('p', { class: 'warn', text: verstoesse.length + ' Hinweis(e) zur Reihenfolge (Toleranz ' + TOLERANZ.innerhalb + ' innerhalb, ' + TOLERANZ.uebergreifend + ' mannschaftsübergreifend):' }), el('ul', { class: 'warnliste' }, ...verstoesse.map(v => el('li', { class: 'warn', text: v.text }))))
    : el('p', { class: 'ok', text: 'Reihenfolge nach Q-TTR in Ordnung.' }));
  const offen = ohneWert(gruppe);
  if (offen.length) wurzel.append(el('p', { class: 'meta warn', text: 'Ohne Q-TTR und ohne Einstufung, deshalb nicht geprüft: ' + offen.map(o => o.name + ' (' + o.pos + ')').join(', ') + '. Die Einstufung nimmt der Verband vor.' }));

  gruppe.mannschaften.forEach((t, i) => {
    const box = el('section', { class: 'team' }, el('h3', { text: t.name + ' (' + t.spieler.length + ')' }));
    t.spieler.forEach((s, p) => {
      const pos = (i + 1) + '.' + (p + 1);
      const alt = basisPos.get(schluessel(s));
      const anders = alt !== pos;
      box.append(el('div', { class: 'zeile' + (anders ? ' neu' : '') },
        el('span', { class: 'p', text: pos }),
        el('span', { class: 'zahl', text: s.qttr != null ? s.qttr + (s.wenigEinsaetze ? '*' : '') : (s.einstufung != null ? s.einstufung + ' E' : '–') }),
        el('span', { text: s.name }),
        el('span', { class: 'verm', text: [...(s.vermerke || []), s.qttr == null ? (s.einstufung != null ? 'ohne Q-TTR, Einstufung Verband' : 'ohne Q-TTR, Einstufung offen') : '', anders ? (alt ? 'vorher ' + alt : 'neu') : ''].filter(Boolean).join(', ') })));
    });
    wurzel.append(box);
  });

  if (M.daten.darfBearbeiten) {
    const speichern = el('button', { class: 'haupt', text: 'Entwurf speichern' });
    const zurueck = el('button', { class: 'klein', text: 'auf click-TT-Stand zurücksetzen' });
    const drucken = el('button', { class: 'klein', text: 'drucken / PDF' });
    const veroeff = el('button', { class: 'klein', text: 'speichern und für alle veröffentlichen' });
    const zurueckziehen = el('button', { class: 'klein', text: 'Veröffentlichung zurückziehen' });
    zurueckziehen.hidden = !M.daten.veroeffentlicht;
    const status = el('div', { class: 'meta' });
    veroeff.onclick = async () => {
      status.textContent = 'Veröffentliche …';
      const r = await fetch('/api/meldung?runde=' + M.runde, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gruppen: M.entwurf }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { status.textContent = 'Nicht gespeichert: ' + (j.error || r.status); return; }
      M.daten.plan = j;
      const v = await fetch('/api/meldung/veroeffentlichen?runde=' + M.runde, { method: 'POST' });
      const vj = await v.json().catch(() => ({}));
      if (!v.ok) { status.textContent = 'Nicht veröffentlicht: ' + (vj.error || v.status); return; }
      M.daten.veroeffentlicht = { am: vj.veroeffentlicht }; M.hinweis = 'Für alle Mitglieder veröffentlicht.'; zeigeMeldung();
    };
    zurueckziehen.onclick = async () => {
      const v = await fetch('/api/meldung/veroeffentlichen?runde=' + M.runde, { method: 'DELETE' });
      if (v.ok) { M.daten.veroeffentlicht = null; M.hinweis = 'Veröffentlichung zurückgezogen. Mitglieder sehen wieder die Meldung aus click-TT.'; zeigeMeldung(); }
      else status.textContent = 'Zurückziehen fehlgeschlagen.';
    };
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
    wurzel.append(el('div', { class: 'werkzeug' }, speichern, veroeff, zurueckziehen, zurueck, drucken), status);
  }
}

// ---- Spiele, Tabellen, Bilanzen (öffentliche click-TT-Daten) ----
const S = { daten: null, team: '', ansicht: 'kommend', bilanzAnsicht: 'bilanz' };
async function ladeSpiele() { if (!S.daten) S.daten = await fetch('/api/spiele').then(r => r.json()); }
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const tagText = (iso) => { const d = new Date(iso + 'T12:00:00'); return WT[d.getDay()] + ' ' + iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4); };
const istWir = (t) => t === 'TV Brühl' || (t || '').indexOf('TV Brühl ') === 0;
const teamVon = (s) => s.team || mannschaftsName(s.liga, istWir(s.gast) ? s.gast : s.heim);
const nachRang = (a, b) => mannschaftsRang(a) - mannschaftsRang(b);
const unsereTeams = () => [...new Set(S.daten.spiele.map(teamVon))].sort(nachRang);
const lokalVon = (s) => S.daten.lokale[s.ortClub + ':' + (s.ortNr || '1')];
const pad = (n) => String(n).padStart(2, '0');
function gKal(s, l) {
  const [h, m] = s.zeit.split(':').map(Number); const d = s.datum.split('-').join('');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: s.heim + ' – ' + s.gast, dates: d + 'T' + pad(h) + pad(m) + '00/' + d + 'T' + pad(Math.min(h + 3, 23)) + pad(m) + '00', ctz: 'Europe/Berlin', details: ligaAnzeige(s) });
  if (l) q.set('location', l.name + ', ' + l.adresse);
  return 'https://calendar.google.com/calendar/render?' + q;
}
const extLink = (href, text) => el('a', { href, target: '_blank', rel: 'noopener', text });
function kopieren(textWert, knopf) {
  navigator.clipboard.writeText(textWert).then(() => { const alt = knopf.textContent; knopf.textContent = 'kopiert ✓'; setTimeout(() => { knopf.textContent = alt; }, 1500); }, () => { knopf.textContent = 'Kopieren nicht möglich'; });
}
function standText() { return S.daten.stand ? 'Stand ' + new Date(S.daten.stand).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ' aus click-TT.' : 'Noch kein Abruf aus click-TT erfolgt.'; }
// Aktualisieren-Symbol oben rechts (nur Admin). Holt erst alles, dann fehlende Spielberichte nach (höchstens 3 Nachläufe).
async function aktualisieren() {
  const b = document.getElementById('aktualisieren'), st = document.getElementById('abrufstatus');
  b.disabled = true; b.classList.add('dreht'); st.hidden = false; st.className = 'meta'; st.textContent = 'Aktualisiere aus click-TT …';
  try {
    let j = null;
    for (let lauf = 0; lauf < 4; lauf++) {
      const r = await fetch('/api/abruf' + (lauf ? '?nachholen=1' : ''), { method: 'POST' });
      j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || r.status);
      if (j.uebersprungen || (!j.offen && !j.kiOffen)) break;
      st.textContent = j.offen ? 'Spielberichte werden nachgeladen, noch ' + j.offen + ' …' : 'KI-Berichte werden geschrieben, noch ' + j.kiOffen + ' …';
    }
    S.daten = null; await ladeSpiele();
    st.textContent = 'Aktualisiert: ' + S.daten.spiele.length + ' Spiele, ' + S.daten.spiele.filter(s => s.bericht).length + ' Spielberichte' + ((S.daten.offeneBerichte || []).length ? ', ' + S.daten.offeneBerichte.length + ' folgen heute Nacht' : '') + '.';
    const offen = [...document.querySelectorAll('#tabs button')].find(x => x.getAttribute('aria-pressed') === 'true');
    if (offen) await tab(offen.dataset.tab);
  } catch (e) { st.className = 'fehler'; st.textContent = 'Aktualisierung fehlgeschlagen: ' + e.message; }
  b.disabled = false; b.classList.remove('dreht');
  setTimeout(() => { st.hidden = true; }, 8000);
}
// „Meine Mannschaft“: Mannschaften der angemeldeten Person (vom Server aus Mitgliederliste + click-TT-Meldung).
// Ein/Aus wird pro Gerät gemerkt; aktiv heißt S.team === '#M'.
let MEINE = [];
let PINSTAND = null;
// Letzter TTR-Versuch des nächtlichen PC-Syncs (myTischtennis). Bei abgelaufener Sitzung bleiben die alten Werte stehen.
let TTRSTATUS = null;
const tagDE = (iso) => iso ? new Date(iso).toLocaleDateString('de-DE') : 'unbekannt';
function ttrProblem() {
  const s = TTRSTATUS;
  if (!s || s.status === 'ok') return '';
  const grund = s.status === 'abgelaufen' ? 'Die myTischtennis-Anmeldung ist abgelaufen' : 'Der TTR-Abruf von myTischtennis ist fehlgeschlagen' + (s.grund ? ' (' + s.grund + ')' : '');
  return grund + ' (seit ' + tagDE(s.seit) + '). Angezeigt wird der TTR-Stand vom ' + tagDE(s.stand) + '.';
}
// Kurzer Hinweis im (mitlaufenden) Kopf, nur für Admins, weil nur Ralf am PC neu anmelden kann.
function zeigeTtrHinweis(istAdmin) {
  const b = document.getElementById('ttrhinweis'), s = TTRSTATUS;
  b.hidden = !istAdmin || !ttrProblem(); if (b.hidden) return;
  const kurz = (iso) => iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) : '?';
  b.replaceChildren(...(s.status === 'abgelaufen'
    ? ['⚠ myTischtennis-Anmeldung abgelaufen (TTR-Stand ' + kurz(s.stand) + '). Am PC ', el('code', { text: 'npm run mytt-sitzung' }), ' ausführen, Captcha selbst klicken.']
    : ['⚠ TTR-Abruf fehlgeschlagen' + (s.grund ? ' (' + s.grund + ')' : '') + ' (TTR-Stand ' + kurz(s.stand) + '). Am PC ', el('code', { text: 'npm run ttr' }), ' prüfen.']));
}
function meinKnopf(danach) {
  if (!MEINE.length) return null;
  const an = S.team === '#M';
  const b = el('button', { class: 'meine', 'aria-pressed': String(an), title: MEINE.map(teamLabel).join(', '), text: (an ? '✓ ' : '') + 'Meine Mannschaft' });
  b.onclick = () => { S.team = an ? '' : '#M'; try { localStorage.setItem('meineMannschaft', an ? '0' : '1'); } catch {} danach(); };
  return b;
}
const waehleTeam = (wert) => { if (S.team === '#M') { try { localStorage.setItem('meineMannschaft', '0'); } catch {} } S.team = wert; };
// Anzeigename im Filter: die 1. Mannschaft heißt "Erwachsene I", damit sie nicht wie "alle Erwachsenen" aussieht.
const teamLabel = (t) => (t === 'Erwachsene' ? 'Erwachsene I' : t);
const istJugend = (t) => /^Jugend/.test(t);
// Sammelfilter (nur Bilanzen): '#E' alle Erwachsenenmannschaften, '#J' alle Jugendmannschaften
const passtTeam = (f, t) => (f === '#M' ? MEINE.includes(t) : f === '#E' ? !istJugend(t) : f === '#J' ? istJugend(t) : t === f);
function teamFilter(wurzel, danach, mitGruppen) {
  const gruppen = mitGruppen ? [new Option('Alle Erwachsenen', '#E'), new Option('Alle Jugend', '#J')] : [];
  const sel = el('select', { 'aria-label': 'Mannschaft' }, new Option('Alle Mannschaften', ''), ...gruppen, ...unsereTeams().map(t => new Option(teamLabel(t), t)));
  if (!mitGruppen && S.team && S.team[0] === '#' && S.team !== '#M') S.team = '';
  sel.value = S.team === '#M' ? '' : S.team; sel.disabled = S.team === '#M'; sel.onchange = () => { waehleTeam(sel.value); danach(); };
  const k = meinKnopf(danach);
  return k ? el('span', { class: 'filter' }, sel, k) : sel;
}
function zeigeSpiele() {
  const wurzel = document.getElementById('spiele'); wurzel.replaceChildren();
  if (!S.daten.spiele.length) { wurzel.append(el('p', { class: 'meta', text: 'Noch keine Spieldaten. Sie kommen mit dem nächsten nächtlichen Abruf aus click-TT.' })); return; }
  const umsch = el('div', { class: 'umschalter' });
  for (const [k, t] of [['kommend', 'Kommende Spiele'], ['ergebnisse', 'Ergebnisse']]) {
    const b = el('button', { 'aria-pressed': String(S.ansicht === k), text: t }); b.onclick = () => { S.ansicht = k; zeigeSpiele(); }; umsch.append(b);
  }
  wurzel.append(el('div', { class: 'filter' }, umsch, teamFilter(wurzel, zeigeSpiele)), el('p', { class: 'meta', text: standText() }));
  const heuteIso = new Date().toISOString().slice(0, 10);
  let liste = S.daten.spiele.filter(s => !S.team || passtTeam(S.team, teamVon(s)));
  liste = S.ansicht === 'kommend' ? liste.filter(s => !s.ergebnis && s.datum >= heuteIso) : liste.filter(s => s.ergebnis).reverse();
  if (S.ansicht === 'kommend') {
    const aboTeam = S.team === '#M' ? (MEINE.length === 1 ? MEINE[0] : '') : S.team;
    const abo = S.daten.kalender + (aboTeam ? '?team=' + encodeURIComponent(aboTeam) : '');
    const k = el('button', { class: 'klein', text: 'Abo-Adresse kopieren' }); k.onclick = () => kopieren(abo, k);
    wurzel.append(el('div', { class: 'abo' }, el('div', { text: 'Kalender abonnieren' + (aboTeam ? ' (' + teamLabel(aboTeam) + ')' : ' (alle Mannschaften)') + ': Adresse kopieren und in Google Kalender unter „Weitere Kalender → Per URL“ bzw. am iPhone unter „Kalender-Abo hinzufügen“ einfügen. Verlegungen werden automatisch übernommen.' }), el('div', { class: 'links' }, k, extLink(abo.replace(/^https:/, 'webcal:'), 'direkt abonnieren'))));
  }
  for (const s of liste) wurzel.append(spielKarte(s));
  if (!liste.length) wurzel.append(el('p', { class: 'meta', text: S.ansicht === 'kommend' ? 'Keine anstehenden Spiele.' : 'Noch keine Ergebnisse.' }));
}
const pokalMarke = () => el('span', { class: 'marke-p', text: 'Pokal' });
function spielKarte(s) {
  const karte = el('section', { class: 'spiel' });
  const kopf = el('div', { class: 'meta', text: tagText(s.datum) + ', ' + s.zeit + ' Uhr · ' + (istPokal(s) ? teamLabel(teamVon(s)) : s.liga || '') });
  if (istPokal(s)) kopf.prepend(pokalMarke());
  if (s.verlegt) kopf.append(el('span', { class: 'marke-v', text: ' · verlegt' + (s.ursprung ? ' (ursprünglich ' + s.ursprung + ')' : '') }));
  const paar = el('div', { text: s.heim + ' – ' + s.gast });
  if (s.ergebnis) {
    const [h, g] = s.ergebnis.split(':').map(Number); const wir = istWir(s.heim) ? h - g : g - h;
    paar.prepend(el('span', { class: 'erg ' + (wir > 0 ? 'sieg' : wir < 0 ? 'nied' : ''), text: s.ergebnis }));
  }
  karte.append(kopf, paar);
  if (s.nichtAngetreten) karte.append(el('div', { class: 'meta', text: 'Mannschaft nicht angetreten' }));
  const l = lokalVon(s);
  if (!s.ergebnis) {
    const links = el('div', { class: 'links' });
    if (l) { links.append(el('span', { class: 'meta', text: l.name + ', ' + l.adresse }), extLink('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.name + ', ' + l.adresse), 'Karte')); }
    links.append(extLink(gKal(s, l), 'in Google Kalender'));
    karte.append(links);
  }
  if (s.bericht) {
    const d = el('details', { class: 'bericht' }, el('summary', { text: 'Spielbericht' }));
    const html = el('button', { class: 'klein', text: 'HTML für die Vereinsseite kopieren' }); html.onclick = () => kopieren(s.bericht.html, html);
    const txt = el('button', { class: 'klein', text: 'Text kopieren' }); txt.onclick = () => kopieren(s.bericht.text, txt);
    d.append(el('p', { text: s.bericht.text }));
    if (s.einzel && s.einzel.length) {
      const t = el('table'); t.append(el('thead', {}, el('tr', {}, el('th', { text: '' }), el('th', { text: s.heim }), el('th', { text: s.gast }), el('th', { text: 'Sätze' }))));
      const tb = el('tbody');
      for (const e of s.einzel) tb.append(el('tr', {}, el('td', { text: e.paarung }), el('td', { text: e.heim.map(p => p.name).join(' / ') }), el('td', { text: e.gast.map(p => p.name).join(' / ') }), el('td', {}, document.createTextNode((e.saetzeStand || '') + ' '), el('small', { text: e.saetze.join(', ') }))));
      t.append(tb); d.append(el('div', { class: 'scroll' }, t));
    }
    d.append(el('div', { class: 'links' }, txt, html));
    if (s.bericht.prosa) {
      const ph = el('button', { class: 'klein', text: 'HTML kopieren' }); ph.onclick = () => kopieren(s.bericht.prosa.html, ph);
      const pt = el('button', { class: 'klein', text: 'Text kopieren' }); pt.onclick = () => kopieren(s.bericht.prosa.text, pt);
      const sec = el('div', { class: 'erzaehlung' }, el('h4', { text: s.bericht.prosa.quelle === 'claude' ? 'KI-Bericht' : 'Erzählender Bericht' }), el('p', { class: 'titel', text: s.bericht.prosa.ueberschrift }));
      const seite = /^TV Brühl( |$)/.test(s.heim) ? 'heim' : 'gast';
      const namen = [...new Set((s.einzel || []).flatMap(e => e[seite].map(p => p.name)))];
      for (const a of s.bericht.prosa.text.split(String.fromCharCode(10, 10)).slice(1)) sec.append(el('p', {}, ...namenMarkieren(a, namen).map(x => x.spieler ? el('span', { class: 'spieler', text: x.t }) : document.createTextNode(x.t))));
      sec.append(el('div', { class: 'links' }, pt, ph));
      d.append(sec);
    }
    karte.append(d);
  }
  return karte;
}
function zeigeTabellen() {
  const wurzel = document.getElementById('tabellen'); wurzel.replaceChildren();
  wurzel.append(el('p', { class: 'meta', text: standText() }));
  const gruppen = Object.values(S.daten.gruppen || {}).filter(g => g.tabelle && g.tabelle.length)
    .map(g => ({ ...g, team: g.team || mannschaftsName(g.liga, (g.teams || [])[0]) })).sort((a, b) => nachRang(a.team, b.team));
  if (!gruppen.length) { wurzel.append(el('p', { class: 'meta', text: 'Noch keine Tabellen vorhanden.' })); return; }
  const sel = el('select', { 'aria-label': 'Mannschaft' }, new Option('Alle Mannschaften', ''), ...gruppen.map(g => new Option(teamLabel(g.team), g.team)));
  sel.value = gruppen.some(g => g.team === S.team) ? S.team : ''; sel.onchange = () => { waehleTeam(sel.value); zeigeTabellen(); };
  sel.disabled = S.team === '#M';
  const mk = meinKnopf(zeigeTabellen);
  wurzel.prepend(el('div', { class: 'filter' }, sel, ...(mk ? [mk] : [])));
  for (const g of gruppen.filter(g => S.team === '#M' ? MEINE.includes(g.team) : !sel.value || g.team === sel.value)) {
    const box = el('section', { class: 'team' }, el('h3', { text: g.team + ' · ' + (g.liga || '') }));
    const t = el('table'); t.append(el('thead', {}, el('tr', {}, ...['Pl.', 'Mannschaft', 'Sp.', 'S', 'U', 'N', 'Spiele', 'Punkte'].map((x, i) => el('th', { class: i > 1 ? 'zahl' : '', text: x })))));
    const tb = el('tbody');
    for (const z of g.tabelle) {
      const pfeil = { aufstieg: ' ▲', 'relegation-auf': ' △', abstieg: ' ▼', 'relegation-ab': ' ▽' }[z.tendenz] || '';
      tb.append(el('tr', { class: istWir(z.mannschaft) ? 'wir' : '' }, el('td', { class: 'rang', text: String(z.rang ?? '') + pfeil }), el('td', { text: z.mannschaft }), ...[z.begegnungen, z.s, z.u, z.n, z.spiele, z.punkte].map(v => el('td', { class: 'zahl', text: String(v) }))));
    }
    t.append(tb); box.append(el('div', { class: 'scroll' }, t)); wurzel.append(box);
  }
  wurzel.append(el('p', { class: 'meta', text: '▲ Aufstieg, △ Relegation, ▼ Abstieg (laut click-TT).' }));
}
function zeigeBilanzen() {
  const wurzel = document.getElementById('bilanzen'); wurzel.replaceChildren();
  const liste = S.daten.bilanzen || [];
  const umsch = el('div', { class: 'umschalter' });
  for (const [k, t] of [['bilanz', 'Bilanzen'], ['einsaetze', 'Einsätze'], ['turniere', 'Turniere']]) {
    const b = el('button', { 'aria-pressed': String(S.bilanzAnsicht === k), text: t }); b.onclick = () => { S.bilanzAnsicht = k; zeigeBilanzen(); }; umsch.append(b);
  }
  if (S.bilanzAnsicht === 'turniere') return zeigeTurniere(wurzel, umsch);
  wurzel.append(el('p', { class: 'meta', text: standText() + ' Berechnet aus den Spielberichten unserer Begegnungen (Punktspiele und Pokal).' }));
  if (!liste.length) { wurzel.append(el('div', { class: 'filter' }, umsch), el('p', { class: 'meta', text: 'Noch keine Bilanzen vorhanden.' })); return; }
  const sel = teamFilter(wurzel, zeigeBilanzen, S.bilanzAnsicht === 'bilanz'); wurzel.append(el('div', { class: 'filter' }, umsch, sel));
  if (S.bilanzAnsicht === 'einsaetze') return zeigeEinsaetze(wurzel);
  const qttr = new Map(((geladen.qttr || {}).spieler || []).map(s => [s.name, s]));
  const stichtag = ((geladen.qttr || {}).stichtage || [])[0];
  const ttrListe = ((geladen.qttr || {}).ttr || {}).spieler || [];
  const aktuell = new Map((ttrListe.length ? ttrListe.map(s => ({ name: s.name, qttr: s.ttr })) : ((S.daten.qttrAktuell || {}).spieler || [])).map(s => [s.name, s]));
  const wertTitel = ttrListe.length ? 'TTR' : 'Q-TTR';
  const t = el('table'); t.append(el('thead', {}, el('tr', {}, ...['Name', 'Pos.', 'Einzel', 'Doppel', 'Sätze', wertTitel].map((x, i) => el('th', { class: i > 1 ? 'zahl' : '', text: x })))));
  const tb = el('tbody');
  // Mit Mannschaftsfilter nur die Einsätze in dieser Mannschaft (Jugendliche erscheinen bei den Erwachsenen nur mit Erwachseneneinsätzen)
  // Nur Einsätze der gewählten Mannschaft bzw. Altersklasse zusammenzählen
  const summe = (b, teams) => {
    const z = { einzel: { s: 0, n: 0 }, doppel: { s: 0, n: 0 }, saetze: { s: 0, n: 0 }, positionen: [] };
    for (const t of teams) { const v = b.proTeam[t]; for (const k of ['einzel', 'doppel', 'saetze']) { z[k].s += v[k].s; z[k].n += v[k].n; } z.positionen.push(...v.positionen); }
    z.positionen = [...new Set(z.positionen)].sort();
    return { ...b, ...z, mannschaften: teams.map(teamLabel) };
  };
  const gefiltert = liste
    .map(b => { if (!S.team) return { ...b, mannschaften: b.mannschaften.map(teamLabel) }; const teams = b.mannschaften.filter(t => passtTeam(S.team, t)); return teams.length && b.proTeam ? summe(b, teams) : null; })
    .filter(Boolean)
    .sort((x, y) => (y.einzel.s - y.einzel.n) - (x.einzel.s - x.einzel.n) || x.name.localeCompare(y.name));
  for (const b of gefiltert) {
    const q = qttr.get(b.name); const a = aktuell.get(b.name); const w = a ? { qttr: a.qttr } : q && stichtag ? q.werte[stichtag] : null;
    tb.append(el('tr', {}, el('td', {}, document.createTextNode(b.name), el('div', { class: 'verm', text: b.mannschaften.join(', ') })), el('td', { class: 'verm', text: b.positionen.join(', ') }),
      el('td', { class: 'zahl', text: b.einzel.s + ':' + b.einzel.n }), el('td', { class: 'zahl', text: b.doppel.s + ':' + b.doppel.n }), el('td', { class: 'zahl', text: b.saetze.s + ':' + b.saetze.n }), el('td', { class: 'zahl', text: wertText(w) })));
  }
  t.append(tb); wurzel.append(el('div', { class: 'scroll' }, t));
}


// ---- Turniere (manuell erfasste Platzierungen für den Pressewart) ----
// Alle tragen ein und ändern eigene Einträge, Admins alles (Server prüft das, "darf" kommt vom Server).
const T = { daten: null, zeitraum: '30', art: '', bearbeiten: null, vorlage: null, meldung: '' };
async function ladeTurniere() { T.daten = await fetch('/api/turniere').then(r => r.json()); }
function turnierNamen() {
  const kurz = (n) => { const [nach, vor] = String(n).split(',').map(x => x.trim()); return vor ? vor + ' ' + nach : nach; };
  const namen = [...(S.daten?.bilanzen || []).map(b => b.name), ...((geladen.qttr || {}).spieler || []).map(s => s.name)];
  return [...new Set(namen.map(kurz))].sort((a, b) => a.localeCompare(b));
}
async function zeigeTurniere(wurzel, umsch) {
  if (!T.daten) { wurzel.append(el('div', { class: 'filter' }, umsch), el('p', { class: 'meta', text: 'Lade Turniere …' })); await ladeTurniere(); if (T.daten.istAdmin) await ladeErfolge(); return zeigeBilanzen(); }
  const zr = el('select', { 'aria-label': 'Zeitraum' }, new Option('Letzte 30 Tage', '30'), new Option('Letzte 3 Monate', '91'), new Option('Letzte 12 Monate', '365'), new Option('Alle', ''));
  zr.value = T.zeitraum; zr.onchange = () => { T.zeitraum = zr.value; zeigeBilanzen(); };
  const ar = el('select', { 'aria-label': 'Art' }, new Option('Intern + extern', ''), new Option('Nur intern', 'intern'), new Option('Nur extern', 'extern'));
  ar.value = T.art; ar.onchange = () => { T.art = ar.value; zeigeBilanzen(); };
  wurzel.append(el('div', { class: 'filter' }, umsch, zr, ar));
  if (T.bearbeiten) return turnierFormular(wurzel);
  const ab = T.zeitraum ? new Date(Date.now() - Number(T.zeitraum) * 864e5).toISOString().slice(0, 10) : '';
  const liste = T.daten.eintraege.filter(e => e.datum >= ab && (!T.art || e.art === T.art));
  const gruppen = turniereGruppieren(liste);
  const neu = el('button', { class: 'haupt', style: 'margin:0', text: '+ Ergebnis eintragen' });
  neu.onclick = () => { T.bearbeiten = { neu: true, ...(T.vorlage || { art: 'extern', wettbewerb: 'einzel', datum: new Date().toISOString().slice(0, 10) }) }; T.meldung = ''; zeigeBilanzen(); };
  const kop = el('button', { class: 'klein umrand', text: 'Text für Bericht kopieren' });
  kop.onclick = () => kopieren(berichtText(gruppen), kop); kop.disabled = !gruppen.length;
  wurzel.append(el('div', { class: 'werkzeug' }, neu, kop));
  if (T.meldung) wurzel.append(el('p', { class: 'ok', text: T.meldung }));
  wurzel.append(el('p', { class: 'meta', text: 'Manuell eingetragene Platzierungen, neueste zuerst. Eigene Einträge lassen sich mit ✎ ändern.' }));
  if (!gruppen.length) { wurzel.append(el('p', { class: 'meta', text: 'Im gewählten Zeitraum ist noch nichts eingetragen.' })); return; }
  for (const g of gruppen) {
    const karte = el('section', { class: 'team turnier' },
      el('div', { class: 'tkopf' }, el('h3', { text: g.turnier }), el('span', { class: g.art === 'intern' ? 'marke-i' : 'marke-e', text: g.art })),
      el('div', { class: 'meta', text: tagText(g.datum) + (g.ort ? ' · ' + g.ort : '') }));
    for (const e of g.eintraege) {
      const m = { '1.': ' m1', '2.': ' m2', '3.': ' m3' }[e.platz] || '';
      const stift = e.darf ? el('button', { class: 'stift', title: 'Ändern', 'aria-label': 'Eintrag ändern', text: '✎' }) : el('span');
      if (e.darf) stift.onclick = () => { T.bearbeiten = { ...e }; T.meldung = ''; zeigeBilanzen(); };
      const rechts = el('div', { class: 'rechts' });
      if (T.daten.istAdmin) {
        if (E.daten.eintraege.some(x => x.turnierId === e.id)) rechts.append(el('span', { class: 'klasse', text: '★ Erfolg' }));
        else { const st = el('button', { class: 'stern', title: 'Unter „Erfolge“ aufnehmen', text: 'zu Erfolgen' }); st.onclick = () => { E.bearbeiten = { neu: true, ausTurnier: true, ...erfolgAusTurnier(e) }; E.meldung = ''; tab('erfolge'); }; rechts.append(st); }
      }
      rechts.append(stift);
      karte.append(el('div', { class: 'platz' }, el('div', { class: 'medaille' + m, text: e.platz.length > 6 ? e.platz.slice(0, 5) + '…' : e.platz, title: e.platz }),
        el('div', {}, el('span', { class: 'spieler', text: e.wettbewerb === 'doppel' ? e.spieler + ' / ' + e.partner : e.spieler }),
          el('div', { class: 'klasse', text: e.klasse + ' · ' + (e.wettbewerb === 'doppel' ? 'Doppel' : 'Einzel') + (T.daten.istAdmin && e.von ? ' · ' + e.von : '') })), rechts));
    }
    wurzel.append(karte);
  }
}
function turnierFormular(wurzel) {
  const b = T.bearbeiten;
  const feld = (label, inhalt, tag = 'label') => el(tag, { class: 'feld' }, document.createTextNode(label), inhalt);
  const eingabe = (name, attrs = {}) => { const i = el('input', { name, ...attrs }); i.value = b[name] || ''; return i; };
  const umschalt = (name, werte) => {
    const u = el('div', { class: 'umschalter' });
    for (const [w, t] of werte) { const k = el('button', { type: 'button', 'aria-pressed': String(b[name] === w), text: t }); k.onclick = () => { b[name] = w; for (const x of u.children) x.setAttribute('aria-pressed', String(x === k)); partnerZeile.hidden = b.wettbewerb !== 'doppel'; }; u.append(k); }
    return u;
  };
  const namen = el('datalist', { id: 'tt-namen' }, ...turnierNamen().map(n => el('option', { value: n })));
  const turnier = eingabe('turnier', { maxlength: '120', autocomplete: 'off', list: 'tt-turniere' });
  const turniere = el('datalist', { id: 'tt-turniere' }, ...[...new Set(T.daten.eintraege.map(e => e.turnier))].map(n => el('option', { value: n })));
  const datum = eingabe('datum', { type: 'date' }); const ort = eingabe('ort', { maxlength: '80' });
  const klasse = eingabe('klasse', { maxlength: '60', placeholder: 'z. B. Jungen 15, Herren C, Mixed', list: 'tt-klassen' });
  const klassen = el('datalist', { id: 'tt-klassen' }, ...[...new Set(T.daten.eintraege.map(e => e.klasse))].map(n => el('option', { value: n })));
  const spieler = eingabe('spieler', { maxlength: '80', list: 'tt-namen', autocomplete: 'off', placeholder: 'Vorname Nachname' });
  const partner = eingabe('partner', { maxlength: '80', list: 'tt-namen', autocomplete: 'off', placeholder: 'aus der Liste oder frei' });
  const partnerZeile = feld('Partner (Liste oder frei)', partner); partnerZeile.hidden = b.wettbewerb !== 'doppel';
  const platzWahl = el('select', {}, ...PLAETZE.map(p => new Option(p, p)), new Option('andere (Freitext)', '*'));
  const platzFrei = eingabe('platz', { maxlength: '30', placeholder: 'z. B. 4. oder Achtelfinale' });
  platzWahl.value = !b.platz ? '1.' : PLAETZE.includes(b.platz) ? b.platz : '*';
  platzFrei.hidden = platzWahl.value !== '*'; if (platzWahl.value !== '*') platzFrei.value = '';
  platzWahl.onchange = () => { platzFrei.hidden = platzWahl.value !== '*'; };
  const hinweis = el('p', { class: 'meta' });
  const daten = () => ({ turnier: turnier.value, datum: datum.value, ort: ort.value, art: b.art, wettbewerb: b.wettbewerb, klasse: klasse.value, spieler: spieler.value, partner: partner.value, platz: platzWahl.value === '*' ? platzFrei.value : platzWahl.value });
  const senden = async (methode, pfad, body) => {
    const r = await fetch(pfad, { method: methode, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Fehler ' + r.status); return j;
  };
  const speichern = el('button', { class: 'haupt', text: 'Speichern' });
  const weiteres = el('button', { class: 'haupt', text: 'Speichern + weiteres Ergebnis' });
  const abbrechen = el('button', { class: 'klein umrand', text: 'Abbrechen' });
  const loeschen = el('button', { class: 'klein loeschen', text: 'Löschen' }); loeschen.hidden = !!b.neu;
  async function sichern(nochEins) {
    const d = daten(); hinweis.className = 'meta'; hinweis.textContent = 'Speichere …';
    try {
      await senden(b.neu ? 'POST' : 'PUT', b.neu ? '/api/turniere' : '/api/turniere/' + b.id, d);
      T.vorlage = { turnier: d.turnier, datum: d.datum, ort: d.ort, art: d.art, wettbewerb: d.wettbewerb, klasse: d.klasse };
      await ladeTurniere();
      if (nochEins) { T.bearbeiten = { neu: true, ...T.vorlage }; T.meldung = ''; zeigeBilanzen(); const h = document.querySelector('#bilanzen .formular .meta'); if (h) { h.className = 'ok'; h.textContent = 'Gespeichert. Nächstes Ergebnis zum selben Turnier:'; } return; }
      T.bearbeiten = null; T.meldung = 'Gespeichert.';
      if (d.datum < new Date(Date.now() - Number(T.zeitraum || 0) * 864e5).toISOString().slice(0, 10) && T.zeitraum) T.zeitraum = '';
      zeigeBilanzen();
    } catch (e) { hinweis.className = 'fehler'; hinweis.textContent = e.message; }
  }
  speichern.onclick = () => sichern(false); weiteres.onclick = () => sichern(true); weiteres.hidden = !b.neu;
  abbrechen.onclick = () => { T.bearbeiten = null; zeigeBilanzen(); };
  loeschen.onclick = async () => {
    if (loeschen.dataset.sicher !== '1') { loeschen.dataset.sicher = '1'; loeschen.textContent = 'Wirklich löschen?'; return; }
    try { await senden('DELETE', '/api/turniere/' + b.id); await ladeTurniere(); T.bearbeiten = null; T.meldung = 'Eintrag gelöscht.'; zeigeBilanzen(); } catch (e) { hinweis.className = 'fehler'; hinweis.textContent = e.message; }
  };
  wurzel.append(el('section', { class: 'team formular' }, el('h3', { text: b.neu ? 'Ergebnis eintragen' : 'Ergebnis ändern' }), namen, turniere, klassen,
    feld('Turnier', turnier), el('div', { class: 'zwei' }, feld('Datum', datum), feld('Ort', ort)),
    el('div', { class: 'zwei' }, feld('Art', umschalt('art', [['intern', 'intern'], ['extern', 'extern']]), 'div'), feld('Wettbewerb', umschalt('wettbewerb', [['einzel', 'Einzel'], ['doppel', 'Doppel']]), 'div')),
    feld('Klasse', klasse), el('div', { class: 'zwei' }, feld('Spieler (TV Brühl)', spieler), partnerZeile),
    feld('Platzierung', platzWahl), platzFrei, hinweis,
    el('div', { class: 'werkzeug' }, speichern, weiteres, abbrechen, loeschen)));
  if (b.neu && !turnier.value) turnier.focus();
}

// ---- Erfolge: besondere Saisonergebnisse (Pflege nur durch Admins, sichtbar für alle) ----
const E = { daten: null, saison: '', art: '', bearbeiten: null, meldung: '' };
async function ladeErfolge() { E.daten = await fetch('/api/erfolge').then(r => r.json()); zeigeVorschlagZahl((E.daten.vorschlaege || []).length); }
// Zahl offener Vorschläge am Reiter (nur Admins bekommen welche)
function zeigeVorschlagZahl(n) { document.querySelector('#tabs [data-tab=erfolge]').textContent = 'Erfolge' + (n ? ' (' + n + ')' : ''); }
function vorschlagKarte(v) {
  const hinweis = el('p', { class: 'fehler' }); hinweis.hidden = true;
  const ok = el('button', { class: 'klein', text: 'Bestätigen' });
  const aendern = el('button', { class: 'klein umrand', text: 'Bearbeiten' });
  const weg = el('button', { class: 'klein umrand', text: 'Verwerfen' });
  const senden = async (methode, pfad, body, meldung) => {
    for (const k of [ok, aendern, weg]) k.disabled = true;
    try {
      const r = await fetch(pfad, { method: methode, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Fehler ' + r.status);
      await ladeErfolge(); E.meldung = meldung; zeigeErfolge();
    } catch (e) { for (const k of [ok, aendern, weg]) k.disabled = false; hinweis.hidden = false; hinweis.textContent = e.message; }
  };
  ok.onclick = () => senden('POST', '/api/erfolge', { ...v, vorschlagId: v.id }, v.wer + ' eingetragen.');
  aendern.onclick = () => { E.bearbeiten = { ...v, id: undefined, neu: true, vorschlagId: v.id }; E.meldung = ''; zeigeErfolge(); };
  weg.onclick = () => {
    if (weg.dataset.sicher !== '1') { weg.dataset.sicher = '1'; weg.textContent = 'Wirklich verwerfen?'; return; }
    senden('DELETE', '/api/erfolge/vorschlag/' + v.id, null, 'Vorschlag verworfen.');
  };
  return el('div', { class: 'erfolg' }, el('div', {}, el('div', { class: 'kopfz' }, el('span', { class: 'spieler', text: v.wer }), el('span', { class: 'schlagwort', text: v.art })),
    el('div', { class: 'klasse', text: 'Saison ' + v.saison + ' · ' + v.wettbewerb + ' · ' + v.ergebnis }), hinweis, el('div', { class: 'werkzeug' }, ok, aendern, weg)));
}
async function zeigeErfolge() {
  const wurzel = document.getElementById('erfolge'); wurzel.replaceChildren();
  if (!E.daten) { wurzel.append(el('p', { class: 'meta', text: 'Lade Erfolge …' })); await ladeErfolge(); return zeigeErfolge(); }
  if (E.bearbeiten) return erfolgFormular(wurzel);
  const alle = E.daten.eintraege;
  const saisons = [...new Set(alle.map(e => e.saison))].sort().reverse();
  const arten = ERFOLG_ARTEN.filter(a => alle.some(e => e.art === a));
  // Nach dem Löschen des letzten passenden Eintrags bliebe sonst ein Filter ohne Auswahlpunkt stehen.
  if (!saisons.includes(E.saison)) E.saison = '';
  if (!arten.includes(E.art)) E.art = '';
  const sa = el('select', { 'aria-label': 'Saison' }, new Option('Alle Saisons', ''), ...saisons.map(s => new Option('Saison ' + s, s)));
  sa.value = E.saison; sa.onchange = () => { E.saison = sa.value; zeigeErfolge(); };
  const ar = el('select', { 'aria-label': 'Art' }, new Option('Alle Arten', ''), ...arten.map(a => new Option(a, a)));
  ar.value = E.art; ar.onchange = () => { E.art = ar.value; zeigeErfolge(); };
  const gruppen = erfolgeGruppieren(alle.filter(e => (!E.saison || e.saison === E.saison) && (!E.art || e.art === E.art)), ERFOLG_ARTEN);
  const kop = el('button', { class: 'klein umrand', text: 'Text für Bericht kopieren' });
  kop.onclick = () => kopieren(erfolgeText(gruppen), kop);
  if (alle.length) wurzel.append(el('div', { class: 'filter' }, sa, ar));
  const leiste = el('div', { class: 'werkzeug' });
  if (E.daten.istAdmin) {
    const neu = el('button', { class: 'haupt', style: 'margin:0', text: '+ Erfolg eintragen' });
    neu.onclick = () => { E.bearbeiten = { neu: true, saison: saisonVon(new Date().toISOString()), art: 'Meisterschaft' }; E.meldung = ''; zeigeErfolge(); };
    const aus = el('button', { class: 'klein umrand', text: 'Aus Turnieren übernehmen' });
    aus.onclick = () => { S.bilanzAnsicht = 'turniere'; tab('bilanzen'); };
    leiste.append(neu, aus);
  }
  if (alle.length) leiste.append(kop);
  wurzel.append(leiste);
  if (E.meldung) wurzel.append(el('p', { class: 'ok', text: E.meldung }));
  if ((E.daten.vorschlaege || []).length) wurzel.append(el('section', { class: 'team', style: 'border:2px solid var(--blau)' }, el('h3', { text: 'Vorschläge aus den Tabellen' }),
    el('p', { class: 'meta', text: 'Nur für Admins sichtbar. Erst nach dem Bestätigen sehen alle den Erfolg.' }), ...E.daten.vorschlaege.map(vorschlagKarte)));
  if (!alle.length) { wurzel.append(el('p', { class: 'meta', text: 'Noch keine Erfolge eingetragen.' })); return; }
  if (!gruppen.length) { wurzel.append(el('p', { class: 'meta', text: 'Keine Erfolge zu dieser Auswahl.' })); return; }
  for (const g of gruppen) {
    const karte = el('section', { class: 'team' }, el('h3', { text: 'Saison ' + g.saison }));
    for (const e of g.eintraege) {
      const inhalt = el('div', {}, el('div', { class: 'kopfz' }, el('span', { class: 'spieler', text: e.wer }), el('span', { class: 'schlagwort', text: e.art })));
      const zeile = [e.wettbewerb, e.ergebnis, e.datum ? tagText(e.datum).replace(' ', '\u00a0') : ''].filter(Boolean).join(' · ');
      if (zeile) inhalt.append(el('div', { class: 'klasse', text: zeile }));
      if (e.notiz) inhalt.append(el('p', { text: e.notiz }));
      const z = el('div', { class: 'erfolg' }, inhalt);
      if (E.daten.istAdmin) { const s = el('button', { class: 'stift', title: 'Ändern', 'aria-label': 'Erfolg ändern', text: '✎' }); s.onclick = () => { E.bearbeiten = { ...e }; E.meldung = ''; zeigeErfolge(); }; z.append(s); }
      karte.append(z);
    }
    wurzel.append(karte);
  }
}
function erfolgFormular(wurzel) {
  const b = E.bearbeiten;
  const feld = (label, inhalt) => el('label', { class: 'feld' }, document.createTextNode(label), inhalt);
  const eingabe = (name, attrs = {}) => { const i = el('input', { name, autocomplete: 'off', ...attrs }); i.value = b[name] || ''; return i; };
  const liste = (id, werte) => el('datalist', { id }, ...[...new Set(werte)].map(w => el('option', { value: w })));
  const art = el('select', { name: 'art' }, ...ERFOLG_ARTEN.map(a => new Option(a, a))); art.value = b.art;
  const saison = eingabe('saison', { maxlength: '9', placeholder: 'z. B. 2026/27' });
  const datum = eingabe('datum', { type: 'date' });
  datum.onchange = () => { if (datum.value) saison.value = saisonVon(datum.value); };
  const wer = eingabe('wer', { maxlength: '170', list: 'er-wer', placeholder: 'aus der Liste oder frei' });
  const wettbewerb = eingabe('wettbewerb', { maxlength: '200', placeholder: 'z. B. Kreisliga A oder Bezirksrangliste Jungen 15' });
  const ergebnis = eingabe('ergebnis', { maxlength: '80', list: 'er-ergebnis' });
  const ergebnisText = document.createTextNode('');
  const pflicht = () => { ergebnisText.data = ERGEBNIS_PFLICHT.includes(art.value) ? 'Ergebnis' : 'Ergebnis (optional)'; ergebnis.placeholder = art.value === 'Rangliste' ? 'z. B. Platz 3 oder Teilnahme' : art.value === 'Pokal' ? 'z. B. Pokalsieger' : art.value === 'Relegation' ? 'z. B. Relegation gewonnen' : 'z. B. Platz 1, ungeschlagen'; };
  art.onchange = pflicht; pflicht();
  const notiz = el('textarea', { name: 'notiz', maxlength: '500', placeholder: 'Hintergrund für den Pressewart' }); notiz.value = b.notiz || '';
  const hinweis = el('p', { class: 'meta' });
  const speichern = el('button', { class: 'haupt', text: 'Speichern' });
  const abbrechen = el('button', { class: 'klein umrand', text: 'Abbrechen' });
  const loeschen = el('button', { class: 'klein loeschen', text: 'Löschen' }); loeschen.hidden = !!b.neu;
  const ausfuehren = async (methode, body, meldung) => {
    speichern.disabled = loeschen.disabled = true; hinweis.className = 'meta'; hinweis.textContent = 'Speichere …';
    try {
      const r = await fetch('/api/erfolge' + (b.neu ? '' : '/' + b.id), { method: methode, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Fehler ' + r.status);
      await ladeErfolge(); E.bearbeiten = null; E.meldung = meldung; if (body) { E.saison = ''; E.art = ''; } zeigeErfolge();
    } catch (e) { speichern.disabled = loeschen.disabled = false; hinweis.className = 'fehler'; hinweis.textContent = e.message; }
  };
  speichern.onclick = () => ausfuehren(b.neu ? 'POST' : 'PUT', { saison: saison.value, datum: datum.value, art: art.value, wer: wer.value, wettbewerb: wettbewerb.value, ergebnis: ergebnis.value, notiz: notiz.value, turnierId: b.turnierId, vorschlagId: b.vorschlagId }, 'Gespeichert.');
  abbrechen.onclick = () => { E.bearbeiten = null; if (b.ausTurnier) tab('bilanzen'); else zeigeErfolge(); };
  loeschen.onclick = () => {
    if (loeschen.dataset.sicher !== '1') { loeschen.dataset.sicher = '1'; loeschen.textContent = 'Wirklich löschen?'; return; }
    ausfuehren('DELETE', null, 'Eintrag gelöscht.');
  };
  wurzel.append(el('section', { class: 'team formular' }, el('h3', { text: b.neu ? 'Erfolg eintragen' : 'Erfolg ändern' }),
    ...(b.ausTurnier ? [el('p', { class: 'meta', text: 'Aus „Turniere“ übernommen. Bitte kurz prüfen und speichern.' })] : []),
    liste('er-wer', [...Object.keys(daten).sort().map(teamLabel), ...turnierNamen()]),
    liste('er-ergebnis', ['Platz 1', 'Platz 2', 'Platz 3', 'Teilnahme', 'Pokalsieger', 'Pokalfinale', 'Relegation gewonnen', 'Relegation verloren']),
    feld('Art', art), feld('Mannschaft oder Spieler', wer), feld('Wettbewerb / Klasse (optional)', wettbewerb),
    el('label', { class: 'feld' }, ergebnisText, ergebnis),
    el('div', { class: 'zwei' }, feld('Saison', saison), feld('Datum (optional)', datum)),
    feld('Notiz (optional)', notiz), hinweis,
    el('div', { class: 'werkzeug' }, speichern, abbrechen, loeschen)));
}

// Einsatzübersicht: Spiele in Zeilen, Spieler in Spalten (Namen gedreht), Zelle = Spielverhältnis des Spieltags
function zeigeEinsaetze(wurzel) {
  const team = S.team === '#M' && MEINE.length === 1 ? MEINE[0] : S.team;
  if (!team || team[0] === '#') { wurzel.append(el('p', { class: 'meta', text: 'Bitte oben eine Mannschaft wählen.' })); return; }
  const m = einsatzMatrix(S.daten.spiele, team, S.daten.bilanzen);
  if (!m.zeilen.length) { wurzel.append(el('p', { class: 'meta', text: 'Für diese Mannschaft gibt es noch keine gespielten Spiele.' })); return; }
  const kurzDatum = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.';
  for (const [titel, tab, art] of [['Einzel', m.einzel, 'Einsätze'], ['Doppel', m.doppel, 'Einsätze']]) {
    wurzel.append(el('h4', { text: titel, style: 'margin:16px 0 6px' }));
    if (!tab.spalten.length) { wurzel.append(el('p', { class: 'meta', text: 'Keine ' + titel + ' erfasst.' })); continue; }
    const kopf = el('tr', {}, el('th', { class: 'fest', text: 'Spiel' }), ...tab.spalten.map(sp => el('th', { class: 'dreh' + (sp.ersatz ? ' ersatz' : ''), title: sp.name + (sp.ersatz ? ' (Ersatz aus ' + teamLabel(sp.stamm) + ')' : '') },
      el('span', {}, document.createTextNode(sp.name), ...(sp.ersatz ? [el('small', { text: ' · ' + teamLabel(sp.stamm) })] : [])))));
    const tb = el('tbody');
    m.zeilen.forEach((z, i) => {
      tb.append(el('tr', {}, el('td', { class: 'fest' }, document.createTextNode(kurzDatum(z.datum) + ' ' + z.gegner), ...(z.kampflos ? [el('div', { class: 'verm', text: 'kampflos' })] : [])),
        ...tab.matrix[i].map(c => el('td', { class: 'z' + (c ? (c.s > c.n ? ' g' : c.s < c.n ? ' v' : '') : ''), text: c ? c.s + ':' + c.n : '' }))));
    });
    tb.append(el('tr', { class: 'summe' }, el('td', { class: 'fest', text: 'Summe' }), ...tab.summe.map(x => el('td', { class: 'z', title: x.einsaetze + ' ' + art }, document.createTextNode(x.s + ':' + x.n), el('div', { class: 'verm', text: x.einsaetze + '×' })))));
    const t = el('table'); t.append(el('thead', {}, kopf), tb);
    wurzel.append(el('div', { class: 'matrix' }, t));
  }
  wurzel.append(el('p', { class: 'meta', text: 'Spalten nach gespielter Position. Grau hinterlegte Spalten: Ersatzspieler aus einer anderen Mannschaft. Summe: Spielverhältnis und Zahl der Spieltage mit Einsatz.' }));
}

// ---- Training: Lehrvideos (einmalig aus TT-Training übernommen, Pflege nur durch Admins) ----
// Fremde YouTube-Videos werden nur verlinkt bzw. nach Klick im datensparsamen Player (youtube-nocookie) abgespielt.
const V = { daten: null, kategorie: '', faehigkeit: '', suche: '', bearbeiten: null, meldung: '', offen: null };
async function ladeVideos() { V.daten = await fetch('/api/videos').then(r => r.json()); }
async function zeigeTraining() {
  const wurzel = document.getElementById('training'); wurzel.replaceChildren();
  if (!V.daten) { wurzel.append(el('p', { class: 'meta', text: 'Lade Lehrvideos …' })); await ladeVideos(); return zeigeTraining(); }
  if (V.bearbeiten) return videoFormular(wurzel);
  const alle = videosSortieren(V.daten.videos || []);
  const ka = el('select', { 'aria-label': 'Kategorie' }, new Option('Alle Kategorien', ''), ...KATEGORIEN.filter(k => alle.some(v => v.kategorie === k)).map(k => new Option(k, k)));
  ka.value = V.kategorie; ka.onchange = () => { V.kategorie = ka.value; zeigeTraining(); };
  const vorhanden = [...new Set(alle.flatMap(v => v.faehigkeiten || []))].sort((a, b) => a.localeCompare(b, 'de'));
  const fa = el('select', { 'aria-label': 'Fähigkeit' }, new Option('Alle Fähigkeiten', ''), ...vorhanden.map(f => new Option(f, f)));
  fa.value = V.faehigkeit; fa.onchange = () => { V.faehigkeit = fa.value; zeigeTraining(); };
  const su = el('input', { type: 'search', placeholder: 'Suchen …', 'aria-label': 'Suchen' }); su.value = V.suche;
  su.oninput = () => { V.suche = su.value; zeigeListe(); };
  wurzel.append(el('div', { class: 'filter' }, ka, fa, su));
  if (V.daten.istAdmin) {
    const neu = el('button', { class: 'haupt', style: 'margin:0', text: '+ Video hinzufügen' });
    neu.onclick = () => { V.bearbeiten = { neu: true, kategorie: V.kategorie || 'Technik', faehigkeiten: [] }; V.meldung = ''; zeigeTraining(); };
    wurzel.append(el('div', { class: 'werkzeug' }, neu));
  }
  if (V.meldung) wurzel.append(el('p', { class: 'ok', text: V.meldung }));
  const box = el('div'); wurzel.append(box);
  wurzel.append(el('p', { class: 'meta', text: 'Die Videos liegen bei YouTube. Der Player wird erst beim Klick auf „Abspielen“ geladen; erst dann erhält YouTube Daten.' }));
  function zeigeListe() {
    box.replaceChildren();
    const q = V.suche.trim().toLowerCase();
    const liste = alle.filter(v => (!V.kategorie || v.kategorie === V.kategorie) && (!V.faehigkeit || (v.faehigkeiten || []).includes(V.faehigkeit))
      && (!q || (v.titel + ' ' + (v.beschreibung || '') + ' ' + (v.faehigkeiten || []).join(' ')).toLowerCase().includes(q)));
    if (!liste.length) { box.append(el('p', { class: 'meta', text: alle.length ? 'Keine Videos zu dieser Auswahl.' : 'Noch keine Lehrvideos vorhanden.' })); return; }
    let kat = null;
    for (const v of liste) {
      if (v.kategorie !== kat && !V.kategorie) { kat = v.kategorie; box.append(el('h3', { text: kat + ' (' + liste.filter(x => x.kategorie === kat).length + ')', style: 'margin:18px 0 6px' })); }
      box.append(videoKarte(v));
    }
  }
  zeigeListe();
}
function videoKarte(v) {
  const yt = youtubeInfo(v.url);
  const kopf = el('div', { class: 'vkopf' }, el('h3', { text: v.titel }));
  const karte = el('section', { class: 'team video' }, kopf);
  if (V.daten.istAdmin) { const s = el('button', { class: 'stift', title: 'Ändern', 'aria-label': 'Video ändern', text: '✎' }); s.onclick = () => { V.bearbeiten = { ...v, faehigkeiten: [...(v.faehigkeiten || [])] }; V.meldung = ''; zeigeTraining(); }; kopf.append(s); }
  if (v.beschreibung && v.beschreibung !== v.titel) karte.append(el('div', { class: 'meta', text: v.beschreibung }));
  if ((v.faehigkeiten || []).length) karte.append(el('div', { class: 'schlagworte' }, ...v.faehigkeiten.map(f => el('span', { class: 'schlagwort', text: f }))));
  const knoepfe = el('div', { class: 'vknoepfe' });
  const rahmen = el('div', { class: 'spieler-rahmen' });
  const spielen = () => {
    rahmen.replaceChildren(el('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + yt.id + '?autoplay=1&rel=0' + (yt.start ? '&start=' + yt.start : ''), title: v.titel,
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin' }));
    knoepfe.before(rahmen); ab.textContent = 'Schließen'; V.offen = v.id;
  };
  const ab = el('button', { class: 'klein', text: '▶ Abspielen' });
  if (yt) ab.onclick = () => { if (rahmen.isConnected) { rahmen.remove(); ab.textContent = '▶ Abspielen'; V.offen = null; } else spielen(); };
  knoepfe.append(...(yt ? [ab] : []), el('a', { href: v.url, target: '_blank', rel: 'noopener', text: yt ? 'Auf YouTube öffnen' : 'Video öffnen' }));
  karte.append(knoepfe);
  return karte;
}
function videoFormular(wurzel) {
  const b = V.bearbeiten;
  const feld = (label, inhalt, tag = 'label') => el(tag, { class: 'feld' }, document.createTextNode(label), inhalt);
  const titel = el('input', { maxlength: '120', autocomplete: 'off' }); titel.value = b.titel || '';
  const url = el('input', { type: 'url', maxlength: '500', placeholder: 'https://www.youtube.com/watch?v=…' }); url.value = b.url || '';
  const beschreibung = el('textarea', { maxlength: '500' }); beschreibung.value = b.beschreibung || '';
  const kategorie = el('select', {}, ...KATEGORIEN.map(k => new Option(k, k))); kategorie.value = b.kategorie || 'Technik';
  const wahl = el('div', { class: 'wahl' });
  const namen = [...new Set([...FAEHIGKEITEN, ...(b.faehigkeiten || [])])];
  for (const f of namen) {
    const k = el('button', { type: 'button', 'aria-pressed': String((b.faehigkeiten || []).includes(f)), text: f });
    k.onclick = () => { const an = k.getAttribute('aria-pressed') !== 'true'; k.setAttribute('aria-pressed', String(an)); };
    wahl.append(k);
  }
  const hinweis = el('p', { class: 'meta' });
  url.oninput = () => { hinweis.className = 'meta'; hinweis.textContent = url.value && !youtubeInfo(url.value) ? 'Kein YouTube-Link erkannt: Das Video wird dann nur verlinkt, nicht eingebettet.' : ''; };
  const senden = async (methode, pfad, body) => {
    const r = await fetch(pfad, { method: methode, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Fehler ' + r.status); return j;
  };
  const speichern = el('button', { class: 'haupt', text: 'Speichern' });
  const abbrechen = el('button', { class: 'klein umrand', text: 'Abbrechen' });
  const loeschen = el('button', { class: 'klein loeschen', text: 'Löschen' }); loeschen.hidden = !!b.neu;
  speichern.onclick = async () => {
    const d = { titel: titel.value, url: url.value, beschreibung: beschreibung.value, kategorie: kategorie.value,
      faehigkeiten: [...wahl.children].filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.textContent) };
    hinweis.className = 'meta'; hinweis.textContent = 'Speichere …';
    try { await senden(b.neu ? 'POST' : 'PUT', b.neu ? '/api/videos' : '/api/videos/' + b.id, d); await ladeVideos(); V.bearbeiten = null; V.meldung = 'Gespeichert.'; zeigeTraining(); }
    catch (e) { hinweis.className = 'fehler'; hinweis.textContent = e.message; }
  };
  abbrechen.onclick = () => { V.bearbeiten = null; zeigeTraining(); };
  loeschen.onclick = async () => {
    if (loeschen.dataset.sicher !== '1') { loeschen.dataset.sicher = '1'; loeschen.textContent = 'Wirklich löschen?'; return; }
    try { await senden('DELETE', '/api/videos/' + b.id); await ladeVideos(); V.bearbeiten = null; V.meldung = 'Video gelöscht.'; zeigeTraining(); } catch (e) { hinweis.className = 'fehler'; hinweis.textContent = e.message; }
  };
  wurzel.append(el('section', { class: 'team formular' }, el('h3', { text: b.neu ? 'Lehrvideo hinzufügen' : 'Lehrvideo ändern' }),
    feld('Titel', titel), feld('Video-Adresse (YouTube oder andere Seite)', url), el('div', { class: 'zwei' }, feld('Kategorie', kategorie), el('span')),
    feld('Beschreibung (optional)', beschreibung), feld('Fähigkeiten (optional)', wahl, 'div'), hinweis,
    el('div', { class: 'werkzeug' }, speichern, abbrechen, loeschen)));
  if (b.neu) titel.focus();
}

(async () => {
  const me = await fetch('/api/me').then(r => r.ok ? r.json() : null);
  if (!me) { document.getElementById('wer').textContent = 'Kein Zugriff. Bitte beim Verein freischalten lassen.'; return; }
  MEINE = me.meine || [];
  PINSTAND = me.pinStand || null;
  TTRSTATUS = me.ttrStatus || null;
  zeigeTtrHinweis(me.role === 'admin');
  zeigeVorschlagZahl(me.vorschlaege);
  try { if (MEINE.length && localStorage.getItem('meineMannschaft') === '1') S.team = '#M'; } catch {}
  if (me.role === 'admin') { const a = document.getElementById('aktualisieren'); a.hidden = false; a.onclick = aktualisieren; }
  document.getElementById('wer').textContent = me.email + (me.role === 'admin' ? ' · Admin' : '');
  for (const b of document.querySelectorAll('#tabs button')) {
    if (b.dataset.tab === 'meldung') b.hidden = false;
    if (b.dataset.tab === 'stammdaten' && me.role === 'admin') b.hidden = false;
    b.onclick = () => tab(b.dataset.tab);
  }
  daten = await fetch('/api/pins').then(r => r.json());
  const sel = document.getElementById('team');
  for (const t of Object.keys(daten).sort()) sel.append(new Option(t, t));
  sel.onchange = () => { waehleTeam(''); zeige(); }; zeige();
  tab('spiele');
})();
</script></body></html>`;
