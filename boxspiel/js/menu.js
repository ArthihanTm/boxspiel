// Kleine Helfer für Seite und Speicher.
export const $ = id => document.getElementById(id);
export const showDialog = id => { if (!$(id).open) $(id).showModal(); };
export const closeAll = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };

// Pro Sammlung ein Tabstopp. Pfeile folgen auch nach Filtern oder Drehen
// des Bildschirms den sichtbaren Reihen. Erst Enter / Leertaste wählt aus.
// row: Alles hängt nebeneinander an einer Stange
export function tileKeys(grid, above, row = false) {
  function start(button) {
    const first = !button || button.hidden ? grid.querySelector('button:not([hidden])') : button;
    for (const b of grid.children) b.tabIndex = b === first ? 0 : -1;
  }
  grid.addEventListener('focusin', e => start(e.target));
  grid.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const items = [...grid.children].filter(b => !b.hidden);
    const i = items.indexOf(e.target);
    if (i < 0) return;
    e.preventDefault();
    const cols = row ? items.length : getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    if (i < cols && e.key === 'ArrowUp' && above && !above.hidden) { above.focus(); return; }
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - cols, ArrowDown: i + cols, Home: 0, End: items.length - 1 };
    items[next[e.key]]?.focus();
  });
  return start;
}
export const storage = {
  get(k, fallback, scope='localStorage') {
    try { return JSON.parse(window[scope].getItem('box-'+k)) ?? fallback; }
    catch { return fallback; }
  },
  set(k,v,scope='localStorage') {
    try { window[scope].setItem('box-'+k, JSON.stringify(v)); } catch { /* Die Sitzung funktioniert auch ohne Speicher. */ }
  },
};
