// Mit leerer Ausdauer geht der Sprint fast jeden Takt an und aus, solange man die Taste hält.
// Fürs Bild gilt er deshalb erst als beendet, wenn er kurz am Stück aus war.
export function steadySprint(hold = .22) {
  let left = 0;
  return (on, dt) => { left = on ? hold : Math.max(0, left - dt); return left > 0; };
}
