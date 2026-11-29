// AES-GCM-Verschlüsselung der PIN-Daten. Schlüssel: Secret PIN_KEY (32 Byte, base64).
const b64 = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))),
  dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
};

async function key(pinKeyB64) {
  const raw = b64.dec(pinKeyB64);
  if (raw.length !== 32) throw new Error('PIN_KEY muss 32 Byte (base64) lang sein');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptJson(pinKeyB64, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pinKeyB64),
    new TextEncoder().encode(JSON.stringify(obj)));
  return `${b64.enc(iv)}.${b64.enc(ct)}`;
}

export async function decryptJson(pinKeyB64, blob) {
  const [iv, ct] = blob.split('.').map(b64.dec);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(pinKeyB64), ct);
  return JSON.parse(new TextDecoder().decode(pt));
}
