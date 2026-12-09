import test from 'node:test';
import assert from 'node:assert';
import { youtubeInfo, pruefeVideo, START_VIDEOS, videosSortieren } from '../src/videos.js';

test('YouTube-Adressen werden erkannt, inklusive Startzeit', () => {
  assert.deepEqual(youtubeInfo('https://www.youtube.com/watch?v=zcAUackUYjQ&list=PL1&t=249s'), { id: 'zcAUackUYjQ', start: 249 });
  assert.deepEqual(youtubeInfo('https://youtu.be/XsrF3-dKD_A?t=1m5s'), { id: 'XsrF3-dKD_A', start: 65 });
  assert.deepEqual(youtubeInfo('https://www.youtube.com/shorts/abcdefghijk'), { id: 'abcdefghijk', start: 0 });
  assert.equal(youtubeInfo('https://www.bing.com/videos/riverview/relatedvideo?q=x'), null);
  assert.equal(youtubeInfo('javascript:alert(1)'), null);
  assert.equal(youtubeInfo('kein link'), null);
});

test('Startliste: 15 abspielbare Videos mit eindeutigen IDs', () => {
  assert.equal(START_VIDEOS.length, 15);
  assert.equal(new Set(START_VIDEOS.map((v) => v.id)).size, 15);
  for (const v of START_VIDEOS) { assert.ok(youtubeInfo(v.url), v.titel); assert.deepEqual(pruefeVideo(v).titel, v.titel); }
});

test('Eingaben werden geprüft', () => {
  assert.throws(() => pruefeVideo({ titel: '', url: 'https://x.de', kategorie: 'Technik' }), /Titel/);
  assert.throws(() => pruefeVideo({ titel: 'a', url: 'https://x.de', kategorie: 'Quatsch' }), /Kategorie/);
  assert.throws(() => pruefeVideo({ titel: 'a', url: 'javascript:alert(1)', kategorie: 'Technik' }), /https/);
  assert.throws(() => pruefeVideo({ titel: 'a', url: 'http://x.de', kategorie: 'Technik' }), /https/);
  const v = pruefeVideo({ titel: '  Block  ', url: 'https://x.de/v', kategorie: 'Taktik', faehigkeiten: ['A', 'A', ''] });
  assert.deepEqual(v, { titel: 'Block', beschreibung: '', kategorie: 'Taktik', url: 'https://x.de/v', faehigkeiten: ['A'] });
});

test('Sortierung: Technik vor Athletik vor Allgemein, dann Titel', () => {
  const s = videosSortieren(START_VIDEOS).map((v) => v.kategorie);
  assert.equal(s[0], 'Technik'); assert.equal(s.at(-1), 'Allgemein');
});
