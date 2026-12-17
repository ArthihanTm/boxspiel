// Die Wahl bestimmt ausschließlich Modell und Farbe, niemals die Kampfwerte.
export const BOXERS = [
  { name: 'Rocko', color: '#ff5256', glove: 0xff394c, trim: 0xffc53c, suit: 0x23cfc3, fur: 0xfff2d9 },
  { name: 'Bruno', color: '#ffbc45', glove: 0xffa524, trim: 0x8e65ff, suit: 0x8e65ff, fur: 0xca7846 },
  { name: 'Mako', color: '#44dcff', glove: 0x15cde1, trim: 0xffc53c, suit: 0xff4e68, fur: 0x56a5ef },
  { name: 'Gunny', color: '#b8ef62', glove: 0xc17aff, trim: 0xffbf34, suit: 0x346ff4, fur: 0x8cdb55 },
];
export const skinId = i => Number.isInteger(i) && i >= 0 && i < BOXERS.length ? i : 0;
export const otherSkin = (i, rand = Math.random) => (i + 1 + Math.floor(rand() * (BOXERS.length - 1))) % BOXERS.length;
