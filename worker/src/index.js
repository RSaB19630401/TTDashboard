import { encryptJson, decryptJson } from './crypto.js';
import { getCerts, verifyAccessJwt } from './access.js';
import { HTML } from './ui.js';
import { ICON_PNG } from './icon.js';
import { abrufen, SEITEN_KEY, SEITEN_TTL } from './abruf.js';
import { ics, mannschaftsName } from './spiele.js';
import { pruefeTurnierEintrag, MAX_EINTRAEGE } from './turniere.js';
import { pruefeErfolg, offeneVorschlaege, MAX_ERFOLGE } from './erfolge.js';
import { pruefeVideo, START_VIDEOS, MAX_VIDEOS } from './videos.js';

// KV-Schema (Namespace TT):
//   user:<email>  -> {"role":"admin"} | {"role":"captain","teams":["Herren I"]}
//   pins:<team>   -> verschlüsselt: [{date, home, guest, code, pin}]
//   pinstand      -> Zeitpunkt (ISO) des letzten PIN-Uploads
//   ttr           -> verschlüsselt: {stand, spieler:[{name, ttr, dRang}]} (myTischtennis Premium, vom PC-Sync)
//   ttrstatus     -> {status:"ok"|"abgelaufen"|"fehler", seit, zuletzt, stand, grund?} letzter TTR-Versuch des PC-Syncs
//   log:<iso>:<email> -> Abrufprotokoll (90 Tage)
//   stammdaten    -> {"mitglieder":[{"name","email","rolle":"admin"|"mannschaftsfuehrer"|"spieler"}],
//                     "mannschaften":[{"team":"Erwachsene","fuehrer":[{"name":"…","email":"…"}]}]}
//                    Alle Mitglieder und eingetragenen Mannschaftsführer sehen alles (auch alle PINs).
//                    Rolle "admin" (oder KV user:<email> {role:admin}) darf zusätzlich Stammdaten und Meldung ändern.
//                    Ältere Stände mit "alle":[…] werden beim Laden als Mitglieder mit Rolle "spieler" übernommen.
//   audit:<iso>:<email> -> Änderungsprotokoll der Stammdaten (365 Tage)
//   spieler       -> verschlüsselt: {saison, qttr:{stichtage, spieler}, meldungen:{vorrunde, rueckrunde}} (vom lokalen Sync)
//   spiele        -> öffentliche click-TT-Daten (Spielplan, Tabellen, Berichte, Bilanzen), täglich per Cron
//   bericht:<meeting> -> zwischengespeicherter Spielbericht; lokal:<club> -> Spiellokale (30 Tage)
//   kalender:token -> geheimer Teil der Kalender-Abo-Adresse /kalender/<token>.ics (ohne Access, nur öffentliche Termine)
//   plan:<runde>  -> Meldungsentwurf des Admins: {gruppen:[{klasse, mannschaften:[{name, spieler}]}], geaendert, von}
//   turniere      -> manuell erfasste Turnierplatzierungen: [{id, turnier, datum, ort, art, wettbewerb, klasse, spieler, partner, platz, von, angelegt, geaendert?}]
//                    alle Freigeschalteten tragen ein und ändern eigene Einträge, Admins alles (Ralf 2026-12-09)
//   erfolge       -> besondere Saisonergebnisse (Reiter Erfolge): [{id, saison, datum|'', art, wer, wettbewerb, ergebnis, notiz, turnierId?, vorschlagId?, von, angelegt, geaendert?}]
//                    lesen alle, pflegen nur Admins; turnierId = aus „Turniere“ übernommen (Ralf 2026-12-22)
//   vorschlaege   -> Herbstmeister/Meister aus den Tabellen: {<id>: {id, saison, datum, art, wer, wettbewerb, ergebnis, notiz} | {id, verworfen, von}}
//                    schreibt der Abruf; Admins bestätigen (wird Eintrag in erfolge) oder verwerfen
//   videos        -> Lehrvideos (Reiter Training): [{id, titel, beschreibung, kategorie, url, faehigkeiten, quelle?, von?, angelegt?, geaendert?}]
//                    fehlt der Schlüssel, gilt START_VIDEOS (einmalige Kopie aus TT-Training); lesen alle, pflegen nur Admins (Ralf 2026-12-09)
//   plan:<runde>:veroeffentlicht -> vom Admin veröffentlichter Stand des Entwurfs (für alle Mitglieder sichtbar)
const LOG_TTL = 90 * 24 * 3600;
const AUDIT_TTL = 365 * 24 * 3600;
const ROLLEN = ['admin', 'mannschaftsfuehrer', 'spieler'];
const EMAIL = /^[^\s@<>"']{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

async function ladeStammdaten(env) {
  const s = (await env.TT.get('stammdaten', 'json')) || {};
  const mitglieder = s.mitglieder || (s.alle || []).map((p) => ({ ...p, rolle: 'spieler' }));
  return { mitglieder, mannschaften: s.mannschaften || [] };
}

// Prüft und normalisiert die Stammdaten. Wirft bei ungültigen Eingaben einen lesbaren Fehler.
function pruefePerson(f, wo) {
  const name = String(f?.name ?? '').trim().slice(0, 80);
  const email = String(f?.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) throw new Error(`${wo}: E-Mail „${email}“ ist ungültig`);
  return { name, email };
}

export function pruefeStammdaten(eingabe) {
  const roh = eingabe?.mitglieder ?? [];
  if (!Array.isArray(roh) || roh.length > 200) throw new Error('Mitgliederliste ist ungültig oder zu lang (höchstens 200)');
  const emails = new Set();
  const mitglieder = roh.map((f) => {
    const p = pruefePerson(f, 'Mitglieder');
    if (emails.has(p.email)) throw new Error(`Mitglieder: E-Mail „${p.email}“ ist doppelt`);
    emails.add(p.email);
    const rolle = ROLLEN.includes(f?.rolle) ? f.rolle : null;
    if (!rolle) throw new Error(`Mitglieder: Rolle für „${p.email}“ fehlt`);
    const spieler = String(f?.spieler ?? '').trim().slice(0, 80);
    return { ...p, rolle, ...(spieler ? { spieler } : {}) };
  });
  const liste = eingabe && eingabe.mannschaften;
  if (!Array.isArray(liste) || liste.length > 50) throw new Error('Liste der Mannschaften fehlt oder ist zu lang');
  const gesehen = new Set();
  const mannschaften = liste.map((m, i) => {
    const team = String(m?.team ?? '').trim();
    if (!team || team.length > 60) throw new Error(`Zeile ${i + 1}: Mannschaft fehlt`);
    if (gesehen.has(team)) throw new Error(`Mannschaft „${team}“ ist doppelt`);
    gesehen.add(team);
    const fuehrer = (Array.isArray(m.fuehrer) ? m.fuehrer : []).slice(0, 5).map((f) => pruefePerson(f, team));
    return { team, fuehrer };
  });
  return { mitglieder, mannschaften };
}

// Namensabgleich Mitgliederliste ("Max Muster") ↔ click-TT-Meldung ("Muster, Max"): Reihenfolge, Groß-/Kleinschreibung,
// Umlaute und Satzzeichen spielen keine Rolle.
export function namensSchluessel(name) {
  return String(name || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z]+/).filter(Boolean).sort().join(' ');
}

// Meldung der laufenden Runde: Januar bis Juli Rückrunde (falls schon vorhanden), sonst Vorrunde.
export function laufendeMeldung(meldungen, jetzt = new Date()) {
  const m = jetzt.getUTCMonth();
  return ((m <= 6 && meldungen?.rueckrunde) || meldungen?.vorrunde || meldungen?.rueckrunde) || [];
}

// Mannschaften, in denen eine Person gemeldet ist (über den Namen oder das Feld "spieler"), plus Mannschaften als Mannschaftsführer.
export function meineMannschaften(email, stamm, meldung) {
  const mitglied = stamm.mitglieder.find((m) => m.email === email);
  const teams = new Set(stamm.mannschaften.filter((m) => m.fuehrer.some((f) => f.email === email)).map((m) => m.team));
  const schluessel = mitglied ? namensSchluessel(mitglied.spieler || mitglied.name) : '';
  if (schluessel) {
    for (const g of meldung) for (const t of g.mannschaften) {
      if (t.spieler.some((sp) => namensSchluessel(sp.name) === schluessel)) teams.add(t.name);
    }
  }
  return [...teams];
}

const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function handle(request, env, deps = {}) {
  const url = new URL(request.url);

  // Upload vom lokalen Sync auf Ralfs Rechner (eigenes Token, nicht über Access).
  if (url.pathname === '/api/admin/pins' && request.method === 'PUT') {
    const auth = request.headers.get('authorization') || '';
    if (!timingSafeEqual(auth, `Bearer ${env.UPLOAD_TOKEN}`)) return reply(401, { error: 'nicht berechtigt' });
    const byTeam = await request.json();
    for (const [team, games] of Object.entries(byTeam)) {
      if (!Array.isArray(games)) return reply(400, { error: `ungültige Daten für ${team}` });
      await env.TT.put(`pins:${team}`, await encryptJson(env.PIN_KEY, games));
    }
    // Zeitpunkt des letzten Uploads, damit die App einen veralteten Stand anzeigen kann.
    await env.TT.put('pinstand', new Date().toISOString());
    return reply(200, { ok: true, teams: Object.keys(byTeam).length });
  }

  // Öffentliche click-TT-Seiten vom PC-Sync (click-TT sperrt Abrufe aus dem Worker seit 2026-12-11).
  // Antwort nennt fehlende Seiten; der Sync holt sie und schickt alles erneut, bis nichts mehr fehlt.
  if (url.pathname === '/api/admin/clicktt' && request.method === 'PUT') {
    const auth = request.headers.get('authorization') || '';
    if (!timingSafeEqual(auth, `Bearer ${env.UPLOAD_TOKEN}`)) return reply(401, { error: 'nicht berechtigt' });
    const body = await request.json().catch(() => null);
    const seiten = body?.seiten;
    if (!seiten || typeof seiten !== 'object' || Object.values(seiten).some((v) => typeof v !== 'string')) return reply(400, { error: 'ungültige Seiten' });
    try {
      // KI-Texte schreibt der nächtliche Cron aus den gespeicherten Seiten (sonst dauert der Upload zu lange).
      const r = await (deps.abrufen || abrufen)(env, { seiten, sammeln: true, kiBudget: 0 });
      if (!r.fehlendeSeiten) await env.TT.put(SEITEN_KEY, JSON.stringify(seiten), { expirationTtl: SEITEN_TTL });
      return reply(200, r);
    } catch (e) { return reply(502, { error: e.message }); }
  }

  if (url.pathname === '/api/admin/spieler' && request.method === 'PUT') {
    const auth = request.headers.get('authorization') || '';
    if (!timingSafeEqual(auth, `Bearer ${env.UPLOAD_TOKEN}`)) return reply(401, { error: 'nicht berechtigt' });
    const daten = await request.json();
    if (typeof daten !== 'object' || !daten || typeof daten.meldungen !== 'object') return reply(400, { error: 'ungültige Daten' });
    // Fehlende Teile (z. B. noch keine Rückrunden-Meldung) nicht mit leeren Werten überschreiben.
    const alt = await env.TT.get('spieler');
    const vorher = alt ? await decryptJson(env.PIN_KEY, alt) : { meldungen: {} };
    const neu = { ...vorher, ...daten, meldungen: { ...vorher.meldungen, ...daten.meldungen }, stand: new Date().toISOString() };
    await env.TT.put('spieler', await encryptJson(env.PIN_KEY, neu));
    return reply(200, { ok: true });
  }

  // Kalender-Abo: Kalender-Apps können sich nicht per E-Mail-Code anmelden. Deshalb eigener Pfad
  // (in Cloudflare Access ausgenommen), geschützt durch ein zufälliges Token. Enthält nur öffentliche Termine.
  const kal = url.pathname.match(/^\/kalender\/([A-Za-z0-9-]{20,})\.ics$/);
  if (kal && request.method === 'GET') {
    const token = await env.TT.get('kalender:token');
    if (!token || !timingSafeEqual(kal[1], token)) return new Response('nicht gefunden', { status: 404 });
    const d = (await env.TT.get('spiele', 'json')) || { spiele: [], lokale: {} };
    const team = url.searchParams.get('team');
    const unser = (s) => s.team || mannschaftsName(s.liga, /^TV Brühl\b/.test(s.gast) ? s.gast : s.heim);
    const auswahl = team ? d.spiele.filter((s) => unser(s) === team) : d.spiele;
    return new Response(ics(auswahl, d.lokale), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'max-age=3600' } });
  }

  // Tagesaktueller TTR (myTischtennis Premium) vom PC-Sync, verschlüsselt gespeichert.
  if (url.pathname === '/api/admin/ttr' && request.method === 'PUT') {
    const auth = request.headers.get('authorization') || '';
    if (!timingSafeEqual(auth, `Bearer ${env.UPLOAD_TOKEN}`)) return reply(401, { error: 'nicht berechtigt' });
    const d = await request.json().catch(() => null);
    if (!Array.isArray(d?.spieler) || !d.spieler.length || d.spieler.some((s) => typeof s?.name !== 'string' || !Number.isFinite(s?.ttr))) return reply(400, { error: 'ungültige Daten' });
    const jetzt = new Date().toISOString();
    await env.TT.put('ttr', await encryptJson(env.PIN_KEY, { stand: jetzt, spieler: d.spieler.map((s) => ({ name: s.name.slice(0, 80), ttr: s.ttr, dRang: s.dRang ?? null })) }));
    await env.TT.put('ttrstatus', JSON.stringify({ status: 'ok', seit: jetzt, zuletzt: jetzt, stand: jetzt }));
    return reply(200, { ok: true, spieler: d.spieler.length });
  }
  // PC-Sync meldet, dass er den TTR nicht holen konnte (z. B. myTischtennis-Sitzung abgelaufen).
  // Die letzten TTR-Werte bleiben erhalten; das Dashboard zeigt einen Hinweis mit ihrem Stand.
  if (url.pathname === '/api/admin/ttr-status' && request.method === 'PUT') {
    const auth = request.headers.get('authorization') || '';
    if (!timingSafeEqual(auth, `Bearer ${env.UPLOAD_TOKEN}`)) return reply(401, { error: 'nicht berechtigt' });
    const d = await request.json().catch(() => null);
    if (!['abgelaufen', 'fehler'].includes(d?.status)) return reply(400, { error: 'ungültiger Status' });
    const alt = await env.TT.get('ttrstatus', 'json');
    const letzterTtrStand = async () => { const b = await env.TT.get('ttr'); return b ? (await decryptJson(env.PIN_KEY, b)).stand : null; };
    const jetzt = new Date().toISOString();
    const status = { status: d.status, seit: alt?.status === d.status ? alt.seit : jetzt, zuletzt: jetzt, stand: alt?.stand || await letzterTtrStand() };
    if (typeof d.grund === 'string' && d.grund) status.grund = d.grund.slice(0, 200);
    await env.TT.put('ttrstatus', JSON.stringify(status));
    return reply(200, { ok: true });
  }

  if (url.pathname === '/apple-touch-icon.png' && request.method === 'GET') {
    return new Response(Uint8Array.from(atob(ICON_PNG), (c) => c.charCodeAt(0)), { headers: { 'content-type': 'image/png', 'cache-control': 'max-age=604800' } });
  }

  if (url.pathname === '/' && request.method === 'GET') {
    // Seite selbst enthält keine Daten; Zugriff regelt Cloudflare Access, Daten prüft /api.
    return new Response(HTML, { headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      // frame-src: Lehrvideos laufen erst nach Klick im datensparsamen YouTube-Player (youtube-nocookie.com).
      'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src https://www.youtube-nocookie.com",
      'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
    } });
  }
  if (!url.pathname.startsWith('/api/')) return reply(404, { error: 'nicht gefunden' });

  let email;
  try {
    const keys = deps.keys || await getCerts(env.ACCESS_TEAM_DOMAIN);
    email = await verifyAccessJwt(request.headers.get('cf-access-jwt-assertion'), { aud: env.ACCESS_AUD, keys });
  } catch {
    return reply(401, { error: 'nicht angemeldet' });
  }
  const stamm = await ladeStammdaten(env);
  const eintrag = await env.TT.get(`user:${email}`, 'json');
  const mitglied = stamm.mitglieder.find((m) => m.email === email);
  // Admin: fest in KV (kann nicht über die Stammdaten ausgesperrt werden) oder Rolle "admin" in der Mitgliederliste.
  const isAdmin = eintrag?.role === 'admin' || mitglied?.rolle === 'admin';
  const istFuehrer = stamm.mannschaften.some((m) => m.fuehrer.some((f) => f.email === email));
  const freigegeben = isAdmin || !!mitglied || istFuehrer || !!eintrag;
  if (!freigegeben) return reply(403, { error: 'nicht freigegeben' });
  const alleTeams = async () => (await env.TT.list({ prefix: 'pins:' })).keys.map((k) => k.name.slice(5));
  // Ralfs Entscheidung (2026-12-07): alle freigeschalteten Mitglieder sehen alle Mannschaften inkl. Spielcodes und PINs.
  const teams = await alleTeams();
  const role = isAdmin ? 'admin' : 'mitglied';

  const ladeSpieler = async () => {
    const blob = await env.TT.get('spieler');
    return blob ? decryptJson(env.PIN_KEY, blob) : null;
  };

  if (url.pathname === '/api/me') {
    const d = await ladeSpieler();
    const vorschlaege = isAdmin ? offeneVorschlaege(await env.TT.get('vorschlaege', 'json'), (await env.TT.get('erfolge', 'json')) || []).length : 0;
    return reply(200, { email, role, teams, vorschlaege, pinStand: await env.TT.get('pinstand'), ttrStatus: await env.TT.get('ttrstatus', 'json'), meine: meineMannschaften(email, stamm, laufendeMeldung(d?.meldungen)) });
  }

  if (url.pathname === '/api/qttr' && request.method === 'GET') {
    const d = await ladeSpieler();
    const ttrBlob = await env.TT.get('ttr');
    const ttr = ttrBlob ? await decryptJson(env.PIN_KEY, ttrBlob) : null;
    return reply(200, { ...(d?.qttr ? { ...d.qttr, saison: d.saison, stand: d.stand } : { stichtage: [], spieler: [] }), ttr });
  }

  const gleicheHerkunft = () => request.headers.get('origin') === url.origin;

  if (url.pathname === '/api/meldung/veroeffentlichen') {
    if (!isAdmin) return reply(403, { error: 'nur für Admin' });
    if (!gleicheHerkunft()) return reply(403, { error: 'ungültige Herkunft' });
    const runde = url.searchParams.get('runde') === 'rueckrunde' ? 'rueckrunde' : 'vorrunde';
    if (request.method === 'POST') {
      const plan = await env.TT.get(`plan:${runde}`, 'json');
      if (!plan) return reply(409, { error: 'Bitte den Entwurf zuerst speichern' });
      const pub = { ...plan, veroeffentlicht: new Date().toISOString(), veroeffentlichtVon: email };
      await env.TT.put(`plan:${runde}:veroeffentlicht`, JSON.stringify(pub));
      return reply(200, pub);
    }
    if (request.method === 'DELETE') {
      await env.TT.delete(`plan:${runde}:veroeffentlicht`);
      return reply(200, { ok: true });
    }
    return reply(405, { error: 'nicht erlaubt' });
  }

  if (url.pathname === '/api/meldung') {
    const runde = url.searchParams.get('runde') === 'rueckrunde' ? 'rueckrunde' : 'vorrunde';
    if (request.method === 'GET') {
      const d = await ladeSpieler();
      const veroeffentlicht = await env.TT.get(`plan:${runde}:veroeffentlicht`, 'json');
      // Mitglieder sehen nur den veröffentlichten Stand, Admins ihren Arbeitsentwurf.
      const plan = isAdmin ? await env.TT.get(`plan:${runde}`, 'json') : veroeffentlicht;
      return reply(200, {
        runde, saison: d?.saison, stand: d?.stand,
        clicktt: d?.meldungen?.[runde] || null,
        vorrunde: runde === 'rueckrunde' ? d?.meldungen?.vorrunde || null : undefined,
        qttr: d?.qttr || null, plan, darfBearbeiten: isAdmin,
        veroeffentlicht: veroeffentlicht ? { am: veroeffentlicht.veroeffentlicht, von: isAdmin ? veroeffentlicht.veroeffentlichtVon : undefined } : null,
      });
    }
    if (request.method === 'PUT') {
      if (!isAdmin) return reply(403, { error: 'nur für Admin' });
      if (request.headers.get('origin') !== url.origin
        || !(request.headers.get('content-type') || '').startsWith('application/json')) {
        return reply(403, { error: 'ungültige Herkunft' });
      }
      const body = await request.json();
      if (!Array.isArray(body?.gruppen) || JSON.stringify(body).length > 200_000) return reply(400, { error: 'ungültiger Entwurf' });
      const plan = { gruppen: body.gruppen, geaendert: new Date().toISOString(), von: email };
      await env.TT.put(`plan:${runde}`, JSON.stringify(plan));
      return reply(200, plan);
    }
    if (request.method === 'DELETE') {
      if (!isAdmin) return reply(403, { error: 'nur für Admin' });
      if (request.headers.get('origin') !== url.origin) return reply(403, { error: 'ungültige Herkunft' });
      await env.TT.delete(`plan:${runde}`);
      return reply(200, { ok: true });
    }
    return reply(405, { error: 'nicht erlaubt' });
  }

  // Turnierergebnisse: lesen alle, eintragen alle, ändern/löschen eigene Einträge, Admins alles.
  const turnierPfad = url.pathname.match(/^\/api\/turniere(?:\/([a-f0-9-]{36}))?$/);
  if (turnierPfad) {
    const id = turnierPfad[1];
    const liste = (await env.TT.get('turniere', 'json')) || [];
    const fuerAnzeige = (e) => ({ ...e, von: isAdmin ? e.von : undefined, geaendertVon: isAdmin ? e.geaendertVon : undefined, darf: isAdmin || e.von === email });
    if (request.method === 'GET' && !id) return reply(200, { eintraege: liste.map(fuerAnzeige), istAdmin: isAdmin });
    if (!gleicheHerkunft() || (request.method !== 'DELETE' && !(request.headers.get('content-type') || '').startsWith('application/json'))) {
      return reply(403, { error: 'ungültige Herkunft' });
    }
    if (request.method === 'POST' && !id) {
      if (liste.length >= MAX_EINTRAEGE) return reply(409, { error: 'Zu viele Einträge' });
      let e;
      try { e = pruefeTurnierEintrag(await request.json()); } catch (err) { return reply(400, { error: err.message }); }
      const neu = { id: crypto.randomUUID(), ...e, von: email, angelegt: new Date().toISOString() };
      liste.push(neu);
      await env.TT.put('turniere', JSON.stringify(liste));
      return reply(200, fuerAnzeige(neu));
    }
    if (!id) return reply(405, { error: 'nicht erlaubt' });
    const i = liste.findIndex((e) => e.id === id);
    if (i < 0) return reply(404, { error: 'Eintrag nicht gefunden' });
    if (!isAdmin && liste[i].von !== email) return reply(403, { error: 'Nur eigene Einträge ändern' });
    const alt = liste[i];
    if (request.method === 'PUT') {
      let e;
      try { e = pruefeTurnierEintrag(await request.json()); } catch (err) { return reply(400, { error: err.message }); }
      liste[i] = { ...alt, ...e, geaendert: new Date().toISOString(), geaendertVon: email };
    } else if (request.method === 'DELETE') {
      liste.splice(i, 1);
    } else return reply(405, { error: 'nicht erlaubt' });
    await env.TT.put('turniere', JSON.stringify(liste));
    await env.TT.put(`audit:${new Date().toISOString()}:${email}`, JSON.stringify({ turnier: { vorher: alt, nachher: request.method === 'PUT' ? liste[i] : null } }), { expirationTtl: AUDIT_TTL });
    return reply(200, request.method === 'PUT' ? fuerAnzeige(liste[i]) : { ok: true });
  }

  // Erfolge: lesen alle, anlegen/ändern/löschen nur Admins.
  const vorschlagPfad = url.pathname.match(/^\/api\/erfolge\/vorschlag\/([A-Za-z0-9_-]{3,60})$/);
  if (vorschlagPfad) {
    if (!isAdmin) return reply(403, { error: 'nur für Admin' });
    if (request.method !== 'DELETE') return reply(405, { error: 'nicht erlaubt' });
    if (!gleicheHerkunft()) return reply(403, { error: 'ungültige Herkunft' });
    const v = (await env.TT.get('vorschlaege', 'json')) || {};
    const id = vorschlagPfad[1];
    if (!Object.hasOwn(v, id)) return reply(404, { error: 'Vorschlag nicht gefunden' });
    const alt = v[id];
    v[id] = { id, verworfen: new Date().toISOString(), von: email };
    await env.TT.put('vorschlaege', JSON.stringify(v));
    await env.TT.put(`audit:${new Date().toISOString()}:${email}`, JSON.stringify({ vorschlag: { vorher: alt, nachher: v[id] } }), { expirationTtl: AUDIT_TTL });
    return reply(200, { ok: true });
  }
  const erfolgPfad = url.pathname.match(/^\/api\/erfolge(?:\/([a-f0-9-]{36}))?$/);
  if (erfolgPfad) {
    const id = erfolgPfad[1];
    const liste = (await env.TT.get('erfolge', 'json')) || [];
    // Wer etwas eingetragen hat (E-Mail), sehen nur Admins.
    if (request.method === 'GET' && !id) return reply(200, { eintraege: isAdmin ? liste : liste.map(({ von, geaendertVon, ...e }) => e), istAdmin: isAdmin, ...(isAdmin ? { vorschlaege: offeneVorschlaege(await env.TT.get('vorschlaege', 'json'), liste) } : {}) });
    if (!isAdmin) return reply(403, { error: 'nur für Admin' });
    if (!gleicheHerkunft() || (request.method !== 'DELETE' && !(request.headers.get('content-type') || '').startsWith('application/json'))) {
      return reply(403, { error: 'ungültige Herkunft' });
    }
    let alt = null, neu = null;
    if (request.method === 'POST' && !id) {
      if (liste.length >= MAX_ERFOLGE) return reply(409, { error: 'Zu viele Einträge' });
      let body, e;
      try { body = await request.json(); e = pruefeErfolg(body); } catch (err) { return reply(400, { error: err.message }); }
      const turnierId = /^[a-f0-9-]{36}$/.test(body.turnierId || '') ? body.turnierId : null;
      if (turnierId && liste.some((x) => x.turnierId === turnierId)) return reply(409, { error: 'Dieses Turnierergebnis ist schon übernommen' });
      const vorschlagId = /^[A-Za-z0-9_-]{3,60}$/.test(body.vorschlagId || '') ? body.vorschlagId : null;
      if (vorschlagId && liste.some((x) => x.vorschlagId === vorschlagId)) return reply(409, { error: 'Dieser Vorschlag ist schon bestätigt' });
      neu = { id: crypto.randomUUID(), ...e, ...(turnierId ? { turnierId } : {}), ...(vorschlagId ? { vorschlagId } : {}), von: email, angelegt: new Date().toISOString() };
      liste.push(neu);
    } else {
      if (!id) return reply(405, { error: 'nicht erlaubt' });
      const i = liste.findIndex((e) => e.id === id);
      if (i < 0) return reply(404, { error: 'Eintrag nicht gefunden' });
      alt = liste[i];
      if (request.method === 'PUT') {
        let e;
        try { e = pruefeErfolg(await request.json()); } catch (err) { return reply(400, { error: err.message }); }
        neu = liste[i] = { ...alt, ...e, geaendert: new Date().toISOString(), geaendertVon: email };
      } else if (request.method === 'DELETE') {
        liste.splice(i, 1);
      } else return reply(405, { error: 'nicht erlaubt' });
    }
    await env.TT.put('erfolge', JSON.stringify(liste));
    await env.TT.put(`audit:${new Date().toISOString()}:${email}`, JSON.stringify({ erfolg: { vorher: alt, nachher: neu } }), { expirationTtl: AUDIT_TTL });
    return reply(200, neu || { ok: true });
  }

  // Lehrvideos: lesen alle, anlegen/ändern/löschen nur Admins.
  const videoPfad = url.pathname.match(/^\/api\/videos(?:\/([A-Za-z0-9-]{3,36}))?$/);
  if (videoPfad) {
    const id = videoPfad[1];
    const liste = (await env.TT.get('videos', 'json')) || START_VIDEOS.map((v) => ({ ...v }));
    if (request.method === 'GET' && !id) return reply(200, { videos: liste, istAdmin: isAdmin });
    if (!isAdmin) return reply(403, { error: 'nur für Admin' });
    if (!gleicheHerkunft() || (request.method !== 'DELETE' && !(request.headers.get('content-type') || '').startsWith('application/json'))) {
      return reply(403, { error: 'ungültige Herkunft' });
    }
    let alt = null, neu = null;
    if (request.method === 'POST' && !id) {
      if (liste.length >= MAX_VIDEOS) return reply(409, { error: 'Zu viele Videos' });
      let v;
      try { v = pruefeVideo(await request.json()); } catch (err) { return reply(400, { error: err.message }); }
      neu = { id: crypto.randomUUID(), ...v, von: email, angelegt: new Date().toISOString() };
      liste.push(neu);
    } else {
      if (!id) return reply(405, { error: 'nicht erlaubt' });
      const i = liste.findIndex((v) => v.id === id);
      if (i < 0) return reply(404, { error: 'Video nicht gefunden' });
      alt = liste[i];
      if (request.method === 'PUT') {
        let v;
        try { v = pruefeVideo(await request.json()); } catch (err) { return reply(400, { error: err.message }); }
        neu = liste[i] = { ...alt, ...v, geaendert: new Date().toISOString(), geaendertVon: email };
      } else if (request.method === 'DELETE') {
        liste.splice(i, 1);
      } else return reply(405, { error: 'nicht erlaubt' });
    }
    await env.TT.put('videos', JSON.stringify(liste));
    await env.TT.put(`audit:${new Date().toISOString()}:${email}`, JSON.stringify({ video: { vorher: alt, nachher: neu } }), { expirationTtl: AUDIT_TTL });
    return reply(200, neu || { ok: true });
  }

  if (url.pathname === '/api/spiele' && request.method === 'GET') {
    // Öffentliche Spieldaten: alle Angemeldeten sehen alles.
    const d = await env.TT.get('spiele', 'json');
    let token = await env.TT.get('kalender:token');
    if (!token) { token = crypto.randomUUID(); await env.TT.put('kalender:token', token); }
    return reply(200, { ...(d || { spiele: [], gruppen: {}, lokale: {}, bilanzen: [] }), kalender: `${url.origin}/kalender/${token}.ics`, darfAbrufen: isAdmin });
  }

  if (url.pathname === '/api/abruf' && request.method === 'POST') {
    if (!isAdmin) return reply(403, { error: 'nur für Admin' });
    if (request.headers.get('origin') !== url.origin) return reply(403, { error: 'ungültige Herkunft' });
    try { return reply(200, await (deps.abrufen || abrufen)(env, { nurNachholen: url.searchParams.get('nachholen') === '1' })); } catch (e) { return reply(502, { error: e.message }); }
  }

  if (url.pathname === '/api/stammdaten') {
    if (!isAdmin) return reply(403, { error: 'nur für Admin' });
    if (request.method === 'GET') {
      // Für das Auswahlfeld „Spieler in click-TT“: alle gemeldeten Namen und die heutige Zuordnung je Mitglied.
      const d = await ladeSpieler();
      const meldung = laufendeMeldung(d?.meldungen);
      const namen = new Set();
      for (const r of ['vorrunde', 'rueckrunde']) for (const g of d?.meldungen?.[r] || []) for (const t of g.mannschaften) for (const sp of t.spieler) namen.add(sp.name);
      const zuordnung = Object.fromEntries(stamm.mitglieder.map((m) => [m.email, meineMannschaften(m.email, stamm, meldung)]));
      return reply(200, { ...stamm, bekannteTeams: await alleTeams(), spielerNamen: [...namen].sort((a, b) => a.localeCompare(b, 'de')), zuordnung });
    }
    if (request.method === 'PUT') {
      // Schutz gegen Fremdseiten: nur gleiche Herkunft und JSON (erzwingt CORS-Preflight).
      if (request.headers.get('origin') !== url.origin
        || !(request.headers.get('content-type') || '').startsWith('application/json')) {
        return reply(403, { error: 'ungültige Herkunft' });
      }
      let neu;
      try { neu = pruefeStammdaten(await request.json()); } catch (e) { return reply(400, { error: e.message }); }
      await env.TT.put('stammdaten', JSON.stringify(neu));
      await env.TT.put(`audit:${new Date().toISOString()}:${email}`, JSON.stringify({ vorher: stamm, nachher: neu }), { expirationTtl: AUDIT_TTL });
      return reply(200, neu);
    }
    return reply(405, { error: 'nicht erlaubt' });
  }

  if (url.pathname === '/api/pins' && request.method === 'GET') {
    const out = {};
    for (const team of teams) {
      const blob = await env.TT.get(`pins:${team}`);
      if (blob) out[team] = await decryptJson(env.PIN_KEY, blob);
    }
    await env.TT.put(`log:${new Date().toISOString()}:${email}`, JSON.stringify({ teams }), { expirationTtl: LOG_TTL });
    return reply(200, out);
  }
  return reply(404, { error: 'nicht gefunden' });
}

export default {
  fetch: (request, env) => handle(request, env),
  // Cron (wrangler.toml): erster Lauf holt alles, weitere Läufe holen nur noch fehlende Spielberichte nach.
  scheduled: (event, env, ctx) => ctx.waitUntil(abrufen(env, { nurNachholen: event.cron !== '10 3 * * *' })
    .then((r) => console.log('Abruf', JSON.stringify(r)), (e) => console.error('Abruf fehlgeschlagen', e.message))),
};
