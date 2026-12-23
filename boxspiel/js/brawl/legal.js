// Texte zum Kauf. PLATZHALTER: Die echten Texte müssen die Betreiber liefern, siehe docs/go-live.md.
// Solange einer fehlt, lässt sich der echte Kauf auf dem Server nicht einschalten.
export const LEGAL = {
  terms: { name: 'Terms of sale', text: null },
  refunds: { name: 'Refunds', text: null },
  privacy: { name: 'Privacy', text: null },
};
export const missingTexts = Object.values(LEGAL).filter(l => !l.text).map(l => l.name);
export const PLACEHOLDER = 'PLACEHOLDER. This text has not been written yet. No real purchases are possible until it is.';
