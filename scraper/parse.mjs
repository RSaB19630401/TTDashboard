import * as cheerio from 'cheerio';

const clean = (s) => s.replace(/\s+/g, ' ').trim();

// Parst die Tabelle "Spielbetrieb und Ergebnisse" (wa/clubMeetings).
// Spaltenreihenfolge ist anhand echter Seiten noch zu verifizieren.
export function parseClubMeetings(html) {
  const $ = cheerio.load(html);
  const rows = [];
  let lastDate = '';
  $('table.result-set tr').each((_, tr) => {
    const tds = $(tr).find('td');
    if (tds.length < 6) return;
    const cell = (i) => clean($(tds[i]).text());
    const date = cell(1) || lastDate;
    lastDate = date;
    const reportLink = $(tr).find('a[href*="clubMeetingReport"]').attr('href') || null;
    rows.push({
      weekday: cell(0),
      date,
      time: cell(2),
      league: cell(3),
      home: cell(4),
      guest: cell(5),
      result: tds.length > 6 ? cell(tds.length - 1) : '',
      reportLink,
    });
  });
  return rows;
}
