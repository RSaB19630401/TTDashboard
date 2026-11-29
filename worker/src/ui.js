// Mobile Oberfläche für Spielcodes und PINs. Daten kommen per /api/pins (nur eigene Mannschaften).
export const HTML = `<!doctype html>
<html lang="de"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TT Brühl – Spielcodes</title>
<meta name="robots" content="noindex">
<style>
:root{--bg:#fff;--fg:#1a1a1a;--muted:#666;--line:#e3e3e3;--accent:#0b5cad;--card:#f6f8fb}
@media (prefers-color-scheme:dark){:root{--bg:#121212;--fg:#eee;--muted:#aaa;--line:#2c2c2c;--accent:#6aa8ff;--card:#1c1f24}}
*{box-sizing:border-box}body{margin:0;font:16px/1.4 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
header{padding:12px 16px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg)}
h1{font-size:18px;margin:0}main{padding:8px 16px 32px;max-width:900px;margin:auto}
.meta{color:var(--muted);font-size:14px}select{font:inherit;padding:6px;margin-top:8px;width:100%;max-width:320px}
.spiel{background:var(--card);border-radius:10px;padding:10px 12px;margin:10px 0}
.spiel.vorbei{opacity:.55}.werte{display:flex;gap:16px;flex-wrap:wrap;margin-top:6px}
.wert{font-family:ui-monospace,monospace;font-size:18px}.wert small{display:block;font-family:system-ui;font-size:12px;color:var(--muted)}
button.zeigen{font:inherit;font-size:14px;border:1px solid var(--line);background:transparent;color:var(--accent);border-radius:6px;padding:2px 8px}
a{color:var(--accent)}
nav{margin-top:8px;display:flex;gap:8px}nav button{font:inherit;font-size:14px;padding:4px 10px;border:1px solid var(--line);border-radius:6px;background:transparent;color:var(--fg)}
nav button[aria-pressed=true]{background:var(--accent);color:#fff;border-color:var(--accent)}
.stamm{background:var(--card);border-radius:10px;padding:10px 12px;margin:10px 0}
.stamm h3{margin:0 0 6px;font-size:16px}.person{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
.person input{font:inherit;font-size:15px;padding:5px;flex:1 1 140px;min-width:0;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
.klein{font:inherit;font-size:14px;padding:4px 10px;border:1px solid var(--line);border-radius:6px;background:transparent;color:var(--accent)}
.haupt{font:inherit;padding:8px 16px;border:0;border-radius:8px;background:var(--accent);color:#fff;margin-top:8px}
#hinweis{margin-top:8px}.fehler{color:#c62828}
</style></head><body>
<header><h1>TV Brühl · Spielcodes &amp; PINs</h1><div class="meta" id="wer">Lade …</div>
<nav id="tabs" hidden><button id="tabPins" aria-pressed="true">Spielcodes</button><button id="tabStamm" aria-pressed="false">Stammdaten</button></nav>
<select id="team" aria-label="Mannschaft"></select></header>
<main id="liste"></main>
<main id="stammdaten" hidden></main>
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
function tab(stammAktiv) {
  document.getElementById('tabPins').setAttribute('aria-pressed', !stammAktiv);
  document.getElementById('tabStamm').setAttribute('aria-pressed', stammAktiv);
  document.getElementById('liste').hidden = stammAktiv; document.getElementById('team').hidden = stammAktiv;
  document.getElementById('stammdaten').hidden = !stammAktiv;
}
async function oeffneStamm() {
  tab(true);
  if (!stamm) { stamm = await fetch('/api/stammdaten').then(r => r.json()); }
  zeigeStamm();
}
(async () => {
  const me = await fetch('/api/me').then(r => r.ok ? r.json() : null);
  if (!me) { document.getElementById('wer').textContent = 'Kein Zugriff. Bitte beim Verein freischalten lassen.'; return; }
  document.getElementById('wer').textContent = me.email + (me.role !== 'captain' ? ' · alle Mannschaften' : '');
  if (me.role === 'admin') {
    document.getElementById('tabs').hidden = false;
    document.getElementById('tabPins').onclick = () => tab(false);
    document.getElementById('tabStamm').onclick = oeffneStamm;
  }
  daten = await fetch('/api/pins').then(r => r.json());
  const sel = document.getElementById('team');
  for (const t of Object.keys(daten).sort()) sel.append(new Option(t, t));
  sel.onchange = zeige; zeige();
})();
</script></body></html>`;
