---
version: 1
slug: "boxspiel-index-html"
primary_target: "boxspiel/index.html"
related_targets: ["boxspiel/arena.css","boxspiel/js/brawl/lobby.js","boxspiel/js/brawl/stage.js","boxspiel/js/brawl/rail.js","boxspiel/js/brawl/poster.js"]
---

# Main menu with weapon choice

- **Scope:** the main menu of Rampaws (`boxspiel/index.html`, `#menu`): title, fighter, three game modes, one rail for weapons and fighters, cardboard tag, loadout. Dialogs, slot machine, rooms and fights keep their look for now.
- **Mode:** Experience. **Build path:** code-led, from the reduced mock `.impeccable/mocks/decision/e.html` (chosen poster `b.html`, cardboard tag from `a.html`).
- **Audience:** friends on phone and computer who want to be in a fight within seconds and enjoy the gory joke on the way.
- **Job:** pick a fighter and three weapons, then start a mode.
- **Must stay:** name, logo, animal fighters, cartoon outlines, black humour, blood, the option without blood, English texts, Titan One and Fredoka.
- **Constraints:** smooth on phones, measured before and after with `boxspiel/tools/menu-speed.js`; touch targets at least 40 px; phone text at least 12 px; phones always see the game sideways; nothing goes to main.

## User decisions, in order

1. Direction B, the fight poster, with the cardboard tag of direction A.
2. Weapons hang on hooks as in direction A and are browsed by scrolling. No arrow buttons.
3. Far fewer things on screen. A crowded menu reads as machine-made filler.
4. The hanging fighter heads are more brutal: torn necks with bones hanging down.
5. Follow the Impeccable plan and document as before.
6. One plain cartoon bone instead of ribs and spine. It comes out of the inside of the torn neck, and head and bone are one single object that wobbles as a whole. Switching between fighters and between weapons is animated with real physics.

## Direction contract

- **THESIS:** The menu is the fight poster for the fighter you picked. It refuses the category default of a fighter on a podium between two columns of cards.
- **OWN-WORLD:** One flat sheet in the fighter's own colour, one dark violet press ink, halftone dots in a lighter tint of the same sheet, blood on top. No gradients. Type is set to one measure like wood letters. A steel butcher's rail runs under the name; weapons and torn-off heads hang from it. Facts sit on a cardboard tag.
- **STORY:** This is Rocko and Rocko is dangerous. This is the weapon. Pick a mode and go.
- **FIRST VIEWPORT:** The fighter's name fills the full width; the fighter breaks through it, head and weapon over the letters, legs cut off by the page. Left: Vs bots as the one solid block, Online and Battle Royale as plain lines below it. Right: the rail with the chosen weapon large, its neighbour beside it, the cardboard tag under it with name, joke and rarity. Bottom right: Fighter or Weapons, search, the three loadout weapons. Top: logo, slot machine, one menu button. Nothing else.
- **FORM:** Fight poster, position 2 of the ordered list, picked by the user with the cardboard tag of position 6 added. SEED REFERENCE `seed:7eefb927a25f908d`.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Where the removed things live

| Before, always visible | Now |
|---|---|
| Rewards, Shop, Quests, Controls, Settings, Test weapons | menu button, top right |
| Sound | Settings, where it already was |
| Four stat bars, trait | tap the fighter's tag |
| Ability and ultimate, perk, skin, test this weapon | tap the weapon's tag |
| Weapon grid with 36 tiles, eight faces, arrows | the rail, by scrolling |
| All, Owned, Melee, Ranged, search field | search button, or the slash key |

## Signature interaction

Everything on the rail has weight. Each piece is a chain of two links: the hook swings on the rail, and the weapon or the head with its bone wobbles on the hook tip as one solid object. The hook's shaft runs behind the piece and its tip breaks out through the front, so the steel visibly carries it. The scroll speed drives it, so a small swipe gives a small swing and a hard one makes everything clatter. A tap, the landing tag and the change between weapons and heads add a small push of their own. When a piece stops in the middle, the cardboard tag is nailed to its lower end: the nail follows the swinging piece and the tag swings after it.

The big fighter reacts too. A new weapon pops into the paw, and its weight pulls the paw, then the body, then the head. A new fighter drops onto the page and reprints the poster: the sheet runs in once from the left with the new name and colour. Whatever the fighter smashes splashes onto the poster and dries. Gore shrinks away before it reaches the play buttons or the bottom bar.

With reduced motion nothing swings, drops or runs in. Everything is simply in place.
