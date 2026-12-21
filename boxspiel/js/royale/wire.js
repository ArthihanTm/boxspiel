// Battle Royale übers Netz: jeder Spieler bekommt nur, was um ihn herum passiert.
// Ferne Kämpfer kommen als kurzer Eintrag mit Position, für Karte, Zuschauer und Abschussliste.
export const NEAR = 40, SEE = 50, RATE = 4; // Meter voll, Meter für Beute und Geschosse, alle 4 Takte senden

const round1 = v => Math.round(v * 10) / 10;
const far = f => ({ id: f.id, name: f.name, skin: f.skin, team: f.team, far: 1, bot: f.bot, x: round1(f.x), y: round1(f.y), z: round1(f.z), yaw: round1(f.yaw),
  alive: f.alive, out: f.out, outAt: f.outAt, gone: f.gone, chute: f.chute, kills: f.kills, deaths: f.deaths, score: f.score, weapon: f.weapon });

// Wo ein Ereignis passiert. Strahlen tragen in x/z ihre Richtung, also zählt dort der Schütze.
export function spot(e, m) {
  const f = m.fighters[e.who];
  if (e.type === 'ray' || e.x === undefined) return f ? { x: f.x, z: f.z } : null;
  return { x: e.x, z: e.z };
}

// state ist ein fertiger Schnappschuss, at die Stelle, von der aus geschaut wird
export function forPlayer(state, at) {
  const close = (o, r) => Math.hypot(o.x - at.x, o.z - at.z) < r;
  const s = state.storm;
  return {
    ...state,
    fighters: state.fighters.map(f => (f.id === at.id || close(f, NEAR) ? f : far(f))),
    loot: state.loot.filter(l => close(l, SEE)),
    shots: state.shots.filter(o => close(o, SEE)),
    strikes: state.strikes.filter(o => close(o, SEE + 10)),
    zones: state.zones.filter(o => close(o, SEE)),
    saws: state.saws.filter(o => close(o, SEE)),
    storm: { x: s.x, z: s.z, r: s.r, stage: s.stage, moving: s.moving, left: s.left, to: s.to, dps: s.dps },
  };
}

// Wen schaut ein Spieler an? Sich selbst, solange er im Spiel ist, sonst den gewählten oder seinen Bezwinger.
export function focus(m, seat, watch) {
  const f = m.fighters[seat];
  if (f && !f.out) return f;
  const alive = m.fighters.filter(o => !o.out && o.alive);
  return alive.find(o => o.id === watch) ?? alive.find(o => o.id === f?.hitBy) ?? alive[0] ?? f;
}
