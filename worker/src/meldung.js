// Logik für die Mannschaftsmeldung: Umstellen per Positionsangabe und Prüfung der Q-TTR-Reihenfolge.
// Datenmodell: { mannschaften: [{ name, gruppe, spieler: [{ name, qttr, einstufung? }] }] }
// einstufung: vom Verband vergebener Wert für Spieler ohne Q-TTR (z. B. Neuzugang); die App schätzt nie selbst.
// Position „2.3“ = 2. Mannschaft (in Reihenfolge der Liste), 3. Spieler.

// DTTB-WO H 2.3 (Erwachsene): Reihenfolge innerhalb einer Mannschaft frei, solange sich die Q-TTR
// um nicht mehr als 35 Punkte unterscheiden; mannschaftsübergreifend 50 Punkte.
export const TOLERANZ = { innerhalb: 35, uebergreifend: 50 };

// Maßgeblicher Wert für die Reihenfolge: Q-TTR, sonst die Einstufung durch den Verband, sonst null.
export function spielstaerke(s) {
  if (typeof s.qttr === 'number') return { wert: s.qttr, einstufung: false };
  if (typeof s.einstufung === 'number') return { wert: s.einstufung, einstufung: true };
  return null;
}

// Spieler, für die weder Q-TTR noch Einstufung vorliegt (werden bei der Prüfung übersprungen).
export function ohneWert(meldung) {
  const out = [];
  meldung.mannschaften.forEach((t, i) => t.spieler.forEach((s, p) => { if (!spielstaerke(s)) out.push({ pos: `${i + 1}.${p + 1}`, name: s.name }); }));
  return out;
}

export function lesePosition(text) {
  const m = /^\s*(\d{1,2})\s*[.,]\s*(\d{1,2})\s*$/.exec(String(text));
  if (!m) throw new Error(`„${text}“ ist keine Position (Beispiel: 1.6)`);
  return { mannschaft: Number(m[1]), platz: Number(m[2]) };
}

export const kopie = (meldung) => ({ ...meldung, mannschaften: meldung.mannschaften.map((m) => ({ ...m, spieler: [...m.spieler] })) });

// Verschiebt einen Spieler; in der alten Mannschaft schließt sich die Lücke, in der neuen rücken die anderen nach.
export function verschiebe(meldung, von, nach) {
  const a = lesePosition(von);
  const z = lesePosition(nach);
  const neu = kopie(meldung);
  const quelle = neu.mannschaften[a.mannschaft - 1];
  if (!quelle) throw new Error(`Mannschaft ${a.mannschaft} gibt es nicht`);
  if (a.platz < 1 || a.platz > quelle.spieler.length) throw new Error(`Position ${von} ist nicht besetzt`);
  const ziel = neu.mannschaften[z.mannschaft - 1];
  if (!ziel) throw new Error(`Mannschaft ${z.mannschaft} gibt es nicht`);
  const [spieler] = quelle.spieler.splice(a.platz - 1, 1);
  const max = ziel.spieler.length + 1;
  if (z.platz < 1 || z.platz > max) {
    quelle.spieler.splice(a.platz - 1, 0, spieler);
    throw new Error(`Position ${nach} ist nicht möglich, höchstens ${z.mannschaft}.${max}`);
  }
  ziel.spieler.splice(z.platz - 1, 0, spieler);
  return neu;
}

// Liefert alle Verstöße: ein weiter hinten gemeldeter Spieler darf höchstens um die Toleranz
// mehr Q-TTR haben als ein weiter vorne gemeldeter (innerhalb der Mannschaft bzw. gegenüber
// allen Spielern höherer Mannschaften derselben Gruppe). Ohne Q-TTR zählt die Einstufung durch den
// Verband; Spieler ganz ohne Wert werden übersprungen (siehe ohneWert).
export function pruefe(meldung, toleranz = TOLERANZ) {
  const verstoesse = [];
  const ms = meldung.mannschaften;
  for (let i = 0; i < ms.length; i++) {
    ms[i].spieler.forEach((hinten, p) => {
      const h = spielstaerke(hinten);
      if (!h) return;
      for (let j = 0; j <= i; j++) {
        if ((ms[j].gruppe || '') !== (ms[i].gruppe || '')) continue;
        const grenze = j === i ? toleranz.innerhalb : toleranz.uebergreifend;
        const bis = j === i ? p : ms[j].spieler.length;
        for (let q = 0; q < bis; q++) {
          const vorne = ms[j].spieler[q];
          const v = spielstaerke(vorne);
          if (!v) continue;
          const diff = h.wert - v.wert;
          if (diff > grenze) {
            verstoesse.push({
              hinten: `${i + 1}.${p + 1}`, vorne: `${j + 1}.${q + 1}`,
              text: `${hinten.name} (${i + 1}.${p + 1}, ${h.wert}${h.einstufung ? ' Einstufung' : ''}) hat ${diff} Punkte mehr als ${vorne.name} (${j + 1}.${q + 1}, ${v.wert}${v.einstufung ? ' Einstufung' : ''}), erlaubt sind ${grenze}`,
            });
          }
        }
      }
    });
  }
  return verstoesse;
}
