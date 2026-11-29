// Aktuelle Saison im Format "2026/27"; Saisonwechsel zum 1. Juli.
export function aktuelleSaison(d = new Date()) {
  const j = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${j}/${String((j + 1) % 100).padStart(2, '0')}`;
}
