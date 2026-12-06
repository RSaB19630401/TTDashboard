// Öffentliche Vereins-Rangliste von myTischtennis (ohne Anmeldung, robots.txt erlaubt sie).
// Liefert den aktuellen Q-TTR aller Vereinsspieler. Den tagesaktuellen TTR zeigt die Seite ohne Login nicht.
import { text } from './clicktt.js';

export const RANGLISTE = 'https://www.mytischtennis.de/rankings/andro-rangliste?' + new URLSearchParams({
  continent: 'all', country: 'Deutschland', 'all-players': 'on', as: 'all', clubnr: '802', fednickname: 'BaTTV',
  gender: 'all', 'current-ranking': 'yes', 'ttr-range': '100;3000', 'birth-range': '1926;2021',
});

function eintraegeSuchen(o, tiefe = 0) {
  if (!o || typeof o !== 'object' || tiefe > 12) return null;
  if (Array.isArray(o.entries) && o.entries.some((e) => e && 'fedRank' in e && 'lastname' in e)) return o.entries;
  for (const v of Object.values(o)) { const r = eintraegeSuchen(v, tiefe + 1); if (r) return r; }
  return null;
}

// Bevorzugt die eingebetteten Seitendaten (window.__remixContext), sonst die HTML-Tabelle.
export function parseRangliste(html) {
  const m = html.match(/window\.__remixContext\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/);
  if (m) {
    try {
      const eintraege = eintraegeSuchen(JSON.parse(m[1]));
      if (eintraege) {
        return eintraege.map((e) => ({ name: `${e.lastname}, ${e.firstname}`, personId: e.personId || null, qttr: Number(e.fedRank), dRang: e.germanRank ?? null }))
          .filter((e) => Number.isFinite(e.qttr));
      }
    } catch { /* Fallback HTML */ }
  }
  return parseRanglisteTabelle(html).spieler;
}

// HTML-Tabelle der Rangliste. Öffentlich heißt die letzte Spalte „Q-TTR“, angemeldet (Premium) „TTR“.
// Liefert {wert: 'TTR'|'Q-TTR'|null, spieler:[{name, personId, qttr|ttr, dRang}]}.
export function parseRanglisteTabelle(html) {
  const out = [];
  const tab = (html.match(/<table[\s\S]*?<\/table>/i) || [''])[0];
  const koepfe = [...tab.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map((c) => text(c[1]));
  const wert = koepfe.length ? (/^Q-?TTR$/i.test(koepfe.at(-1)) ? 'Q-TTR' : /^TTR$/i.test(koepfe.at(-1)) ? 'TTR' : null) : null;
  for (const z of tab.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const zellen = [...z[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]);
    if (zellen.length < 5) continue;
    const ohneKommentar = zellen[2].replace(/<!--[\s\S]*?-->/g, '');
    const link = ohneKommentar.match(/<a[^>]*>([\s\S]*?)<\/a>/i);
    const spans = [...ohneKommentar.matchAll(/<span[^>]*>([\s\S]*?)<\/span>/gi)].map((s) => text(s[1]));
    const voll = (link ? text(link[1]) : spans[1] || text(ohneKommentar)).replace(/\s+/g, ' ').trim();
    const teile = voll.split(' ');
    const zahl = Number(text(zellen[4]));
    if (!Number.isFinite(zahl) || teile.length < 2) continue;
    const id = (zellen[2].match(/player-popup\.trigger\.(\d+)/) || [])[1] || null;
    out.push({ name: `${teile.slice(-1)[0]}, ${teile.slice(0, -1).join(' ')}`, personId: id, [wert === 'TTR' ? 'ttr' : 'qttr']: zahl, dRang: Number(text(zellen[1])) || null });
  }
  return { wert, spieler: out };
}