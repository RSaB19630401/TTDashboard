// Täglicher Abruf der öffentlichen click-TT-Seiten (Cron im Worker). Nur von robots.txt erlaubte Seiten,
// sparsam: Pausen zwischen Abrufen, Spielberichte und Spiellokale werden zwischengespeichert.
import { BASIS, VEREIN, parseVereinsspielplan, parseGruppe, parseBericht, parseSpiellokale } from './clicktt.js';
import { RANGLISTE, parseRangliste } from './mytt.js';
import { bilanzen, spielbericht, unsereSeite, mannschaftsName } from './spiele.js';
import { vorschlaegeFortschreiben } from './erfolge.js';
import { kiBerichte } from './ki.js';

export const USER_AGENT = 'TTDashboard TV Bruehl 1912 (Vereinsdashboard, 1 Abruf pro Tag)';
const MAX_ABRUFE = 40; // unter der Grenze von 50 Unteranfragen je Worker-Aufruf
const LOKAL_TTL = 30 * 24 * 3600;
// Seit 2026-12-11 lehnt click-TT Abrufe aus dem Worker mit 403 ab. Die öffentlichen Seiten holt deshalb
// der Sync auf Ralfs PC und lädt sie hoch (PUT /api/admin/clicktt). Sie liegen hier 3 Tage, damit
// Cron und Aktualisieren-Knopf fehlende Spielberichte und KI-Texte daraus nachholen können.
export const SEITEN_KEY = 'clicktt:seiten';
export const SEITEN_TTL = 3 * 24 * 3600;
const KI_MAX = 10; // KI-Berichte je Lauf

export function saisonZeitraum(jetzt = new Date()) {
  const j = jetzt.getUTCMonth() >= 6 ? jetzt.getUTCFullYear() : jetzt.getUTCFullYear() - 1;
  return { saison: `${j}/${String(j + 1).slice(2)}`, von: `01.07.${j}`, bis: `30.06.${j + 1}` };
}

export async function abrufen(env, { holen = fetch, pause = 1500, jetzt = new Date(), nurNachholen = false, ki, seiten, sammeln = false, kiBudget: kiMax = KI_MAX } = {}) {
  let abrufe = 0;
  const log = [];
  // Hochgeladene Seiten vom PC haben Vorrang; ohne sie wird click-TT direkt abgerufen.
  if (!seiten) seiten = (await env.TT.get(SEITEN_KEY, 'json')) || null;
  const fehlendeSeiten = [];
  const hole = async (pfad) => {
    if (seiten) {
      if (Object.hasOwn(seiten, pfad)) return seiten[pfad];
      fehlendeSeiten.push(pfad);
      throw new Error(`Seite fehlt (am PC „npm run sync“ ausführen): ${pfad.split('?')[0]}`);
    }
    if (abrufe >= MAX_ABRUFE) throw new Error('Abrufgrenze erreicht');
    if (abrufe++ && pause) await new Promise((r) => setTimeout(r, pause));
    const r = await holen(BASIS + pfad, { headers: { 'user-agent': USER_AGENT, accept: 'text/html' } });
    if (r.status === 403) throw new Error(`click-TT sperrt Abrufe aus der Cloud (HTTP 403 bei ${pfad.split('?')[0]}). Bitte am PC „npm run sync“ ausführen.`);
    if (!r.ok) throw new Error(`HTTP ${r.status} bei ${pfad.split('?')[0]}`);
    return r.text();
  };
  const alt = (await env.TT.get('spiele', 'json')) || null;
  const offen = alt?.offeneBerichte || [];
  // Nachhol-Läufe (zweiter/dritter Cron) tun nichts, wenn keine Berichte mehr fehlen.
  if (nurNachholen && !offen.length && !alt?.lokaleFehlen && !alt?.kiOffen) return { uebersprungen: true };

  const { saison, von, bis } = saisonZeitraum(jetzt);
  let spiele = alt?.spiele || [];
  let gruppen = alt?.gruppen || {};
  let qttrAktuell = alt?.qttrAktuell || null;
  if (!nurNachholen) {
    // Aktueller Q-TTR aller Vereinsspieler von myTischtennis (öffentlich, ohne Anmeldung)
    try {
      abrufe++;
      const r = await holen(RANGLISTE, { headers: { 'user-agent': USER_AGENT, accept: 'text/html' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const liste = parseRangliste(await r.text());
      if (liste.length) qttrAktuell = { stand: jetzt.toISOString(), spieler: liste };
      else log.push('myTischtennis-Rangliste: keine Spieler erkannt');
    } catch (e) { log.push(`myTischtennis-Rangliste: ${e.message}`); }

    const q = new URLSearchParams({ club: VEREIN.club, searchType: '1', searchTimeRangeFrom: von, searchTimeRangeTo: bis, onlyHomeMeetings: 'false', selectedTeamId: 'WONoSelectionString', searchMeetings: 'Suchen' });
    const planPfad = 'clubMeetings?' + q;
    if (sammeln && !Object.hasOwn(seiten, planPfad)) return { fehlendeSeiten: [planPfad] };
    spiele = parseVereinsspielplan(await hole(planPfad));
    if (!spiele.length) throw new Error('Vereinsspielplan leer – Seitenaufbau geändert?');
    // Tabellen je Gruppe unserer Mannschaften
    const neueGruppen = {};
    for (const s of spiele) {
      if (!s.group || !s.championship || /^Pokal/i.test(s.championship) || neueGruppen[s.group]) continue; // Pokal hat keine Tabelle
      neueGruppen[s.group] = { championship: s.championship, teams: [] };
    }
    for (const s of spiele) { const t = unsereSeite(s) === 'gast' ? s.gast : s.heim; if (s.group && neueGruppen[s.group] && !neueGruppen[s.group].teams.includes(t)) neueGruppen[s.group].teams.push(t); }
    for (const [group, g] of Object.entries(neueGruppen)) {
      try {
        const seite = parseGruppe(await hole('groupPage?' + new URLSearchParams({ championship: g.championship, group })));
        neueGruppen[group] = { ...g, liga: seite.liga, tabelle: seite.tabelle };
      } catch (e) { log.push(`Tabelle ${group}: ${e.message}`); neueGruppen[group] = { ...g, ...(gruppen[group] || {}) }; }
    }
    gruppen = neueGruppen;
  }

  // Spielberichte: neue und noch nicht genehmigte holen, genehmigte bleiben gespeichert.
  const berichte = [];
  const fehlend = [];
  for (const s of spiele.filter((x) => x.meeting && x.ergebnis)) {
    const gespeichert = await env.TT.get(`bericht:${s.meeting}`, 'json');
    if (gespeichert && gespeichert.bericht.genehmigt) { berichte.push({ spiel: s, bericht: gespeichert.bericht }); continue; }
    if (abrufe >= MAX_ABRUFE) { fehlend.push(s.meeting); if (gespeichert) berichte.push({ spiel: s, bericht: gespeichert.bericht }); continue; }
    try {
      const bericht = parseBericht(await hole('clubMeetingReport?' + new URLSearchParams({ meeting: s.meeting, championship: s.championship, club: VEREIN.club, group: s.group })));
      await env.TT.put(`bericht:${s.meeting}`, JSON.stringify({ bericht, geholt: jetzt.toISOString() }));
      berichte.push({ spiel: s, bericht });
    } catch (e) { log.push(`Bericht ${s.meeting}: ${e.message}`); fehlend.push(s.meeting); if (gespeichert) berichte.push({ spiel: s, bericht: gespeichert.bericht }); }
  }
  // Spiellokale der Heimvereine (30 Tage zwischengespeichert), nach den Berichten, damit die Berichte Vorrang haben
  const lokale = {};
  let lokaleFehlen = 0;
  for (const club of [...new Set(spiele.map((s) => s.ortClub).filter(Boolean))]) {
    let l = await env.TT.get(`lokal:${club}`, 'json');
    if (!l && abrufe < MAX_ABRUFE) {
      try { l = parseSpiellokale(await hole('clubInfoDisplay?club=' + club)); await env.TT.put(`lokal:${club}`, JSON.stringify(l), { expirationTtl: LOKAL_TTL }); } catch (e) { log.push(`Spiellokal ${club}: ${e.message}`); }
    }
    if (!l) lokaleFehlen++;
    for (const [nr, v] of Object.entries(l || {})) lokale[`${club}:${nr}`] = v;
  }

  // Upload vom PC: erst speichern, wenn alle benötigten Seiten da sind.
  if (sammeln && fehlendeSeiten.length) return { fehlendeSeiten };

  // Künftige Spiele haben noch keinen Berichts-Link und damit keine Gruppe: über Mannschaft + Ligakürzel zuordnen.
  const gruppeVon = new Map();
  for (const x of spiele) if (x.group) gruppeVon.set(`${unsereSeite(x) === 'gast' ? x.gast : x.heim}|${x.liga}`, x.group);
  for (const x of spiele) if (!x.group) x.group = gruppeVon.get(`${unsereSeite(x) === 'gast' ? x.gast : x.heim}|${x.liga}`) || null;
  // Anzeigename unserer Mannschaft (Erwachsene II, Jugend 15 …) aus dem vollen Liganamen der Gruppe
  for (const x of spiele) {
    x.liga = gruppen[x.group]?.liga || x.liga;
    x.team = mannschaftsName(x.liga, unsereSeite(x) === 'gast' ? x.gast : x.heim);
  }
  for (const g of Object.values(gruppen)) g.team = mannschaftsName(g.liga, g.teams?.[0]);
  // Herbstmeister/Meister für den Reiter „Erfolge“ vormerken, solange die Tabelle den Rundenstand zeigt.
  // Nicht bei Nachhol-Läufen: deren Tabellen sind alt und gehören nach dem 1. Juli zur Vorsaison.
  if (!nurNachholen) {
    const vorher = (await env.TT.get('vorschlaege', 'json')) || {};
    const vorschlaege = vorschlaegeFortschreiben(vorher, gruppen, spiele, saison);
    if (JSON.stringify(vorschlaege) !== JSON.stringify(vorher)) await env.TT.put('vorschlaege', JSON.stringify(vorschlaege));
  }
  // Erzählende Berichte von Claude (nach dem Setzen von liga/team, damit der Prompt die Anzeigenamen kennt).
  // Budget: höchstens 10 je Lauf und unter der Grenze von 50 Unteranfragen je Worker-Aufruf.
  const kiBudget = Math.min(kiMax, 48 - abrufe);
  const kiOpt = { budget: kiBudget, jetzt };
  if (ki !== undefined) kiOpt.client = ki;
  const kiErg = await kiBerichte(env, berichte, kiOpt);
  abrufe += kiErg.aufrufe;
  log.push(...kiErg.hinweise);
  const nachMeeting = new Map(berichte.map((b) => [b.spiel.meeting, b.bericht]));
  const ergebnis = {
    saison, stand: jetzt.toISOString(), abrufe, hinweise: log,
    spiele: spiele.map((s) => {
      const b = nachMeeting.get(s.meeting);
      return b ? { ...s, liga: gruppen[s.group]?.liga || s.liga, bericht: spielbericht(s, b, kiErg.texte.get(s.meeting)), einzel: b.spiele } : { ...s, liga: gruppen[s.group]?.liga || s.liga };
    }),
    gruppen, lokale, bilanzen: bilanzen(berichte), offeneBerichte: fehlend, lokaleFehlen, qttrAktuell, kiOffen: kiErg.abbruch ? 0 : kiErg.offen,
  };
  await env.TT.put('spiele', JSON.stringify(ergebnis));
  return { abrufe, spiele: spiele.length, berichte: berichte.length, offen: fehlend.length, lokaleFehlen, kiTexte: kiErg.texte.size, kiOffen: kiErg.offen, hinweise: log };
}
