// Erzählender Spielbericht, formuliert von Claude (Anthropic API).
// Claude bekommt nur die Fakten aus dem click-TT-Spielbericht und darf nichts dazuerfinden.
// Jeder Bericht wird einmal erzeugt und in KV gespeichert (prosa:<meeting>); neu nur, wenn sich die Fakten ändern.
// Ohne Schlüssel (Secret ANTHROPIC_API_KEY) oder bei Fehlern bleibt der regelbasierte Text aus spiele.js stehen.
import Anthropic from '@anthropic-ai/sdk';
import { unsereSeite, datumLang } from './spiele.js';

export const MODELL = 'claude-opus-5-5';
const PROMPT_VERSION = 1; // erhöhen, wenn sich der Prompt ändert: dann werden alle Texte neu geschrieben
const PARALLEL = 5;
const PRUEF_VERSION = 2; // erhöhen, wenn die Prüfung gelockert wird: aufgegebene Berichte werden dann neu versucht
const MAX_VERSUCHE = 3; // danach für diesen Stand des Berichts nicht mehr versuchen

export const SYSTEM = `Du schreibst Spielberichte für die Tischtennisabteilung des TV Brühl 1912 e.V. (Website und Vereinsdashboard).
Du bekommst die Fakten einer Mannschaftsbegegnung aus dem offiziellen Spielbericht. Schreibe daraus einen lebendigen, gut lesbaren Bericht auf Deutsch aus Sicht des TV Brühl.

Regeln:
- Verwende ausschließlich die gegebenen Fakten. Erfinde nichts: keine Zuschauer, keine Hallenstimmung, keine Zitate, keine Gefühle oder Gesten einzelner Spieler, keine Gründe für Ergebnisse, keine Tabellenplätze, keine Vorgeschichte, kein Wetter.
- Spannung und Begeisterung dürfen nur aus dem Spielverlauf kommen (Zwischenstände, Fünfsatzspiele, knappe Sätze, Aufholjagden). Nenne nur Ergebnisse, die in den Fakten stehen, und gib sie immer aus Sicht des TV Brühl an (TV Brühl zuerst).
- Passe den Ton dem Ergebnis an: Sieg begeistert, knapper Sieg spannend, Unentschieden anerkennend, knappe Niederlage kämpferisch und aufmunternd, klare Niederlage sachlich und fair, ohne Schönfärberei. Bleibe respektvoll gegenüber dem Gegner.
- Nenne Spieler beim ersten Mal mit Vor- und Nachnamen, danach mit Nachnamen. Hebe besondere Leistungen hervor, aber nicht jedes einzelne Spiel.
- Länge: 120 bis 200 Wörter in 2 bis 4 Absätzen. Kein "wir", keine Emojis, kein Markdown, keine Aufzählungen.
- Format: Erste Zeile eine kurze Überschrift (höchstens 8 Wörter), dann eine Leerzeile, dann die Absätze, getrennt durch Leerzeilen. Sonst nichts.`;

const name = (p) => { const [nach, vor] = String(p.name).split(',').map((x) => x.trim()); return vor ? `${vor} ${nach}` : nach; };
const dreh = (x) => x.split(':').reverse().join(':');

// Fakten als Text für den Prompt, alle Ergebnisse aus Sicht des TV Brühl.
export function kiFakten(spiel, bericht) {
  const seite = unsereSeite(spiel);
  if (!seite || !spiel.ergebnis || spiel.nichtAngetreten || !bericht?.spiele?.length) return null;
  const sicht = (x) => (seite === 'heim' ? x : dreh(x));
  const wir = seite === 'heim' ? spiel.heim : spiel.gast;
  const die = seite === 'heim' ? spiel.gast : spiel.heim;
  const andere = seite === 'heim' ? 'gast' : 'heim';
  const [u, d] = sicht(spiel.ergebnis).split(':').map(Number);
  const z = [
    `Mannschaft TV Brühl: ${wir}${spiel.team ? ` (im Verein: ${spiel.team})` : ''}`,
    `Gegner: ${die}`,
    `Liga: ${spiel.liga || 'unbekannt'}`,
    `Datum: ${datumLang(spiel.datum)}${spiel.zeit ? `, angesetzt ${spiel.zeit} Uhr` : ''}`,
    `Spielort: ${seite === 'heim' ? 'Heimspiel des TV Brühl' : `Auswärtsspiel beim Gegner`}`,
  ];
  if (bericht.beginn && bericht.ende) z.push(`Spielbeginn ${bericht.beginn}, Spielende ${bericht.ende}`);
  z.push(`Endergebnis (TV Brühl zuerst): ${u}:${d} – ${u > d ? 'Sieg' : u < d ? 'Niederlage' : 'Unentschieden'} für den TV Brühl`, '', 'Spielverlauf in der gespielten Reihenfolge (Sätze und Stände jeweils TV Brühl zuerst):');
  let a = 0, b = 0;
  const bilanz = new Map();
  for (const e of bericht.spiele.filter((x) => x.sieger)) {
    const gewonnen = e.sieger === seite;
    gewonnen ? a++ : b++;
    if (!e.doppel) for (const p of e[seite]) { const v = bilanz.get(name(p)) || { s: 0, n: 0 }; v[gewonnen ? 's' : 'n']++; bilanz.set(name(p), v); }
    z.push(`${e.paarung} (${e.doppel ? 'Doppel' : 'Einzel'}): ${e[seite].map(name).join(' / ')} gegen ${e[andere].map(name).join(' / ')} – ${gewonnen ? 'gewonnen' : 'verloren'} ${sicht(e.saetzeStand || '')} (${e.saetze.map(sicht).join(', ')}), Zwischenstand ${a}:${b}`);
  }
  z.push('', 'Einzelbilanz der Spieler des TV Brühl: ' + [...bilanz].map(([k, v]) => `${k} ${v.s}:${v.n}`).join(', '));
  if (bericht.bemerkungen) z.push(`Bemerkung im Spielbericht: ${bericht.bemerkungen}`);
  return z.join('\n');
}

// Kurzer, stabiler Hash (FNV-1a) über Fakten, Prompt-Version und Modell.
export function faktenHash(fakten) {
  let h = 0x811c9dc5;
  for (const c of `${PROMPT_VERSION}|${MODELL}|${fakten}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16);
}

// Antwort zerlegen und prüfen: jedes Ergebnis im Text muss in den Fakten vorkommen (Schutz gegen Erfundenes).
export function antwortPruefen(text, fakten) {
  const sauber = String(text).replace(/\r/g, '').replace(/^#+\s*/gm, '').replace(/\*\*|__/g, '').trim();
  const [kopf, ...rest] = sauber.split(/\n\s*\n/);
  const ueberschrift = kopf.replace(/\n/g, ' ').trim();
  const absaetze = rest.map((x) => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  if (!ueberschrift || absaetze.length < 1) throw new Error('Antwort ohne Überschrift oder Absätze');
  const bekannt = new Set();
  for (const [, p, q] of fakten.matchAll(/(\d+):(\d+)/g)) { bekannt.add(`${+p}:${+q}`); bekannt.add(`${+q}:${+p}`); }
  for (const [m, p, q] of sauber.matchAll(/(?<![\d:.])(\d+):(\d+)(?![\d:])/g)) {
    if (+p <= 3 && +q <= 3) continue; // Satzstände innerhalb eines Spiels (z. B. 2:1-Satzführung) ergeben sich aus den Sätzen
    if (!bekannt.has(`${+p}:${+q}`)) throw new Error(`Ergebnis ${m} steht nicht im Spielbericht`);
  }
  return { ueberschrift, absaetze };
}

export async function kiSchreiben(client, fakten) {
  const r = await client.beta.messages.create({
    model: MODELL,
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium' },
    system: SYSTEM,
    messages: [{ role: 'user', content: fakten }],
  });
  if (r.stop_reason === 'refusal') throw new Error('Anfrage abgelehnt');
  if (r.stop_reason === 'max_tokens') throw new Error('Antwort abgeschnitten');
  const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
  return { ...antwortPruefen(text, fakten), modell: r.model };
}

export const kiClient = (env) => (env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 90_000 }) : null);

// Für alle Berichte (auch noch nicht genehmigte; ändert sich ein Bericht, ändert sich der Hash und der Text wird neu geschrieben): gespeicherten KI-Text nehmen oder (im Rahmen des Budgets) neu schreiben lassen.
// Rückgabe: Map meeting -> {ueberschrift, absaetze}, Zahl der Aufrufe, offene Berichte, Hinweise (ohne Namen).
export async function kiBerichte(env, berichte, { client = kiClient(env), budget = 10, jetzt = new Date() } = {}) {
  const texte = new Map();
  const hinweise = [];
  const auftraege = [];
  for (const { spiel, bericht } of berichte) {
    const fakten = kiFakten(spiel, bericht);
    if (!fakten) continue;
    const hash = faktenHash(fakten);
    const alt = await env.TT.get(`prosa:${spiel.meeting}`, 'json');
    if (alt && alt.hash === hash) { texte.set(spiel.meeting, alt); continue; }
    if (alt) texte.set(spiel.meeting, alt); // veralteten Text zeigen, bis der neue da ist
    const fehl = await env.TT.get(`prosafehler:${spiel.meeting}`, 'json');
    if (fehl && fehl.hash === hash && fehl.v === PRUEF_VERSION && fehl.n >= MAX_VERSUCHE) continue; // aufgegeben: regelbasierter Text bleibt
    auftraege.push({ meeting: spiel.meeting, fakten, hash });
  }
  if (!client) return { texte, aufrufe: 0, offen: 0, hinweise };
  const jetztDran = auftraege.slice(0, Math.max(0, budget));
  let aufrufe = 0, fehler = 0, abbruch = false;
  for (let i = 0; i < jetztDran.length && !abbruch; i += PARALLEL) {
    await Promise.all(jetztDran.slice(i, i + PARALLEL).map(async (a) => {
      aufrufe++;
      try {
        const t = await kiSchreiben(client, a.fakten);
        const eintrag = { hash: a.hash, modell: t.modell, ueberschrift: t.ueberschrift, absaetze: t.absaetze, erstellt: jetzt.toISOString() };
        await env.TT.put(`prosa:${a.meeting}`, JSON.stringify(eintrag));
        texte.set(a.meeting, eintrag);
      } catch (e) {
        fehler++;
        hinweise.push(`KI-Bericht ${a.meeting}: ${e.status ? `HTTP ${e.status}` : e.message}`);
        if (e.status === 401 || e.status === 403) { abbruch = true; return; } // Schlüssel ungültig: Lauf abbrechen
        const f = await env.TT.get(`prosafehler:${a.meeting}`, 'json');
        await env.TT.put(`prosafehler:${a.meeting}`, JSON.stringify({ hash: a.hash, v: PRUEF_VERSION, n: f && f.hash === a.hash && f.v === PRUEF_VERSION ? f.n + 1 : 1 }), { expirationTtl: 30 * 24 * 3600 });
      }
    }));
  }
  return { texte, aufrufe, offen: auftraege.length - jetztDran.length + fehler, hinweise, abbruch };
}
