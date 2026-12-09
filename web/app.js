const list = document.getElementById('list');
const stand = document.getElementById('stand');

async function load() {
  try {
    const res = await fetch('../data/meetings.json', { cache: 'no-store' });
    const d = await res.json();
    stand.textContent = `Stand: ${new Date(d.updatedAt).toLocaleString('de-DE')}`;
    list.replaceChildren(...d.meetings.map((m) => {
      const el = document.createElement('div');
      el.className = 'm';
      el.innerHTML = `<div class="meta"></div><div></div>`;
      el.children[0].textContent = `${m.weekday} ${m.date} ${m.time} · ${m.league}`;
      el.children[1].textContent = `${m.home} – ${m.guest} ${m.result}`;
      return el;
    }));
  } catch (e) {
    stand.textContent = 'Noch keine Daten vorhanden.';
  }
}
document.getElementById('reload').onclick = load;
load();
