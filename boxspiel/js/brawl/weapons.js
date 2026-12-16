// Waffenwerte. Die Wirkung von Fähigkeit (abi) und Ultimate (ult) steht in skills.js.
// wind: Zeit bis zum Treffer, time: Zeit bis zum nächsten Schlag, gore: Neigung zum Abtrennen.
// power: Schadensfaktor für alles, was die Waffe tut. tools/arena.js --tune gleicht ihn an.
export const WEAPONS = [
  { id: 'saw', rarity: 'rare', power: 1.42, name: 'Kettensäge', color: '#ff6a3d', tag: 'Gedrückt halten und durch die Menge pflügen', near: 1.5,
    atk: { kind: 'melee', wind: .04, time: .1, dmg: 15, range: 2.15, arc: .75, knock: .4, gore: 1.25, loop: true },
    abi: { name: 'Vollgas', cd: 6, text: 'Sägend nach vorne stürmen' },
    ult: { name: 'Massaker', text: 'Vier Sekunden Kreisel des Todes' }, deaths: ['half', 'boom', 'head'] },
  { id: 'axe', rarity: 'rare', power: 1.59, name: 'Disco-Axt', color: '#b17bff', tag: 'Langsam, aber Köpfe rollen', near: 1.9,
    atk: { kind: 'melee', wind: .18, time: .46, dmg: 61, range: 2.7, arc: 1.2, knock: 5, gore: .9 },
    abi: { name: 'Axtwurf', cd: 6, text: 'Die Axt fliegt durch alle hindurch und kommt zurück' },
    ult: { name: 'Erdbeben', text: 'Sprung mit verheerender Landung' }, deaths: ['head', 'half'] },
  { id: 'machete', rarity: 'uncommon', power: 1.32, name: 'Mango-Machete', color: '#ff9851', tag: 'Schnelle Schnitte, schnelle Füße', near: 1.6,
    atk: { kind: 'melee', wind: .09, time: .27, dmg: 34, range: 2.4, arc: 1.3, knock: 1, gore: 1 },
    abi: { name: 'Blitzschnitt', cd: 4, text: 'Durch Gegner hindurchgleiten' },
    ult: { name: 'Obstsalat', text: 'Klingen fliegen in alle Richtungen' }, deaths: ['half', 'head'] },
  { id: 'hammer', rarity: 'uncommon', power: 1.25, name: 'Abrisshammer', color: '#8fa4d8', tag: 'Ein Treffer, ein Abflug', near: 1.9,
    atk: { kind: 'melee', wind: .4, time: 1.05, dmg: 56, range: 2.6, arc: 1, knock: 13, gore: .45 },
    abi: { name: 'Stampfer', cd: 7, text: 'Schleudert alle rundum in die Luft' },
    ult: { name: 'Riesenwuchs', text: 'Ein paar Sekunden riesig und fast unaufhaltsam' }, deaths: ['squash', 'boom'] },
  { id: 'hook', rarity: 'uncommon', power: 1.41, name: 'Fleischerhaken', color: '#e0526a', tag: 'Niemand läuft dir davon', near: 2.2,
    atk: { kind: 'melee', wind: .16, time: .42, dmg: 42, range: 3.2, arc: .9, knock: 1, gore: 1 },
    abi: { name: 'Komm her!', cd: 6, text: 'Zieht den Getroffenen zu dir' },
    ult: { name: 'Fleischwolf', text: 'Reißt alle heran und zerlegt sie' }, deaths: ['boom', 'half'] },
  { id: 'flame', rarity: 'rare', power: 1.52, name: 'Grillmeister', color: '#ffb22e', tag: 'Flammenwerfer, Garstufe: durch', near: 3.2,
    atk: { kind: 'cone', wind: .03, time: .1, dmg: 10, range: 5.6, arc: .38, knock: 0, gore: .15, burn: 1.6, loop: true },
    abi: { name: 'Fettbrand', cd: 8, text: 'Brennende Pfütze vor dir' },
    ult: { name: 'Inferno', text: 'Ein Feuerring breitet sich aus' }, deaths: ['melt'] },
  { id: 'laser', rarity: 'epic', power: 0.7, name: 'Laserlachs', color: '#35d0c8', tag: 'Fisch mit Fernwirkung', near: 9,
    atk: { kind: 'ray', wind: .18, time: .72, dmg: 40, range: 18, knock: 1.5, gore: .8 },
    abi: { name: 'Flossenschlag', cd: 7, text: 'Druckwelle stößt weg und betäubt' },
    ult: { name: 'Omega-3', text: 'Dauerstrahl durch alles und jeden' }, deaths: ['half', 'melt'] },
  { id: 'pizza', rarity: 'epic', power: 1.11, name: 'Pizza-UFO', color: '#ffc139', tag: 'Rasiermesserscharfer Rand', near: 6,
    atk: { kind: 'shot', shot: 'pizza', wind: .14, time: .66, dmg: 32, range: 11, gore: 1 },
    abi: { name: 'Familienblech', cd: 6, text: 'Fünf Pizzen im Fächer' },
    ult: { name: 'Lieferdienst', text: 'Pizzen suchen sich ihre Kunden selbst' }, deaths: ['head', 'half'] },
  { id: 'duck', rarity: 'legendary', power: 1.33, name: 'Quantenente', color: '#ff81ad', tag: 'Quietscht, hüpft, explodiert', near: 7,
    atk: { kind: 'shot', shot: 'duck', wind: .2, time: .85, dmg: 46, range: 11, gore: .8 },
    abi: { name: 'Schwarzes Loch', cd: 9, text: 'Saugt alle in die Mitte' },
    ult: { name: 'Riesenente', text: 'Fällt vom Himmel. Auf jemanden.' }, deaths: ['boom'] },
  { id: 'bone', rarity: 'rare', power: 1.03, name: 'Knochenkanone', color: '#e9e2c8', tag: 'Schrot aus Verlierern', near: 3.6,
    atk: { kind: 'shot', shot: 'bone', wind: .08, time: .8, dmg: 10, range: 8, gore: 1, pellets: 6 },
    abi: { name: 'Rückstoß', cd: 5, text: 'Doppelladung schleudert dich nach hinten' },
    ult: { name: 'Knochenmühle', text: 'Drei Sekunden Dauerfeuer' }, deaths: ['boom', 'head'] },
  { id: 'wood', rarity: 'common', power: 1.32, name: 'Holzaxt', color: '#c98a4b', tag: 'Ehrliches Handwerk', near: 1.8,
    atk: { kind: 'melee', wind: .18, time: .46, dmg: 52, range: 2.7, arc: 1.1, knock: 3, gore: .9 },
    abi: { name: 'Rundumschlag', cd: 5, text: 'Trifft alle um dich herum' },
    ult: { name: 'Blutdurst', text: 'Sechs Sekunden doppelt so schnell, Treffer heilen' }, deaths: ['half', 'head'] },
  { id: 'pistol', rarity: 'common', power: .53, name: 'Pistole', color: '#9aa7c7', tag: 'Zielen, abdrücken, fertig', near: 7,
    atk: { kind: 'ray', wind: .03, time: 0.42, dmg: 34, range: 14, knock: 1, gore: .6 },
    abi: { name: 'Schnellfeuer', cd: 6, text: 'Sechs Schüsse auf einmal' },
    ult: { name: 'Zwölf Uhr mittags', text: 'Trifft zwei Sekunden lang von selbst' }, deaths: ['head', 'drop'] },
  { id: 'shield', rarity: 'common', power: 0.72, name: 'Schild', color: '#5b9bff', tag: 'Hält vorne einiges ab', near: 1.5,
    atk: { kind: 'melee', wind: .14, time: .46, dmg: 62, range: 2.2, arc: 1, knock: 7, gore: .4 },
    abi: { name: 'Schildwall', cd: 7, text: 'Blockt vorne alles und wirft Geschosse zurück' },
    ult: { name: 'Querschläger', text: 'Der Schild springt von Gegner zu Gegner' }, deaths: ['squash', 'half'] },
  { id: 'pan', rarity: 'common', power: 1.56, name: 'Bratpfanne', color: '#6d7391', tag: 'Hausmannskost mit Nachklang', near: 1.6,
    atk: { kind: 'melee', wind: .12, time: .38, dmg: 34, range: 2.3, arc: 1.1, knock: 5, gore: .3 },
    abi: { name: 'Spiegelei', cd: 6, text: 'Schleudert ein brennend heißes Ei' },
    ult: { name: 'Gong!', text: 'Betäubt alle im weiten Umkreis' }, deaths: ['squash', 'head'] },
  { id: 'nailer', rarity: 'uncommon', power: 0.85, name: 'Nagelknarre', color: '#ffd23f', tag: 'Baumarkt, Gang sieben', near: 6,
    atk: { kind: 'ray', wind: .02, time: .1, dmg: 10, range: 12, knock: .2, gore: .5, spread: .07, loop: true },
    abi: { name: 'Festnageln', cd: 7, text: 'Ein dicker Nagel hält das Ziel fest' },
    ult: { name: 'Igel', text: 'Nägel fliegen in alle Richtungen' }, deaths: ['drop', 'head'] },
  { id: 'bees', rarity: 'epic', power: 0.78, name: 'Bienenstock', color: '#ffb300', tag: 'Die finden dich', near: 8,
    atk: { kind: 'shot', shot: 'bee', wind: .12, time: .85, dmg: 15, range: 13, gore: .4, pellets: 3 },
    abi: { name: 'Honigfalle', cd: 8, text: 'Klebrige Pfütze bremst alle darin' },
    ult: { name: 'Die Königin', text: 'Ein ganzes Volk sucht sich Opfer' }, deaths: ['drop', 'boom'] },
  { id: 'guitar', rarity: 'epic', power: 1.43, name: 'Todesgitarre', color: '#ff3d8b', tag: 'Metal, bis die Ohren abfallen', near: 5,
    atk: { kind: 'shot', shot: 'note', wind: .1, time: .48, dmg: 34, range: 12, gore: .9 },
    abi: { name: 'Stagediving', cd: 7, text: 'Sprung mit Aufprall in die Menge' },
    ult: { name: 'Gitarrensolo', text: 'Jeder Akkord schlägt eine Druckwelle' }, deaths: ['head', 'boom'] },
  { id: 'tesla', rarity: 'legendary', power: 0.89, name: 'Blitzgabel', color: '#7ab8ff', tag: 'Springt gern über', near: 8,
    atk: { kind: 'ray', wind: .12, time: .7, dmg: 36, range: 13, knock: .5, gore: .4, chain: 2 },
    abi: { name: 'Kugelblitz', cd: 8, text: 'Langsame Kugel grillt alles auf ihrem Weg' },
    ult: { name: 'Donnerwetter', text: 'Blitze jagen jeden Gegner' }, deaths: ['melt', 'boom'] },
  { id: 'gnome', rarity: 'epic', power: 0.91, name: 'Zwergenwerfer', color: '#ff5d4d', tag: 'Gartenzwerge mit Sprengsatz', near: 7,
    atk: { kind: 'shot', shot: 'gnome', wind: .14, time: 1.05, dmg: 42, range: 12, gore: .9 },
    abi: { name: 'Vorgarten', cd: 8, text: 'Stellt drei Zwerge als Minen auf' },
    ult: { name: 'Zwergenaufstand', text: 'Vierzehn Zwerge stürmen los' }, deaths: ['boom'] },
  { id: 'lance', rarity: 'legendary', power: 1.17, name: 'Einhornlanze', color: '#f29bff', tag: 'Glitzer, Galopp, Gedärme', near: 2.6,
    atk: { kind: 'melee', wind: .16, time: .52, dmg: 46, range: 3.7, arc: .5, knock: 4, gore: 1 },
    abi: { name: 'Galopp', cd: 6, text: 'Spießt alles auf, was im Weg steht' },
    ult: { name: 'Regenbogen', text: 'Dauerstrahl in allen Farben' }, deaths: ['half', 'boom'] },
];
// Seltenheit heißt ausgefallener, nicht stärker. odds: Anteil der ganzen Stufe am Automaten in Prozent.
export const RARITY = {
  common:    { name: 'Gewöhnlich', color: '#aeb4c8', odds: 36 },
  uncommon:  { name: 'Ungewöhnlich', color: '#5fd35f', odds: 32 },
  rare:      { name: 'Selten', color: '#4aa8ff', odds: 20 },
  epic:      { name: 'Episch', color: '#c063ff', odds: 9.5 },
  legendary: { name: 'Legendär', color: '#ffb627', odds: 2.5 },
};
export const STARTERS = ['wood', 'pistol', 'shield'];
export const indexOf = id => WEAPONS.findIndex(w => w.id === id);
// Feste Reihenfolge für alle Listen: gewöhnlich zuerst, darin die Startwaffen vorne
export const SORTED = [...WEAPONS.keys()].sort((a, b) => {
  const rank = i => Object.keys(RARITY).indexOf(WEAPONS[i].rarity) * 100 + (STARTERS.includes(WEAPONS[i].id) ? STARTERS.indexOf(WEAPONS[i].id) : 10 + i);
  return rank(a) - rank(b);
});
// Gun Game: von der Axt bis zur besten Waffe, nach Seltenheit und darin nach Stärke
export const GUNGAME = ['wood', 'pan', 'shield', 'pistol', 'hook', 'hammer', 'machete', 'nailer', 'axe', 'bone', 'saw', 'flame', 'guitar', 'gnome', 'bees', 'laser', 'pizza', 'tesla', 'duck', 'lance'].map(indexOf);
// Kurze Fassung: gleichmäßig verteilt, erste und letzte Waffe bleiben
export const gunList = n => Array.from({ length: n }, (_, i) => GUNGAME[Math.round(i * (GUNGAME.length - 1) / (n - 1))]);
export const weaponId = i => Number.isInteger(i) && i >= 0 && i < WEAPONS.length ? i : indexOf('wood');

export const MODES = {
  ffa:    { name: 'Jeder gegen jeden', text: 'Alle gegen alle, jeder Kill zählt.', unit: 'Kills', goals: [10, 15, 25, 40], timed: 'Meiste Kills gewinnen' },
  ladder: { name: 'Gun Game', text: 'Start mit der Axt, jeder Kill bringt die nächstbessere Waffe. Ein Kill mit der besten gewinnt.', unit: 'Waffen', goals: [20, 10] },
  team:   { name: 'Team-Gemetzel', text: 'Zwei gegen zwei. Kills zählen fürs Team.', unit: 'Kills', goals: [20, 35, 50], timed: 'Meiste Kills gewinnen' },
  crown:  { name: 'Blutkrone', text: 'Halte die Krone. Jede Sekunde zählt, alle jagen dich.', unit: 'Sekunden', goals: [30, 60, 90], timed: 'Längste Krone gewinnt' },
  lives:  { name: 'Letztes Stück Fleisch', text: 'Begrenzte Leben. Wer übrig bleibt, gewinnt.', unit: 'Leben', goals: [3, 5, 8] },
};
export const TIMES = [120, 180, 300, 600];
// Ein Kampf endet nach Zeit oder beim Ziel, nie nach beidem. Modi ohne timed gehen immer aufs Ziel.
export const ENDS = ['time', 'goal'];
export const LIMIT = 1200; // Notbremse für Kämpfe ohne Uhr
