import test from 'node:test';
import assert from 'node:assert/strict';
import { clickttSeitenAbgleichen, BASIS } from './clicktt-seiten.mjs';

const kontext = (geholt) => ({ request: { get: async (url) => { geholt.push(url); return { ok: () => true, status: () => 200, text: async () => '<html>' + url + '</html>' }; } } });

test('holt fehlende Seiten in Runden, bis der Worker zufrieden ist', async () => {
  const geholt = [];
  const antworten = [{ fehlendeSeiten: ['clubMeetings?club=1'] }, { fehlendeSeiten: ['groupPage?group=2', 'clubMeetingReport?meeting=3'] }, { spiele: 4, berichte: 1 }];
  const gesendet = [];
  const upload = async (d, pfad) => { assert.equal(pfad, '/api/admin/clicktt'); gesendet.push(Object.keys(d.seiten)); return { ok: true, antwort: antworten.shift() }; };
  const r = await clickttSeitenAbgleichen(kontext(geholt), { pause: 0, log: () => {}, upload });
  assert.equal(r.ok, true);
  assert.equal(r.seiten, 3);
  assert.deepEqual(gesendet.map((x) => x.length), [0, 1, 3]);
  assert.ok(geholt.every((u) => u.startsWith(BASIS)));
});

test('lehnt nicht erlaubte Seiten ab', async () => {
  const upload = async () => ({ ok: true, antwort: { fehlendeSeiten: ['playerPortrait?x=1'] } });
  await assert.rejects(clickttSeitenAbgleichen(kontext([]), { pause: 0, log: () => {}, upload }), /Nicht erlaubte Seite/);
});

test('bricht ab, wenn eine Seite trotz Upload weiter fehlt', async () => {
  const upload = async () => ({ ok: true, antwort: { fehlendeSeiten: ['clubMeetings?club=1'] } });
  await assert.rejects(clickttSeitenAbgleichen(kontext([]), { pause: 0, log: () => {}, upload }), /weiter fehlend/);
});
