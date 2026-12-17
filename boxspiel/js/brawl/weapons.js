// Waffenwerte. Die Wirkung von Fähigkeit (abi) und Ultimate (ult) steht in skills.js.
// wind: Zeit bis zum Treffer, time: Zeit bis zum nächsten Schlag, gore: Neigung zum Abtrennen.
// power: Schadensfaktor für alles, was die Waffe tut. tools/arena.js --tune gleicht ihn an.
export const WEAPONS = [
  { id: 'saw', rarity: 'rare', power: 1.5, name: 'Chainsaw', color: '#ff6a3d', tag: 'Hold it down and plough through the crowd', near: 1.5,
    atk: { kind: 'melee', wind: .04, time: .1, dmg: 15, range: 2.15, arc: .75, knock: .4, gore: 1.25, loop: true },
    abi: { name: 'Full Throttle', cd: 6, text: 'Charge forward, saw first' },
    ult: { name: 'Massacre', text: 'Four seconds of spinning death' }, deaths: ['half', 'boom', 'head'] },
  { id: 'axe', rarity: 'rare', power: 1.62, name: 'Disco Axe', color: '#b17bff', tag: 'Slow, but heads will roll', near: 1.9,
    atk: { kind: 'melee', wind: .18, time: .46, dmg: 61, range: 2.7, arc: 1.2, knock: 5, gore: .9 },
    abi: { name: 'Axe Throw', cd: 6, text: 'The axe flies through everyone and comes back' },
    ult: { name: 'Earthquake', text: 'A leap with a devastating landing' }, deaths: ['head', 'half'] },
  { id: 'machete', rarity: 'uncommon', power: 1.27, name: 'Mango Machete', color: '#ff9851', tag: 'Quick cuts, quick feet', near: 1.6,
    atk: { kind: 'melee', wind: .09, time: .27, dmg: 34, range: 2.4, arc: 1.3, knock: 1, gore: 1 },
    abi: { name: 'Flash Cut', cd: 4, text: 'Slide right through enemies' },
    ult: { name: 'Fruit Salad', text: 'Blades fly in every direction' }, deaths: ['half', 'head'] },
  { id: 'hammer', rarity: 'uncommon', power: 1.43, name: 'Wrecking Hammer', color: '#8fa4d8', tag: 'One hit, one departure', near: 1.9,
    atk: { kind: 'melee', wind: .4, time: 1.05, dmg: 56, range: 2.6, arc: 1, knock: 13, gore: .45 },
    abi: { name: 'Ground Pound', cd: 7, text: 'Launches everyone around you into the air' },
    ult: { name: 'Growth Spurt', text: 'Huge and nearly unstoppable for a few seconds' }, deaths: ['squash', 'boom'] },
  { id: 'hook', rarity: 'uncommon', power: 1.59, name: 'Meat Hook', color: '#e0526a', tag: 'Nobody gets away from you', near: 2.2,
    atk: { kind: 'melee', wind: .16, time: .42, dmg: 42, range: 3.2, arc: .9, knock: 1, gore: 1 },
    abi: { name: 'Come Here!', cd: 6, text: 'Pulls whoever it hits to you' },
    ult: { name: 'Meat Grinder', text: 'Drags everyone in and takes them apart' }, deaths: ['boom', 'half'] },
  { id: 'flame', rarity: 'rare', power: 1.49, name: 'Grill Master', color: '#ffb22e', tag: 'Flamethrower. Serves everyone well done', near: 3.2,
    atk: { kind: 'cone', wind: .03, time: .1, dmg: 10, range: 5.6, arc: .38, knock: 0, gore: .15, burn: 1.6, loop: true },
    abi: { name: 'Grease Fire', cd: 8, text: 'A burning puddle in front of you' },
    ult: { name: 'Inferno', text: 'A ring of fire spreads outward' }, deaths: ['melt'] },
  { id: 'laser', rarity: 'epic', power: 0.82, name: 'Laser Salmon', color: '#35d0c8', tag: 'A fish with reach', near: 9,
    atk: { kind: 'ray', wind: .18, time: .72, dmg: 40, range: 18, knock: 1.5, gore: .8 },
    abi: { name: 'Fin Slap', cd: 7, text: 'A shockwave that knocks back and stuns' },
    ult: { name: 'Omega-3', text: 'A constant beam through everything and everyone' }, deaths: ['half', 'melt'] },
  { id: 'pizza', rarity: 'epic', power: 1.45, name: 'Pizza UFO', color: '#ffc139', tag: 'Razor-sharp crust', near: 6,
    atk: { kind: 'shot', shot: 'pizza', wind: .14, time: .66, dmg: 32, range: 11, gore: 1 },
    abi: { name: 'Family Size', cd: 6, text: 'A fan of five pizzas' },
    ult: { name: 'Home Delivery', text: 'Pizzas find their own customers' }, deaths: ['head', 'half'] },
  { id: 'duck', rarity: 'legendary', power: 1.55, name: 'Quantum Duck', color: '#ff81ad', tag: 'Squeaks, bounces, explodes', near: 7,
    atk: { kind: 'shot', shot: 'duck', wind: .2, time: .85, dmg: 46, range: 11, gore: .8 },
    abi: { name: 'Black Hole', cd: 9, text: 'Sucks everyone into the middle' },
    ult: { name: 'Giant Duck', text: 'Falls from the sky. Onto someone.' }, deaths: ['boom'] },
  { id: 'bone', rarity: 'rare', power: 1.14, name: 'Bone Cannon', color: '#e9e2c8', tag: 'Buckshot made of losers', near: 3.6,
    atk: { kind: 'shot', shot: 'bone', wind: .08, time: .8, dmg: 10, range: 8, gore: 1, pellets: 6 },
    abi: { name: 'Recoil', cd: 5, text: 'A double blast that throws you backwards' },
    ult: { name: 'Bone Mill', text: 'Three seconds of rapid fire' }, deaths: ['boom', 'head'] },
  { id: 'wood', rarity: 'common', power: 1.52, name: 'Wood Axe', color: '#c98a4b', tag: 'Honest craftsmanship', near: 1.8,
    atk: { kind: 'melee', wind: .18, time: .46, dmg: 52, range: 2.7, arc: 1.1, knock: 3, gore: .9 },
    abi: { name: 'Full Swing', cd: 5, text: 'Hits everyone around you' },
    ult: { name: 'Bloodlust', text: 'Twice as fast for six seconds, and hits heal you' }, deaths: ['half', 'head'] },
  { id: 'pistol', rarity: 'common', power: 0.56, name: 'Pistol', color: '#9aa7c7', tag: 'Aim, shoot, done', near: 7,
    atk: { kind: 'ray', wind: .03, time: 0.42, dmg: 34, range: 14, knock: 1, gore: .6 },
    abi: { name: 'Rapid Fire', cd: 6, text: 'Six shots at once' },
    ult: { name: 'High Noon', text: 'Aims itself for two seconds' }, deaths: ['head', 'drop'] },
  { id: 'shield', rarity: 'common', power: 0.91, name: 'Shield', color: '#5b9bff', tag: 'Soaks up plenty from the front', near: 1.5,
    atk: { kind: 'melee', wind: .14, time: .46, dmg: 62, range: 2.2, arc: 1, knock: 7, gore: .4 },
    abi: { name: 'Shield Wall', cd: 7, text: 'Blocks everything in front and reflects projectiles' },
    ult: { name: 'Ricochet', text: 'The shield bounces from enemy to enemy' }, deaths: ['squash', 'half'] },
  { id: 'pan', rarity: 'common', power: 1.8, name: 'Frying Pan', color: '#6d7391', tag: 'Home cooking with a ring to it', near: 1.6,
    atk: { kind: 'melee', wind: .12, time: .38, dmg: 38, range: 2.3, arc: 1.1, knock: 5, gore: .3 },
    abi: { name: 'Fried Egg', cd: 6, text: 'Flings a burning hot egg' },
    ult: { name: 'Gong!', text: 'Stuns everyone in a wide radius' }, deaths: ['squash', 'head'] },
  { id: 'nailer', rarity: 'uncommon', power: 0.78, name: 'Nail Gun', color: '#ffd23f', tag: 'Hardware store, aisle seven', near: 6,
    atk: { kind: 'ray', wind: .02, time: .1, dmg: 10, range: 12, knock: .2, gore: .5, spread: .07, loop: true },
    abi: { name: 'Nail Down', cd: 7, text: 'One fat nail pins the target in place' },
    ult: { name: 'Hedgehog', text: 'Nails fly in every direction' }, deaths: ['drop', 'head'] },
  { id: 'bees', rarity: 'epic', power: 0.92, name: 'Beehive', color: '#ffb300', tag: 'They will find you', near: 8,
    atk: { kind: 'shot', shot: 'bee', wind: .12, time: .85, dmg: 15, range: 13, gore: .4, pellets: 3 },
    abi: { name: 'Honey Trap', cd: 8, text: 'A sticky puddle that slows everyone in it' },
    ult: { name: 'The Queen', text: 'A whole swarm goes looking for victims' }, deaths: ['drop', 'boom'] },
  { id: 'guitar', rarity: 'epic', power: 1.48, name: 'Death Guitar', color: '#ff3d8b', tag: 'Metal until your ears fall off', near: 5,
    atk: { kind: 'shot', shot: 'note', wind: .1, time: .48, dmg: 34, range: 12, gore: .9 },
    abi: { name: 'Stage Dive', cd: 7, text: 'Leap into the crowd and land hard' },
    ult: { name: 'Guitar Solo', text: 'Every chord sends out a shockwave' }, deaths: ['head', 'boom'] },
  { id: 'tesla', rarity: 'legendary', power: 1.08, name: 'Lightning Fork', color: '#7ab8ff', tag: 'Likes to jump across', near: 8,
    atk: { kind: 'ray', wind: .12, time: .7, dmg: 36, range: 13, knock: .5, gore: .4, chain: 2 },
    abi: { name: 'Ball Lightning', cd: 8, text: 'A slow orb that fries everything in its path' },
    ult: { name: 'Thunderstruck', text: 'Lightning hunts every enemy' }, deaths: ['melt', 'boom'] },
  { id: 'gnome', rarity: 'epic', power: 1.38, name: 'Gnome Launcher', color: '#ff5d4d', tag: 'Garden gnomes with explosives', near: 7,
    atk: { kind: 'shot', shot: 'gnome', wind: .14, time: 1.05, dmg: 42, range: 12, gore: .9 },
    abi: { name: 'Front Garden', cd: 8, text: 'Sets up three gnomes as mines' },
    ult: { name: 'Gnome Uprising', text: 'Fourteen gnomes charge' }, deaths: ['boom'] },
  { id: 'lance', rarity: 'legendary', power: 1.23, name: 'Unicorn Lance', color: '#f29bff', tag: 'Glitter, gallop, guts', near: 2.6,
    atk: { kind: 'melee', wind: .16, time: .52, dmg: 46, range: 3.7, arc: .5, knock: 4, gore: 1 },
    abi: { name: 'Gallop', cd: 6, text: 'Skewers everything in the way' },
    ult: { name: 'Rainbow', text: 'A constant beam in every colour' }, deaths: ['half', 'boom'] },
  // Zweite Lieferung, Wirkung in arsenal-skills.js
  { id: 'plunger', rarity: 'common', power: 1.36, name: 'Toilet Plunger', color: '#e2543b', tag: 'Straight from the bathroom', near: 1.9,
    atk: { kind: 'melee', wind: .08, time: .3, dmg: 32, range: 2.7, arc: .7, knock: 2, gore: .4 },
    abi: { name: 'Suction', cd: 7, text: 'Sticks to a face and blinds' },
    ult: { name: 'Clogged', text: 'Yanks body parts off everyone nearby' }, deaths: ['boom', 'squash'] },
  { id: 'stapler', rarity: 'uncommon', power: 0.83, name: 'Stapler', color: '#ff5f6d', tag: 'Office supplies with a grudge', near: 5.5,
    atk: { kind: 'ray', wind: .05, time: .5, dmg: 13, range: 12, knock: .4, gore: .6 },
    abi: { name: 'Pinned', cd: 7, text: 'Staples a foot to the floor' },
    ult: { name: 'Paperwork', text: 'Staples your limbs back on, heals you and sprays staples' }, deaths: ['drop', 'head'] },
  { id: 'goose', rarity: 'uncommon', power: 1.28, name: 'Angry Goose', color: '#f4f1e6', tag: 'Held by the feet, beak first', near: 1.8,
    atk: { kind: 'melee', wind: .12, time: .37, dmg: 38, range: 2.7, arc: 1.1, knock: 2, gore: .9 },
    abi: { name: 'Honk', cd: 8, text: 'Everyone nearby runs for their life' },
    ult: { name: 'Loose Goose', text: 'A wild goose hunts everyone for six seconds' }, deaths: ['drop', 'half'] },
  { id: 'mower', rarity: 'rare', power: 1.44, name: 'Lawnmower', color: '#58c04d', tag: 'Keep off the grass', near: 1.3,
    atk: { kind: 'melee', wind: .04, time: .1, dmg: 15, range: 2.1, arc: .7, knock: .2, gore: 1.4, loop: true },
    abi: { name: 'Full Gas', cd: 7, text: 'A long charge you can barely steer' },
    ult: { name: 'Mulch', text: 'Sucks everyone in and sprays out what is left' }, deaths: ['boom', 'half'] },
  { id: 'bowling', rarity: 'rare', power: 0.89, name: 'Bowling Ball', color: '#4b63d8', tag: 'You are the pins', near: 5.5,
    atk: { kind: 'shot', shot: 'ball', wind: .18, time: .8, dmg: 46, range: 11, gore: .5 },
    abi: { name: 'Spin', cd: 7, text: 'The ball curves around obstacles and hunts' },
    ult: { name: 'Strike!', text: 'A giant ball flattens the whole lane' }, deaths: ['squash', 'boom'] },
  { id: 'shark', rarity: 'epic', power: 0.9, name: 'Shark on a Leash', color: '#6fa8dc', tag: 'Who is walking whom?', near: 2.3,
    atk: { kind: 'melee', wind: .15, time: .48, dmg: 48, range: 3.1, arc: .8, knock: 1, gore: 1.4 },
    abi: { name: 'Fin', cd: 7, text: 'Dives into the sand and surfaces under someone' },
    ult: { name: 'Feeding Frenzy', text: 'Three sharks circle below the arena' }, deaths: ['half', 'boom'] },
  { id: 'trident', rarity: 'legendary', power: 1.26, name: 'Portal Trident', color: '#2ee0c0', tag: 'Stabs you from over there', near: 2.8,
    atk: { kind: 'melee', wind: .15, time: .48, dmg: 46, range: 3.8, arc: .5, knock: 2, gore: 1 },
    abi: { name: 'Two Doors', cd: 9, text: 'Two portals for you and your stabs' },
    ult: { name: 'Wrong Exit', text: 'Every enemy falls out of the sky' }, deaths: ['squash', 'half'] },
  { id: 'voodoo', rarity: 'mythic', power: 1.18, name: 'Voodoo Doll', color: '#b06ad9', tag: 'Look at someone once, stab them anywhere', near: 9,
    atk: { kind: 'curse', wind: .12, time: .6, dmg: 24, range: 14, gore: .7 },
    abi: { name: 'Twist', cd: 8, text: 'Your victim walks the wrong way for two seconds' },
    ult: { name: 'Shared Pain', text: 'Stab everyone eight times, and they feel every hit you take' }, deaths: ['boom', 'drop'] },
  { id: 'scythe', rarity: 'mythic', power: 1.5, name: 'Grim Reaper’s Scythe', color: '#8f7bd8', tag: 'Your time is up', near: 2.3,
    atk: { kind: 'melee', wind: .26, time: .72, dmg: 66, range: 3.4, arc: 1.6, knock: 2, gore: 1.5 },
    abi: { name: 'Soul Step', cd: 7, text: 'Appear right behind your target' },
    ult: { name: 'Harvest', text: 'Two sweeps. Anyone below half health loses their head' }, deaths: ['head', 'half'] },
  { id: 'moon', rarity: 'mythic', power: 1.55, name: 'The Moon', color: '#e8e3ff', tag: 'Yes, that one. On a chain', near: 2.5,
    atk: { kind: 'melee', wind: .32, time: .85, dmg: 64, range: 3.5, arc: 1.4, knock: 10, gore: .6 },
    abi: { name: 'Low Gravity', cd: 10, text: 'Everyone nearby floats helplessly' },
    ult: { name: 'Moonfall', text: 'Hide behind a pillar or get flattened' }, deaths: ['squash', 'boom'] },
];
// Seltenheit heißt ausgefallener, nicht stärker. odds: Anteil der ganzen Stufe am Automaten in Prozent.
export const RARITY = {
  common:    { name: 'Common', color: '#aeb4c8', odds: 35.5 },
  uncommon:  { name: 'Uncommon', color: '#5fd35f', odds: 32 },
  rare:      { name: 'Rare', color: '#4aa8ff', odds: 20 },
  epic:      { name: 'Epic', color: '#c063ff', odds: 9.5 },
  legendary: { name: 'Legendary', color: '#ffb627', odds: 2.5 },
  mythic:    { name: 'Mythic', color: '#ff2e4d', odds: .5 },
};
export const STARTERS = ['wood', 'pistol', 'shield'];
export const indexOf = id => WEAPONS.findIndex(w => w.id === id);
// Feste Reihenfolge für alle Listen: gewöhnlich zuerst, darin die Startwaffen vorne
export const SORTED = [...WEAPONS.keys()].sort((a, b) => {
  const rank = i => Object.keys(RARITY).indexOf(WEAPONS[i].rarity) * 100 + (STARTERS.includes(WEAPONS[i].id) ? STARTERS.indexOf(WEAPONS[i].id) : 10 + i);
  return rank(a) - rank(b);
});
// Gun Game: alle Waffen, von der Axt bis zur besten, nach Seltenheit und darin nach Stärke
export const GUNGAME = ['wood', 'plunger', 'pan', 'shield', 'pistol', 'stapler', 'hook', 'hammer', 'goose', 'machete', 'nailer', 'axe', 'bowling', 'bone', 'saw', 'mower', 'flame',
  'guitar', 'gnome', 'shark', 'bees', 'laser', 'pizza', 'tesla', 'duck', 'trident', 'lance', 'voodoo', 'scythe', 'moon'].map(indexOf);
// Kürzere Fassungen nehmen gleichmäßig verteilte Waffen, immer von der Axt bis zum Mond
export const gunList = n => Array.from({ length: n }, (_, i) => GUNGAME[Math.round(i * (GUNGAME.length - 1) / (n - 1))]);
export const weaponId = i => Number.isInteger(i) && i >= 0 && i < WEAPONS.length ? i : indexOf('wood');

export const MODES = {
  ffa:    { name: 'Free for all', text: 'Everyone for themselves, every kill counts.', unit: 'kills', goals: [10, 15, 25, 40], range: [1, 100], timed: 'Most kills win' },
  ladder: { name: 'Gun Game', text: 'Work through 10, 20 or 30 weapons. Each kill gives you the next better one, a kill with the best one wins.', unit: 'weapons', goals: [10, 20, 30], range: [2, 30] },
  team:   { name: 'Team Carnage', text: 'Two against two. Kills count for the team.', unit: 'kills', goals: [20, 35, 50], range: [1, 200], timed: 'Most kills win' },
  crown:  { name: 'Blood Crown', text: 'Hold the crown. Every second counts, everyone hunts you.', unit: 'seconds', goals: [30, 60, 90], range: [5, 600], timed: 'Longest reign wins' },
  lives:  { name: 'Last Meat Standing', text: 'Limited lives. The last one left wins.', unit: 'lives', goals: [3, 5, 8], range: [1, 20] },
};
export const TIMES = [120, 180, 300, 600];
// Ein Kampf endet nach Zeit oder beim Ziel, nie nach beidem. Modi ohne timed gehen immer aufs Ziel.
export const ENDS = ['time', 'goal'];
export const LIMIT = 1200; // Notbremse für Kämpfe ohne Uhr
// Eigene Werte in Räumen: alles Ganze innerhalb der Grenzen, sonst der erste Vorschlag
const whole = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;
export const cleanGoal = (mode, goal) => whole(goal, MODES[mode].range) ? goal : MODES[mode].goals[0];
export const MINUTES = [1, 20];
export const isTime = t => whole(t / 60, MINUTES);
// Regeln, die nur der Gastgeber eines Raums ändert.
export const RULES = {
  events: { name: 'Random events', def: true, list: [[true, 'On'], [false, 'Off']] },
  random: { name: 'Weapons', def: false, list: [[false, 'Your pick'], [true, 'Random', 'A new one every life.']] },
  health: { name: 'Health', def: 1, list: [[1, 'Normal'], [2, '2x'], [3, '3x']] },
  respawn: { name: 'Respawn', def: 2.6, list: [[1, 'Fast'], [2.6, 'Normal'], [5, 'Slow']] },
  perks: { name: 'Perks', def: true, list: [[true, 'On'], [false, 'Off']] },
  ults: { name: 'Ultimates', def: 1, list: [[0, 'Off'], [1, 'Normal'], [3, 'Fast']] },
};
export const DEFAULTS = Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, r.def]));
// Sehr kurze Kämpfe bringen nur einen Teil des Preisgelds
export const worth = m => Math.min(1, m.end === 'time' ? (m.time ?? 120) / 120 : m.goal / MODES[m.mode].goals[0]);
