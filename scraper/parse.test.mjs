import test from 'node:test';
import assert from 'node:assert';
import { parseClubMeetings } from './parse.mjs';

const html = `<table class="result-set">
<tr><th>Tag</th></tr>
<tr><td>Sa.</td><td>05.12.2026</td><td>18:00</td><td>E Kr Li</td><td>TV Brühl</td><td>TTC Walldorf</td><td><a href="/x/clubMeetingReport?meeting=1">9:5</a></td></tr>
<tr><td></td><td></td><td>19:30</td><td>E Kr Kl B</td><td>TV Brühl III</td><td>TSV Mauer</td><td></td></tr>
</table>`;

test('parst Spiele und übernimmt Datum der Vorzeile', () => {
  const r = parseClubMeetings(html);
  assert.equal(r.length, 2);
  assert.equal(r[0].home, 'TV Brühl');
  assert.equal(r[0].result, '9:5');
  assert.ok(r[0].reportLink.includes('meeting=1'));
  assert.equal(r[1].date, '05.12.2026');
});
