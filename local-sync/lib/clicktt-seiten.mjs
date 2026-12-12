// Öffentliche click-TT-Seiten (Spielplan, Tabellen, Spielberichte, Spiellokale) für das Dashboard.
// Seit 2026-12-11 lehnt click-TT Abrufe aus dem Cloudflare-Worker ab (HTTP 403). Deshalb holt der Sync
// die Seiten hier im Browser-Kontext und lädt sie hoch. Welche Seiten nötig sind, sagt der Worker:
// Er antwortet mit "fehlendeSeiten", bis alles da ist. Nur von robots.txt erlaubte Seiten.
import { hochladen } from './upload.mjs';

export const BASIS = 'https://battv.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/';
const ERLAUBT = /^(clubMeetings|groupPage|groupPools|clubMeetingReport|clubInfoDisplay)\?/;

export async function clickttSeitenAbgleichen(context, { pause = 1500, runden = 5, log = console.log, upload = hochladen } = {}) {
  const seiten = {};
  for (let runde = 1; runde <= runden; runde++) {
    const r = await upload({ seiten }, '/api/admin/clicktt');
    if (!r.ok) return { ok: false, grund: r.grund };
    const fehlend = r.antwort?.fehlendeSeiten;
    if (!fehlend?.length) return { ok: true, ergebnis: r.antwort, seiten: Object.keys(seiten).length };
    log(`  click-TT: ${fehlend.length} Seite(n) holen (Runde ${runde})`);
    for (const pfad of fehlend) {
      if (!ERLAUBT.test(pfad)) throw new Error(`Nicht erlaubte Seite angefordert: ${pfad.split('?')[0]}`);
      if (Object.hasOwn(seiten, pfad)) throw new Error(`Seite trotz Upload weiter fehlend: ${pfad.split('?')[0]}`);
      const res = await context.request.get(BASIS + pfad);
      if (!res.ok()) throw new Error(`HTTP ${res.status()} bei ${pfad.split('?')[0]}`);
      seiten[pfad] = await res.text();
      await new Promise((ok) => setTimeout(ok, pause));
    }
  }
  return { ok: false, grund: `nach ${runden} Runden noch Seiten offen` };
}
