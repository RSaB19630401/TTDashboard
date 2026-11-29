// Bereinigt aufgezeichnete Schritte: keine Eingabewerte, keine Query-Parameter mit Tokens.
const GEHEIM = /(token|code|session|sid|pass|pin|auth|state|nonce|ticket|wosid)/i;

export function bereinigeUrl(u) {
  try {
    const url = new URL(u);
    for (const k of [...url.searchParams.keys()]) if (GEHEIM.test(k)) url.searchParams.set(k, '***');
    url.hash = '';
    return url.toString();
  } catch { return '***'; }
}

export function bereinigeSchritt(s) {
  const out = { typ: s.typ };
  if (s.url) out.url = bereinigeUrl(s.url);
  if (s.text) out.text = String(s.text).slice(0, 80);
  for (const k of ['tag', 'id', 'name', 'inputTyp', 'rolle']) if (s[k]) out[k] = String(s[k]).slice(0, 80);
  if (s.href) out.href = bereinigeUrl(s.href);
  return out; // bewusst kein "value"
}
