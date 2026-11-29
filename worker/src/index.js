import { encryptJson, decryptJson } from './crypto.js';
import { getCerts, verifyAccessJwt } from './access.js';
import { HTML } from './ui.js';

// KV-Schema (Namespace TT):
//   user:<email>  -> {"role":"admin"} | {"role":"captain","teams":["Herren I"]}
//   pins:<team>   -> verschlüsselt: [{date, home, guest, code, pin}]
//   log:<iso>:<email> -> Abrufprotokoll (90 Tage)
const LOG_TTL = 90 * 24 * 3600;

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
  const user = await env.TT.get(`user:${email}`, 'json');
  if (!user) return reply(403, { error: 'nicht freigegeben' });

  const teams = user.role === 'admin'
    ? (await env.TT.list({ prefix: 'pins:' })).keys.map((k) => k.name.slice(5))
    : (user.teams || []);

  if (url.pathname === '/api/me') return reply(200, { email, role: user.role, teams });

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

export default { fetch: (request, env) => handle(request, env) };
