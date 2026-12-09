// Nachgebaute Ausschnitte öffentlicher click-TT-Seiten. Alle Namen sind Platzhalter.
export const W = 'https://battv.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa/';
export const spielerLink = (person, club, name) => `<a href="${W}playerPortrait?federation=BaTTV&amp;season=2026%2F27&amp;person=${person}&amp;club=${club}">${name}</a>`;

export const VEREINSPLAN = `<table class="result-set"><tr><th>Tag</th><th>Datum</th><th>Zeit</th><th>Ort</th><th>Nr.</th><th>Liga</th><th>Heimmannschaft</th><th>Gastmannschaft</th><th>Spiele</th><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th></tr>
<tr><td class="right"> Do </td><td class="left"> 17.09.2026 </td><td class="left" title="verlegt, ursprünglicher Termin: Mi. 16.09.2026 20:00"> 19:40 &nbsp;v &nbsp;</td><td><a href="${W}clubInfoDisplay?club=6590" title="Spiellokalnummer (Heimverein)">(1)</a></td><td class="center"></td><td>E Kr Kl B</td><td> Gastgeber A VI </td><td> TV Brühl III </td><td class="center"><a href="${W}clubMeetingReport?meeting=16095692&amp;championship=SK+Bz.+HD+26%2F27&amp;club=6817&amp;group=523495"><span> 5:5 </span></a></td><td class="center">&nbsp;</td><td><span></span></td><td class="right"></td></tr>
<tr><td class="right"> Fr </td><td class="left"> 18.09.2026 </td><td class="left"> 20:30 </td><td><a href="${W}clubInfoDisplay?club=6817">(1)</a></td><td class="center"></td><td>E Kr Li</td><td> TV Brühl </td><td> Gast B II </td><td class="center"><a href="${W}clubMeetingReport?meeting=16093688&amp;championship=SK+Bz.+HD+26%2F27&amp;club=6817&amp;group=523368"><span> 10:0 </span></a></td><td class="center">&nbsp;</td><td><span></span></td><td class="right"><img src="/icons/check.gif" /></td></tr>
<tr><td class="right"> Sa </td><td class="left"> 26.09.2026 </td><td class="left"> 10:00 </td><td><a href="${W}clubInfoDisplay?club=6817">(1)</a></td><td class="center"></td><td>Ju 15 Kr Li</td><td> TV Brühl II </td><td> Gast C </td><td nowrap="nowrap" alt="Mannschaft nicht angetreten" class="center" title="Mannschaft nicht angetreten"><a href="${W}clubMeetingReport?meeting=16308094&amp;championship=SK+Bz.+HD+26%2F27&amp;club=6817&amp;group=523409"><span> 10:0 </span></a></td><td class="center" title="Mannschaft nicht angetreten">NA&nbsp;</td><td></td><td></td></tr>
<tr><td class="right"> Fr </td><td class="left"> 11.12.2026 </td><td class="left"> 20:00 </td><td><a href="${W}clubInfoDisplay?club=6817">(1)</a></td><td class="center"></td><td>E Kr Li</td><td> TV Brühl </td><td> Gast D </td><td class="center"></td><td class="center">&nbsp;</td><td><span></span></td><td class="right"></td></tr>
</table>`;

export const GRUPPE = `<h1>
 Spielklassen Bezirk Heidelberg 2026/27
 <br />
 Erwachsene Kreisliga Staffel 2
 <br />
 Tabelle und Spielplan (Aktuell)
 </h1>
<table class="result-set"><tr><th>&nbsp;</th><th>Rang</th><th>Mannschaft</th><th>Begegnungen</th><th>S</th><th>U</th><th>N</th><th>Spiele</th><th>+/-</th><th>Punkte</th></tr>
<tr><td><img src="/icons/up_11x11.gif" /></td><td align="center">1</td><td><a href="${W}teamPortrait?teamtable=1">TV Brühl </a></td><td align="center">8</td><td align="center">7</td><td align="center">1</td><td align="center">0</td><td align="center"><span> 60:20 </span></td><td align="center">+40</td><td align="center">15:1</td></tr>
<tr><td><img src="/icons/up_grey_11x11.gif" /></td><td align="center">2</td><td><a href="${W}teamPortrait?teamtable=2">Gast B II</a></td><td align="center">8</td><td align="center">6</td><td align="center">1</td><td align="center">1</td><td align="center"><span> 54:26 </span></td><td align="center">+28</td><td align="center">13:3</td></tr>
<tr><td></td><td align="center">3</td><td>Gast D</td><td align="center">8</td><td align="center">1</td><td align="center">0</td><td align="center">7</td><td align="center"><span> 20:60 </span></td><td align="center">-40</td><td align="center">2:14</td></tr>
</table>
<table class="result-set"><tr><th>Tag</th><th>Datum</th><th>Zeit</th><th>Ort</th><th>Heimmannschaft</th><th>Gastmannschaft</th><th>Spiele</th><th></th><th></th><th></th></tr>
<tr><td class="right"> Do </td><td class="left"> 26.11.2026 </td><td class="left"> 19:45 </td><td><a href="${W}clubInfoDisplay?club=6634">(1)</a></td><td> Gast E </td><td> Gast F </td><td class="center"><a href="${W}groupMeetingReport?meeting=16093666&amp;group=523368"><span> 7:3 </span></a></td><td></td><td></td><td></td></tr>
<tr><td class="right"></td><td class="left"></td><td class="left"> 20:00 </td><td><a href="${W}clubInfoDisplay?club=6817">(1)</a></td><td> TV Brühl </td><td> Gast D </td><td class="center"></td><td></td><td></td><td></td></tr>
</table>`;

export const zeile = (paar, heim, gast, saetze, stand, spiel) => `<tr><td align="center" valign="middle">${paar}</td><td>${heim}</td><td>${gast}</td>${[0, 1, 2, 3, 4].map((i) => `<td align="center"> ${saetze[i] || ''} </td>`).join('')}<td align="center"> ${stand} </td><td align="center"> ${spiel} </td></tr>`;
export const B = (id, n) => spielerLink(id, '6817', n);
export const G = (id, n) => spielerLink(id, '6776', n);
export const BERICHT = `<h1>
 Spielklassen Bezirk Heidelberg 2026/27
 <br />
 Erwachsene Kreisliga Staffel 2
 <br />
 TV Brühl
 -
 Gast B II
 ,&nbsp;18.09.2026,
 20:30&nbsp;Uhr</h1>
<h2>Spielbericht</h2>
<table class="result-set"><tr><th>&nbsp;</th><th>TV Brühl</th><th>Gast B II</th><th>1. Satz</th><th>2. Satz</th><th>3. Satz</th><th>4. Satz</th><th>5. Satz</th><th>Sätze</th><th>Spiele</th></tr>
${zeile('D1-D1', `${B(1, 'Muster, Anna')}<br />${B(2, 'Beispiel, Ben')}`, `${G(11, 'Gegner, Gert')}<br />${G(12, 'Gegner, Gabi')}`, ['11:7', '11:7', '11:8'], '3:0', '1:0')}
${zeile('D2-D2', `${B(3, 'Test, Tom')}<br />${B(4, 'Probe, Paula')}`, `${G(13, 'Gegner, Gus')}<br />${G(14, 'Gegner, Gina')}`, ['9:11', '8:11', '11:9', '5:11'], '1:3', '0:1')}
<tr><td colspan="11">&nbsp;</td></tr>
${zeile('1-2', B(1, 'Muster, Anna'), G(12, 'Gegner, Gabi'), ['11:7', '11:6', '11:2'], '3:0', '1:0')}
${zeile('2-1', B(2, 'Beispiel, Ben'), G(11, 'Gegner, Gert'), ['11:9', '9:11', '11:13', '11:4', '12:10'], '3:2', '1:0')}
${zeile('1-1', B(1, 'Muster, Anna'), G(11, 'Gegner, Gert'), ['11:5', '11:5', '11:5'], '3:0', '1:0')}
${zeile('3-3', B(3, 'Test, Tom'), G(13, 'Gegner, Gus'), ['5:11', '5:11', '5:11'], '0:3', '0:1')}
<tr><td colspan="3">&nbsp;</td><td align="center" colspan="5"> Bälle:&nbsp;356:231 &nbsp;</td><td align="center"><b> 30:3 </b></td><td align="center"><b> 4:2 </b></td></tr>
</table>
<p>Spielbeginn: 20:30 Uhr - Spielende: 22:15 Uhr</p>
<p>Bemerkungen: </p>
<p>Spielbericht durch Spielleiter genehmigt.</p>`;
