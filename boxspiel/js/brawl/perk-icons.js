// Gezeichnete Symbole der Perks, 64 × 64, im Stil der Waffenbilder: dicke Kontur, flache Farben.
const drop = (x, y, s, c = '#ff3b52') => `<path fill="${c}" d="M${x} ${y}c${4 * s} ${6 * s} ${6 * s} ${9 * s} ${6 * s} ${13 * s}a${6 * s} ${6 * s} 0 0 1-${12 * s} 0c0-${4 * s} ${2 * s}-${7 * s} ${6 * s}-${13 * s}Z"/>`;
const bone = (x, y, a, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path fill="#fff6e3" d="M-14-4a6 6 0 1 1 3-7 6 6 0 0 1 3 7h16a6 6 0 1 1 3-4 6 6 0 1 1 0 8 6 6 0 1 1-3 4H-8a6 6 0 1 1-6-1 6 6 0 0 1 0-7Z"/></g>`;
const heart = (x, y, s, c = '#ff3b52') => `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="M0 14C-13 5-15-1-14-6c1-8 11-9 14-1 3-8 13-7 14 1 1 5-1 11-14 20Z"/>`;
const bomb = (x, y, r, c = '#3a3560') => `<path fill="none" d="M${x + r * .6} ${y - r * .7}q${r * .3}-${r * .8} ${r * .9}-${r * .6}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path fill="none" stroke="#fff" stroke-width="3" d="M${x - r * .55} ${y - r * .1}q0-${r * .4} ${r * .4}-${r * .45}"/><circle cx="${x + r * 1.5}" cy="${y - r * 1.25}" r="${r * .28}" fill="#ffc93d"/>`;
const burst = (c, k = 1) => `<path fill="${c}" transform="translate(32 32) scale(${k})" d="m0-28 7 13 14-8-3 15 12 6-12 8 5 14-15-4-8 13-7-14-15 5 5-14-13-8 13-7-5-14 15 6Z"/>`;
const bolt = (x, y, s, c = '#ffc93d') => `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="M4-20-12 4h9l-5 16L13-5H3Z"/>`;
const eyes = (x, y, g, r = 3.4) => `<g fill="#1b1f3b" stroke="none"><circle cx="${x - g}" cy="${y}" r="${r}"/><circle cx="${x + g}" cy="${y}" r="${r}"/></g>`;

const ICONS = {
  sharp: '<path fill="#dfe6ff" d="M50 8c2 18-8 30-24 38l-8-8C26 24 36 14 50 8Z"/><path fill="#b0703c" d="m15 35 14 14-5 5-14-14Z"/><path fill="#8a4f2a" d="m12 43 9 9-7 7-9-9Z"/><path stroke="#fff" fill="none" d="M43 18c-3 8-8 14-15 19"/>',
  light: '<path fill="#fff6e3" d="M54 8C30 8 14 22 14 42c22 4 40-8 40-34Z"/><path fill="none" d="M44 18 8 56M30 33l-1-11M24 39l14-1"/>',
  quick: '<circle cx="34" cy="36" r="20" fill="#fff6e3"/><path fill="#ff6a3d" d="M28 8h12v7H28Z"/><path fill="none" d="M34 36V24M34 36l8 5M4 26h8M2 36h8M4 46h8"/>',
  vampire: '<path fill="#ff8fa0" d="M8 20c10-9 18-8 24-3 6-5 14-6 24 3-4 14-14 20-24 20S12 34 8 20Z"/><path fill="#fff" d="M19 25h9l-4 14ZM36 25h9l-5 14Z"/>' + drop(24, 42, .75) + drop(41, 40, 1),
  heavy: '<path fill="#8fa4d8" d="M12 12h30v22H12Z"/><path fill="#b0703c" d="M23 34h8v23h-8Z"/><path fill="none" d="M48 13l10-4M49 23h11M48 33l10 4"/>',
  bonesaw: bone(34, 46, -14, 1.1) + '<path fill="#dfe6ff" d="M6 14h40v10l-4 5-4-5-4 5-4-5-4 5-4-5-4 5-4-5-4 5-4-5Z"/><path fill="#ff6a3d" d="M46 9h12v20H46Z"/>',
  slip: '<path fill="#e2203f" d="M6 50c0-7 12-9 26-9s27 2 27 9-12 8-27 8S6 57 6 50Z"/><path fill="#ffc93d" d="M16 12c2 16 12 25 32 22 4 0 5 6 1 8C28 48 11 36 10 14c0-4 6-5 6-2Z"/><path fill="none" d="M34 12q6-4 10 2M42 22q6-4 10 2"/>',
  sauce: '<path fill="#e2203f" d="M22 24h20c4 5 5 10 5 16v14c0 3-2 5-5 5H22c-3 0-5-2-5-5V40c0-6 1-11 5-16Z"/><path fill="#5fd35f" d="M26 6h12v18H26Z"/><path fill="#ffc93d" d="M32 33c7 6 8 10 8 13a8 8 0 0 1-16 0c0-4 3-5 3-8 2 1 3 2 4 4 1-3 2-5 1-9Z"/>',
  adrenaline: heart(30, 33, 1.65) + '<path fill="none" stroke="#fff" d="M10 32h11l4-9 7 18 5-9h12"/><path fill="none" d="M55 18l5-6M58 28h5"/>',
  hype: '<path fill="#ffc93d" d="M10 26 44 10v40L10 38Z"/><path fill="#ff6a3d" d="M6 24h10v16H6Z"/><path fill="#fff6e3" d="M17 40h9l3 15h-8Z"/><path fill="none" d="M51 20l8-5M53 30h9M51 40l8 5"/>',
  parts: '<path fill="#57c65a" d="M8 12c9-5 15-2 18 5l8 15-11 7-11-17c-4 2-9-4-4-10Z"/><path fill="#b5653a" d="m38 26 13 17c6-2 11 4 8 10-6 7-15 6-19 0L28 35Z"/><path stroke="#fff6e3" stroke-width="3" fill="none" d="m24 41 4 4M29 36l5 6M35 32l5 5"/>',
  sender: '<path fill="#57c65a" d="M30 22h12V10c0-5 7-5 7 0v9c8-2 12 4 11 12-2 11-11 16-21 14l-9-2Z"/><path fill="#e2203f" d="M24 21h7v24h-7Z"/><path fill="none" d="M4 24h12M2 33h14M4 42h12"/>',
  chicken: '<path fill="#e2203f" d="M25 14c-2-8 6-9 7-3 3-6 11-2 7 4Z"/><path fill="#fff6e3" d="M20 24c0-16 24-16 24 0 8 4 10 28-12 28S12 28 20 24Z"/><path fill="#ffb32a" d="M27 29h10l-5 8Z"/><path fill="none" d="M27 52v7M37 52v7"/><path stroke="none" fill="#6ec8ff" d="M50 12c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10Z"/>' + eyes(32, 23, 5, 2.6),
  loan: '<path fill="#4f8fe0" d="M6 42C10 18 34 8 38 8c-2 8 0 14 8 22 6 4 12 8 12 12Z"/><path fill="#fff6e3" d="M14 42h36c-2 6-9 9-18 9s-16-3-18-9Z"/><circle cx="47" cy="47" r="11" fill="#ffc93d"/><path fill="none" d="M50 43c-5-3-9 3-3 4s3 7-3 4M47 39v16"/>',
  corpse: burst('#ffb22e') + '<path fill="#fff6e3" d="M20 30c0-17 24-17 24 0 0 5-2 7-5 8v7H25v-7c-3-1-5-3-5-8Z"/>' + eyes(32, 30, 5, 3.6) + '<path fill="none" d="M29 45v-4M35 45v-4"/>',
  meat: '<path fill="#8fa4d8" d="M32 5c8 5 15 7 23 7 1 24-6 38-23 47C15 50 8 36 9 12c8 0 15-2 23-7Z"/><path fill="#e0526a" d="M22 24c7-8 23-3 22 9-1 9-13 14-20 7-5-5-6-11-2-16Z"/><circle cx="33" cy="32" r="5" fill="#fff6e3"/>',
  grudge: '<circle cx="32" cy="33" r="25" fill="#ff5a4a"/><path fill="none" d="m14 22 13 7M50 22l-13 7M21 48q11-9 22 0"/><path fill="none" stroke="#fff" stroke-width="3" d="M15 41q1 5 4 8"/>' + eyes(32, 33, 10, 3.6),
  pinata: '<path fill="none" d="M32 3v10"/><path fill="#ff5fa8" d="m32 10 8 12 14-1-7 12 7 12-14-1-8 13-8-13-14 1 7-12-7-12 14 1Z"/><circle cx="32" cy="33" r="9" fill="#ffc93d"/><path fill="#35d0c8" d="m8 50 6 3-3 6-6-3ZM52 54l6-3 3 6-6 3Z"/>',
  rope: '<path fill="none" stroke-width="11" d="M4 42c8-18 14 12 22-2s12 14 20-2 10 2 14-4"/><path fill="none" stroke="#ff8fa0" stroke-width="5" d="M4 42c8-18 14 12 22-2s12 14 20-2 10 2 14-4"/><path fill="#b0703c" d="M8 20h7v38H8ZM49 14h7v42h-7Z"/>',
  crowd: '<path fill="#e2203f" d="M12 28h40v28H12Z"/><path fill="#ff6b76" d="M8 19h48v11H8Z"/><path fill="#ffc93d" d="M28 19h8v37h-8Z"/><path fill="#ffc93d" d="M32 19C22 21 14 14 20 8s12 3 12 11c0-8 6-17 12-11s-2 13-12 11Z"/>',
  potato: '<path fill="#c98a4b" d="M12 30c2-14 18-20 30-14s14 22 8 32-22 12-31 5-9-13-7-23Z"/><path stroke-width="3" fill="none" d="M24 46q8 5 15-2M44 26l3 3"/>' + eyes(31, 34, 8, 3.4) + '<path fill="none" d="M40 15q2-8 9-7"/><circle cx="52" cy="8" r="5" fill="#ffc93d"/>',
  laugh: bomb(27, 37, 19) + '<path fill="#ff5a6e" d="M16 41h22c-2 8-6 11-11 11s-9-3-11-11Z"/><path stroke="#fff" fill="none" stroke-width="3" d="m18 32 4-4 4 4M30 32l4-4 4 4"/>',
  encore: '<path fill="#b17bff" d="M32 8a24 24 0 1 1-22 14l9 4a14 14 0 1 0 13-8v8L17 13 32 1Z"/>' + bolt(33, 33, .62),
  nine: '<path fill="#f3a04a" d="M10 10 23 18h18l13-8v28c0 12-10 19-22 19S10 50 10 38Z"/><path fill="none" d="M4 36h10M50 36h10M6 45l9-2M49 43l9 2M27 44q5 5 10 0"/><path fill="#ff8fa0" d="M28 37h8l-4 5Z"/>' + eyes(32, 31, 9, 3.6),
  headless: '<path fill="#fff6e3" d="M14 38c0-9 8-12 18-12s18 3 18 12c0 13-8 18-18 18s-18-5-18-18Z"/><path fill="#e2203f" d="M23 27c0-5 18-5 18 0 0 4-18 4-18 0Z"/><path fill="none" d="M26 56v6M38 56v6"/><path fill="none" d="M15 37 6 31M49 37l9-6"/>' + drop(24, 4, .8) + drop(34, 1, 1.1) + drop(44, 6, .7),
  final: burst('#ff6a3d') + '<path fill="#fff6e3" d="M17 27C9 22 9 13 13 8c2 6 6 9 13 10ZM47 27c8-5 8-14 4-19-2 6-6 9-13 10Z"/><path fill="#5fd35f" d="M16 31c0-18 32-18 32 0v10c0 7-7 11-16 11s-16-4-16-11Z"/><path fill="#7d0c24" d="M23 38h18c0 11-18 11-18 0Z"/><path fill="#fff" stroke-width="2" d="M25 38h5l-2 5ZM34 38h5l-3 5Z"/><path fill="none" d="m21 24 8 4M43 24l-8 4"/>' + eyes(32, 31, 7, 2.8),
};
const made = new Map();
export function perkIcon(id) {
  if (!made.has(id)) made.set(id, 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="#1b1f3b" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${ICONS[id]}</g></svg>`));
  return made.get(id);
}
export const drawn = Object.keys(ICONS);
