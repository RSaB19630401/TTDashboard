import { encryptJson, decryptJson } from './crypto.js';
import { getCerts, verifyAccessJwt } from './access.js';
import { HTML } from './ui.js';
import { abrufen } from './abruf.js';
import { ics, mannschaftsName } from './spiele.js';

// KV-Schema (Namespace TT):
//   user:<email>  -> {"role":"admin"} | {"role":"captain","teams":["Herren I"]}
//   pins:<team>   -> verschlüsselt: [{date, home, guest, code, pin}]
//   log:<iso>:<email> -> Abrufprotokoll (90 Tage)
//   stammdaten    -> {"mannschaften":[{"team":"Erwachsene","fuehrer":[{"name":"…","email":"…"}]}]}
//                    Mannschaftsführer erhalten Zugang zu den Mannschaften, bei denen sie eingetragen sind.
//                    "alle":[{"name","email"}] sehen alle Mannschaften (ohne Stammdaten-Bearbeitung).
//   audit:<iso>:<email> -> Änderungsprotokoll der Stammdaten (365 Tage)
//   spieler       -> verschlüsselt: {saison, qttr:{stichtage, spieler}, meldungen:{vorrunde, rueckrunde}} (vom lokalen Sync)
//   spiele        -> öffentliche click-TT-Daten (Spielplan, Tabellen, Berichte, Bilanzen), täglich per Cron
//   bericht:<meeting> -> zwischengespeicherter Spielbericht; lokal:<club> -> Spiellokale (30 Tage)
//   kalender:token -> geheimer Teil der Kalender-Abo-Adresse /kalender/<token>.ics (ohne Access, nur öffentliche Termine)
//   plan:<runde>  -> Meldungsentwurf des Admins: {gruppen:[{klasse, mannschaften:[{name, spieler}]}], geaendert, von}
const LOG_TTL = 90 * 24 * 3600;
const AUDIT_TTL = 365 * 24 * 3600;
const EMAIL = /^[^\s@<>"']{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

async function ladeStammdaten(env) {
  const s = (await env.TT.get('stammdaten', 'json')) || {};
  return { alle: s.alle || [], mannschaften: s.mannschaften || [] };
}

// Prüft und normalisiert die Stammdaten. Wirft bei ungültigen Eingaben einen lesbaren Fehler.
function pruefePerson(f, wo) {
  const name = String(f?.name ?? '').trim().slice(0, 80);
  const email = String(f?.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) throw new Error(`${wo}: E-Mail „${email}“ ist ungültig`);
  return { name, email };
}

export function pruefeStammdaten(eingabe) {
  const alleRoh = eingabe?.alle ?? [];
  if (!Array.isArray(alleRoh) || alleRoh.length > 20) throw new Error('Liste „Zugriff auf alle“ ist ungültig');
  const alle = alleRoh.map((f) => pruefePerson(f, 'Zugriff auf alle'));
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
  return { alle, mannschaften };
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
    return reply(200, { ok: true, teams: Object.keys(byTeam).length });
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
    await env.TT.put('ttr', await encryptJson(env.PIN_KEY, { stand: new Date().toISOString(), spieler: d.spieler.map((s) => ({ name: s.name.slice(0, 80), ttr: s.ttr, dRang: s.dRang ?? null })) }));
    return reply(200, { ok: true, spieler: d.spieler.length });
  }

  if (url.pathname === '/' && request.method === 'GET') {
    // Seite selbst enthält keine Daten; Zugriff regelt Cloudflare Access, Daten prüft /api.
    return new Response(HTML, { headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'",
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
  const isAdmin = eintrag?.role === 'admin';
  const ausStamm = stamm.mannschaften.filter((m) => m.fuehrer.some((f) => f.email === email)).map((m) => m.team);
  const alleTeams = async () => (await env.TT.list({ prefix: 'pins:' })).keys.map((k) => k.name.slice(5));
  const siehtAlle = isAdmin || stamm.alle.some((f) => f.email === email);
  const teams = siehtAlle ? await alleTeams()
    : [...new Set([...(eintrag?.teams || []), ...ausStamm])];
  if (!siehtAlle && !teams.length) return reply(403, { error: 'nicht freigegeben' });
  const role = isAdmin ? 'admin' : siehtAlle ? 'alle' : 'captain';

  if (url.pathname === '/api/me') return reply(200, { email, role, teams });

  const ladeSpieler = async () => {
    const blob = await env.TT.get('spieler');
    return blob ? decryptJson(env.PIN_KEY, blob) : null;
  };

  if (url.pathname === '/api/qttr' && request.method === 'GET') {
    const d = await ladeSpieler();
    const ttrBlob = await env.TT.get('ttr');
    const ttr = ttrBlob ? await decryptJson(env.PIN_KEY, ttrBlob) : null;
    return reply(200, { ...(d?.qttr ? { ...d.qttr, saison: d.saison, stand: d.stand } : { stichtage: [], spieler: [] }), ttr });
  }

  if (url.pathname === '/api/meldung') {
    if (!siehtAlle) return reply(403, { error: 'nicht freigegeben' });
    const runde = url.searchParams.get('runde') === 'rueckrunde' ? 'rueckrunde' : 'vorrunde';
    if (request.method === 'GET') {
      const d = await ladeSpieler();
      const plan = await env.TT.get(`plan:${runde}`, 'json');
      return reply(200, {
        runde, saison: d?.saison, stand: d?.stand,
        clicktt: d?.meldungen?.[runde] || null,
        vorrunde: runde === 'rueckrunde' ? d?.meldungen?.vorrunde || null : undefined,
        qttr: d?.qttr || null, plan, darfBearbeiten: isAdmin,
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
    if (request.method === 'GET') return reply(200, { ...stamm, bekannteTeams: await alleTeams() });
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
