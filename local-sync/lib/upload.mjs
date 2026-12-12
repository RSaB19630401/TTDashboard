import { ladenOptional } from './zugang.mjs';

// Lädt {Mannschaft: [Spiele]} verschlüsselt zum PIN-Dienst hoch.
// Adresse (als Benutzer) und Upload-Token (als Passwort) liegen unter "pindienst".
export async function hochladen(daten, pfad = '/api/admin/pins') {
  const z = ladenOptional('pindienst');
  if (!z) return { ok: false, grund: 'Kein PIN-Dienst eingerichtet (npm run zugang -- pindienst).' };
  const res = await fetch(new URL(pfad, z.benutzer), {
    method: 'PUT',
    headers: { authorization: `Bearer ${z.passwort}`, 'content-type': 'application/json' },
    body: JSON.stringify(daten),
  });
  if (!res.ok) return { ok: false, grund: `HTTP ${res.status}${await res.text().then((t) => ': ' + t.slice(0, 200), () => '')}` };
  return { ok: true, antwort: await res.json().catch(() => null) };
}
