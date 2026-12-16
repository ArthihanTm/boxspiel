// Persönliche Sammlung. Die Freischaltungen ändern den Look der Spezialaktion.
// Auch neue Spieler haben die gleich starke Grundaktion und dieselben Chancen.
export const ITEMS = [
  { name: 'Mango-Machete', cost: 12, color: '#ff9851', tag: 'Tropischer Wirbel' },
  { name: 'Disco-Axt', cost: 24, color: '#b17bff', tag: 'Glitzergewitter' },
  { name: 'Laserlachs', cost: 42, color: '#35d0c8', tag: 'Pinker Lichtstrahl' },
  { name: 'Pizza-UFO', cost: 65, color: '#ffc139', tag: 'Fliegende Extrakäse-Pizza' },
  { name: 'Quantenente', cost: 90, color: '#ff81ad', tag: 'Kosmischer Quietschstrudel' },
];
export const PARTS = { arm: 'Arm', leg: 'Bein', eye: 'Auge' };
export const RECOVERY = { arm: 7, leg: 8, eye: 6 };
export const validItem = id => Number.isInteger(id) && id>=0 && id<ITEMS.length ? id : -1;
export const itemName = id => ITEMS[id]?.name ?? 'Boxhandschuhe';
export const COINS = { hit: 2, training: 1, down: 5, win: 12 };
const amount = n => Number.isSafeInteger(n) ? Math.min(999999999, Math.max(0,n)) : 0;

export function wallet(data) {
  const owned = Array.isArray(data?.owned) ? [...new Set(data.owned.filter(i=>validItem(i)>=0))] : [];
  return { coins: amount(data?.coins), owned, item: owned.includes(data?.item) ? data.item : -1 };
}

export function buyOrEquip(state, id) {
  if (id !== -1 && validItem(id) < 0) return false;
  if (id !== -1 && !state.owned.includes(id)) {
    if (state.coins < ITEMS[id].cost) return false;
    state.coins -= ITEMS[id].cost;
    state.owned.push(id);
  }
  state.item = id;
  return true;
}
export const missing = (f,part,side) => f.injury?.part === part && (!side || f.injury.side === side);

export function collection(profile = {}) {
  return { earned: 0, lost: 0, item: validItem(profile.item), charge: 44, injury: null, specials: 0, losses: 0 };
}

export function gain(f,amount) {
  f.charge = Math.min(100,f.charge+amount);
}
export function spend(f) {
  const item = f.item;
  f.charge = 0;
  f.specials++;
  return item;
}

// Nur eine Beeinträchtigung zur Zeit. Die Seite entspricht der eigenen Sicht.
export function popPart(m,who,emit) {
  const f = m.fighters[who];
  if (f.injury) return;
  const part = ['arm','leg','eye'][Math.floor(m.effectsRng()*3)];
  const side = m.effectsRng()<.5 ? -1 : 1;
  f.injury = { part, side, remaining:RECOVERY[part] };
  f.losses++;
  f.buffer = null;
  // Bleibt unabhängig vom Nachwachsen bis zur Revanche auch für Rückkehrer erhalten.
  m.debris.push({who, part, side});
  emit('pop',{who,part,side,index:m.debris.length-1});
}
export function recover(f,who,dt,emit) {
  if (!f.injury) return;
  f.injury.remaining -= dt;
  if (f.injury.remaining<=0) {
    emit('recover',{who,part:f.injury.part,side:f.injury.side});
    f.injury = null;
  }
}
