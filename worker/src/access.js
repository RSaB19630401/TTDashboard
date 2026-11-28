// Prüft das Cloudflare-Access-JWT (Header Cf-Access-Jwt-Assertion) per RS256.
// Nur ein gültiges Token mit passender AUD zählt; der E-Mail-Header allein reicht nicht.
const dec = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(dec(s)));

let certCache = { at: 0, keys: [] };

export async function getCerts(teamDomain, fetchFn = fetch) {
  if (Date.now() - certCache.at < 3600_000 && certCache.keys.length) return certCache.keys;
  const res = await fetchFn(`https://${teamDomain}/cdn-cgi/access/certs`);
  const { keys } = await res.json();
  certCache = { at: Date.now(), keys };
  return keys;
}

export async function verifyAccessJwt(token, { aud, keys, now = Date.now() / 1000 }) {
  if (!token) throw new Error('kein Token');
  const [h, p, s] = token.split('.');
  const header = json(h);
  const payload = json(p);
  if (header.alg !== 'RS256') throw new Error('falscher Algorithmus');
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('unbekannter Schlüssel');
  const pub = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pub, dec(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw new Error('Signatur ungültig');
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(aud)) throw new Error('falsche AUD');
  if (payload.exp && payload.exp < now) throw new Error('Token abgelaufen');
  if (!payload.email) throw new Error('keine E-Mail im Token');
  return payload.email.toLowerCase();
}
