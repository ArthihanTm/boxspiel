// Aussehen der Figuren. Ihre Kampfwerte stehen in brawl/fighters.js.
export const BOXERS = [
  { name: 'Rocko', color: '#ff5256', glove: 0xff394c, trim: 0xffc53c, suit: 0x23cfc3, fur: 0xfff2d9 },
  { name: 'Bruno', color: '#ffbc45', glove: 0xffa524, trim: 0x8e65ff, suit: 0x8e65ff, fur: 0xca7846 },
  { name: 'Mako', color: '#44dcff', glove: 0x15cde1, trim: 0xffc53c, suit: 0xff4e68, fur: 0x56a5ef },
  { name: 'Gunny', color: '#b8ef62', glove: 0xc17aff, trim: 0xffbf34, suit: 0x346ff4, fur: 0x8cdb55 },
  { name: 'Axel', color: '#ff9ccb', glove: 0x8a5cf0, trim: 0xffd23c, suit: 0x18b8a6, fur: 0xffb3d1 },
  { name: 'Nutmeg', color: '#e8a15c', glove: 0x2fb36b, trim: 0xffe07a, suit: 0xf2643d, fur: 0xb98a63 },
  { name: 'Rico', color: '#9fb0c8', glove: 0xff7a2f, trim: 0x44dcff, suit: 0x3a4bd0, fur: 0x9aa3b5 },
  { name: 'Puff', color: '#ffd447', glove: 0x2b7fe0, trim: 0xff5a6e, suit: 0xf04f8a, fur: 0xffd257 },
];
export const skinId = i => Number.isInteger(i) && i >= 0 && i < BOXERS.length ? i : 0;
