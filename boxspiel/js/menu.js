// Kleine Helfer für Menü, Dialoge und Speicher
export const $ = id => document.getElementById(id);
export const showDialog = id => { if (!$(id).open) $(id).showModal(); };
export const closeAll = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
export const storage = {
  get(k, fallback, scope='localStorage') {
    try { return JSON.parse(window[scope].getItem('box-'+k)) ?? fallback; }
    catch { return fallback; }
  },
  set(k,v,scope='localStorage') {
    try { window[scope].setItem('box-'+k, JSON.stringify(v)); } catch { /* Die Sitzung funktioniert auch ohne Speicher. */ }
  },
};
