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
</style></head><body>
<header><h1>TV Brühl · Spielcodes &amp; PINs</h1><div class="meta" id="wer">Lade …</div>
<select id="team" aria-label="Mannschaft"></select></header>
<main id="liste"></main>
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
(async () => {
  const me = await fetch('/api/me').then(r => r.ok ? r.json() : null);
  if (!me) { document.getElementById('wer').textContent = 'Kein Zugriff. Bitte beim Verein freischalten lassen.'; return; }
  document.getElementById('wer').textContent = me.email + (me.role === 'admin' ? ' · alle Mannschaften' : '');
  daten = await fetch('/api/pins').then(r => r.json());
  const sel = document.getElementById('team');
  for (const t of Object.keys(daten).sort()) sel.append(new Option(t, t));
  sel.onchange = zeige; zeige();
})();
</script></body></html>`;
