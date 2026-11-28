import { writeFile, mkdir } from 'node:fs/promises';
import { CLUB, USER_AGENT } from './config.mjs';
import { parseClubMeetings } from './parse.mjs';

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`${res.status} bei ${url}`);
  return res.text();
}

const meetingsUrl = `${CLUB.base}/clubMeetings?club=${CLUB.clickttClubId}`;
const meetings = parseClubMeetings(await get(meetingsUrl));
if (meetings.length === 0) throw new Error('Keine Spiele gefunden – Seitenstruktur geändert?');

await mkdir('data', { recursive: true });
await writeFile('data/meetings.json', JSON.stringify({
  club: CLUB.name, source: meetingsUrl, updatedAt: new Date().toISOString(), meetings,
}, null, 2));
console.log(`${meetings.length} Spiele gespeichert.`);
