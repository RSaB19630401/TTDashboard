// Zugangsdaten nur in der Windows-Anmeldeinformationsverwaltung (bzw. macOS-Schlüsselbund).
import { Entry } from '@napi-rs/keyring';

const SERVICE = 'TTDashboard';

export function speichern(dienst, benutzer, passwort) {
  new Entry(SERVICE, `${dienst}:benutzer`).setPassword(benutzer);
  new Entry(SERVICE, `${dienst}:passwort`).setPassword(passwort);
}

export function laden(dienst) {
  const benutzer = new Entry(SERVICE, `${dienst}:benutzer`).getPassword();
  const passwort = new Entry(SERVICE, `${dienst}:passwort`).getPassword();
  if (!benutzer || !passwort) throw new Error(`Keine Zugangsdaten für ${dienst}. Bitte zuerst "npm run zugang" ausführen.`);
  return { benutzer, passwort };
}

// Wie laden(), liefert aber null statt Fehler, wenn nichts hinterlegt ist.
export function ladenOptional(dienst) {
  try { return laden(dienst); } catch { return null; }
}
