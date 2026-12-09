// Logik für die Mannschaftsmeldung: Umstellen per Positionsangabe und Prüfung der Q-TTR-Reihenfolge.
// Datenmodell: { mannschaften: [{ name, gruppe, spieler: [{ name, qttr }] }] }
// Position „2.3“ = 2. Mannschaft (in Reihenfolge der Liste), 3. Spieler.

export const TOLERANZ = { innerhalb: 30, uebergreifend: 50 };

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
// allen Spielern höherer Mannschaften derselben Gruppe). Spieler ohne Q-TTR werden übersprungen.
export function pruefe(meldung, toleranz = TOLERANZ) {
  const verstoesse = [];
  const ms = meldung.mannschaften;
  for (let i = 0; i < ms.length; i++) {
    ms[i].spieler.forEach((hinten, p) => {
      if (typeof hinten.qttr !== 'number') return;
      for (let j = 0; j <= i; j++) {
        if ((ms[j].gruppe || '') !== (ms[i].gruppe || '')) continue;
        const grenze = j === i ? toleranz.innerhalb : toleranz.uebergreifend;
        const bis = j === i ? p : ms[j].spieler.length;
        for (let q = 0; q < bis; q++) {
          const vorne = ms[j].spieler[q];
          if (typeof vorne.qttr !== 'number') continue;
          const diff = hinten.qttr - vorne.qttr;
          if (diff > grenze) {
            verstoesse.push({
              hinten: `${i + 1}.${p + 1}`, vorne: `${j + 1}.${q + 1}`,
              text: `${hinten.name} (${i + 1}.${p + 1}, ${hinten.qttr}) hat ${diff} Punkte mehr als ${vorne.name} (${j + 1}.${q + 1}, ${vorne.qttr}), erlaubt sind ${grenze}`,
            });
          }
        }
      }
    });
  }
  return verstoesse;
}
