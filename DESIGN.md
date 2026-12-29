---
name: "Rampaws: Raging Rampage"
description: "A fight poster for the fighter you picked, with weapons and torn-off heads on a butcher's rail."
colors:
  press-ink: "#2a1157"
  paper: "#fff6e3"
  outline-ink: "#1b1f3b"
  cardboard: "#e8b36b"
  cardboard-ink: "#35164f"
  signal-red: "#cf1b38"
  nail-red: "#e2364a"
  stamp-red: "#8f1529"
  blood: "#e5173f"
  blood-dark: "#d3122f"
  steel: "#c3cdeb"
  steel-light: "#eef2ff"
  steel-dark: "#8a97c4"
  sheet-rocko: "#ff5256"
  sheet-bruno: "#ffbc45"
  sheet-mako: "#44dcff"
  sheet-gunny: "#b8ef62"
  sheet-axel: "#ff9ccb"
  sheet-nutmeg: "#e8a15c"
  sheet-rico: "#9fb0c8"
  sheet-puff: "#ffd447"
typography:
  display:
    fontFamily: "Titan, sans-serif"
    fontWeight: 400
  headline:
    fontFamily: "Titan, sans-serif"
    fontWeight: 400
  title:
    fontFamily: "Titan, sans-serif"
    fontSize: "clamp(20px, 2.25vw, 38px)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Fredoka, sans-serif"
    fontSize: "clamp(13px, 1.2vw, 21px)"
    fontWeight: 550
    lineHeight: 1.2
  label:
    fontFamily: "Titan, sans-serif"
    fontSize: "clamp(14px, 1.32vw, 23px)"
    fontWeight: 400
    lineHeight: 1
  action:
    fontFamily: "Titan, sans-serif"
    fontSize: "clamp(16px, 1.45vw, 26px)"
    fontWeight: 400
    lineHeight: 1
rounded:
  row: "5px"
  chip: "7px"
  panel: "8px"
  play-block: "clamp(5px, 0.9dvh, 9px)"
  slot: "clamp(6px, 0.6vw, 10px)"
  tag: "clamp(8px, 0.7vw, 12px)"
spacing:
  page-side: "clamp(14px, 2.7vw, 56px)"
  page-floor: "max(4.3dvh, 12px)"
  play-gap: "clamp(2px, 0.67dvh, 7px)"
  bar-gap: "clamp(9px, 2.7dvh, 28px)"
  tab-gap: "clamp(8px, 1.25vw, 22px)"
components:
  play-main:
    backgroundColor: "{colors.press-ink}"
    textColor: "{colors.paper}"
    typography: "{typography.headline}"
    rounded: "{rounded.play-block}"
    height: "calc(9dvh + 23px)"
  play-main-hover:
    backgroundColor: "{colors.signal-red}"
    textColor: "#ffffff"
  play-line:
    textColor: "{colors.press-ink}"
    typography: "{typography.headline}"
    rounded: "{rounded.play-block}"
    height: "calc(6.3dvh + 23.5px)"
  play-line-hover:
    backgroundColor: "{colors.press-ink}"
    textColor: "{colors.paper}"
  tag:
    backgroundColor: "{colors.cardboard}"
    textColor: "{colors.cardboard-ink}"
    typography: "{typography.title}"
    rounded: "{rounded.tag}"
    width: "clamp(196px, 25vw, 440px)"
  tag-action:
    backgroundColor: "{colors.press-ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.chip}"
    height: "clamp(28px, 2.7vw, 46px)"
  tag-action-hover:
    backgroundColor: "{colors.signal-red}"
  more-list:
    backgroundColor: "{colors.press-ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.panel}"
    padding: "6px"
    width: "min(270px, 60vw)"
  more-row-ready:
    backgroundColor: "{colors.signal-red}"
    textColor: "#ffffff"
    rounded: "{rounded.row}"
  tab:
    textColor: "{colors.press-ink}"
    typography: "{typography.label}"
    height: "clamp(40px, 5.6dvh, 60px)"
  slot:
    rounded: "{rounded.slot}"
    width: "clamp(40px, 3.9vw, 66px)"
    height: "clamp(40px, 5.6dvh, 60px)"
  slot-next:
    backgroundColor: "{colors.paper}"
  search-bar:
    backgroundColor: "{colors.press-ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.panel}"
  search-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.outline-ink}"
    rounded: "{rounded.row}"
  filter-selected:
    backgroundColor: "{colors.cardboard}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.row}"
---

# Design System: Rampaws: Raging Rampage

## Overview

**Creative North Star: "The Butcher's Fight Poster"**

The menu is a printed fight poster for the fighter you picked. It is not a fighter on a podium between two columns of cards. One flat sheet carries the fighter's own color. One dark violet ink prints the name across the full width. Halftone dots sit behind the body, and blood lands on top.

A steel butcher's rail runs under the name. Weapons and torn-off heads hang from it on hooks. Facts are written on a cardboard tag nailed to the piece in the middle. Everything on the rail has weight, so a small swipe gives a small swing and a hard one makes it all clatter.

The joke is loud and the menu is quiet. Few things are on screen, and each one is big enough to matter. A crowded menu reads as machine-made filler.

**Key Characteristics:**

- One flat sheet color per fighter, one press ink for all of them.
- Type stretched to fill one measure, like wood letters.
- Real depth from order: sheet, rail, fighter, type.
- Motion that comes from weight, not decoration.
- Gore as a joke, with stuffing and toys as an equal version.

### Scope

This look covers the **main menu with the weapon and fighter choice** and nothing else. Dialogs, the slot machine, rooms and the displays during a fight still have their older look: thick outlined buttons with a raised lower edge, very round corners, yellow, turquoise and coral fills. That older look is open work. It is not a second approved style, and its values are left out of this file on purpose.

Whoever restyles those screens should start from the world described here:

- Keep the materials and what they mean. The sheet is the ground. Press ink with paper-colored text is for actions and lists. Cardboard is for facts about one thing.
- Use the open menu list and the search bar as models for a panel. They are the only panels built in this world so far.
- Keep the fighter's color as the ground when a screen belongs to a fighter. No rule exists yet for screens without one. Ask the user.
- Do not hang everything on hooks. The rail is for things you pick by scrolling.
- Readability comes first in a fight. Health, cooldowns and threats must not get lost in halftone or blood.

These are starting points. The finished look of each screen still needs the user's approval.

## Colors

Loud, flat sheet colors with a single dark violet ink on top.

### Primary

- **Press Ink** (`#2a1157`): the fighter's name, all plain menu text and icons on the sheet, the solid Vs bots block, the menu list and the search bar.
- **The Fighter's Sheet**: the ground of the whole page. The value comes from the fighter list, so a new fighter brings its own sheet.

| Fighter | Sheet | Halftone dots | Press ink on sheet | Press ink on dots |
|---|---|---|---|---|
| Rocko | `#ff5256` | `#ff9791` | 5.0:1 | 7.7:1 |
| Rico | `#9fb0c8` | `#c7cdd3` | 7.2:1 | 10.0:1 |
| Nutmeg | `#e8a15c` | `#f2c595` | 7.4:1 | 10.0:1 |
| Axel | `#ff9ccb` | `#ffc2d5` | 8.3:1 | 10.6:1 |
| Bruno | `#ffbc45` | `#ffd487` | 9.5:1 | 11.4:1 |
| Mako | `#44dcff` | `#93e7f3` | 9.8:1 | 11.4:1 |
| Puff | `#ffd447` | `#ffe289` | 11.2:1 | 12.5:1 |
| Gunny | `#b8ef62` | `#d6f298` | 11.8:1 | 12.9:1 |

The dots are the sheet color mixed 42% toward paper. The small flaws in the printed name use the same mix at 12%.

### Secondary

- **Cardboard** (`#e8b36b`) with **Cardboard Ink** (`#35164f`): tags, the lock note and the selected search filter. Text on it reaches 8.0:1.
- **Signal Red** (`#cf1b38`): something is ready to collect, and the hover color of solid buttons. White text on it reaches 5.4:1, paper-colored text 5.1:1.
- **Nail Red** (`#e2364a`): the round nail of the tag only.
- **Stamp Red** (`#8f1529`): the rarity stamp on cardboard, word and border. It reaches 4.8:1 there. Signal Red would be too bright for text this small.

### Tertiary

- **Blood** (`#e5173f`) and **Dark Blood** (`#d3122f`): splashes on the name and on the sheet.
- **Toy Colors** (`#ff7a59`, `#35d0c8`, `#ffd45e`, `#b98bff`): splashes when blood is off.

### Neutral

- **Paper** (`#fff6e3`): text on press ink (14.9:1), the ground of the search field and of the loadout slot that is replaced next.
- **Outline Ink** (`#1b1f3b`): the cartoon outline around models, hooks, rail and tags. It is an outline, not a second text color on the sheet.
- **Steel** (`#c3cdeb`, light `#eef2ff`, dark `#8a97c4`): three flat bands on the rail with sharp edges between them.

### Named Rules

**The One Ink Rule.** Text and icons on the sheet are press ink, whatever the fighter. A new sheet color must give press ink at least 4.5:1. Rocko's red is the tightest at 5.0:1.

**The No Paper On The Sheet Rule.** Paper-colored text only stands on press ink or signal red. On the sheets it reaches just 1.3:1 to 3.0:1.

**The Blood Says Nothing Rule.** Blood is decoration. It reaches only 1.5:1 on Rocko's sheet, so it never carries information.

## Typography

**Display Font:** Titan One (named `Titan` in the code, with sans-serif as fallback)
**Body Font:** Fredoka (with sans-serif as fallback)

Titan One is the wood type of the poster: fat, short and loud. Fredoka does the explaining. Both files ship with the game.

### Hierarchy

- **Display** (Titan One): the fighter's name in capitals. It has no font size. Each name is stretched to fill the same box, from the left margin to the right margin and `min(34dvh - 36px, 27vw)` high. Four letters and six letters fill the same space.
- **Headline** (Titan One): Vs bots, Online and Battle Royale in capitals, each stretched to one shared width of `clamp(172px, 23vw, 440px)`.
- **Title** (Titan One, `clamp(20px, 2.25vw, 38px)`): the name on the tag.
- **Action** (Titan One, `clamp(16px, 1.45vw, 26px)`): Slots and the coins in the top bar. Rows in the menu list are slightly smaller, `clamp(16px, 1.35vw, 22px)`.
- **Label** (Titan One, `clamp(14px, 1.32vw, 23px)`): Fighter and Weapons.
- **Body** (Fredoka 550, `clamp(13px, 1.2vw, 21px)`): the joke or the trait on the tag. One or two short lines.

### Named Rules

**The Wood Letter Rule.** Only the name and the three play lines are stretched. All other type keeps its natural shape.

**The Twelve Pixel Rule.** No text on a phone is smaller than 12px. The lettering inside the logo is a picture and has its own hidden text for screen readers.

## Layout

The page never scrolls. Sizes follow the window, mostly its height. Three areas share it:

- **Left:** three ways to play, with Vs bots as the only solid block.
- **Middle:** the fighter, centered at 43.5% of the width. Head and weapon break over the name, and the page edge cuts off the legs.
- **Right:** the rail with the chosen piece large at 77.7% of the width, its neighbor smaller beside it, the tag below, then one bar with Fighter, Weapons, search and the three loadout weapons.

The top holds the logo, the slot machine and one menu button. On very wide windows the side margins grow, so left and right do not drift apart. Every margin also respects the camera cutout.

### Restraint

These rules come from the user and apply to every later change:

- Few things on screen. A new element has to replace one or move behind one.
- No arrow buttons. You browse by swiping, dragging, mouse wheel, trackpad or arrow keys.
- Everything secondary sits behind the menu button or behind the tag. The button holds Rewards, Shop, Quests, Test weapons, Controls and Settings. The tag holds stats, ability, ultimate, perk, skin and the weapon test.
- A button appears only when it does something now. Equip shows only for an owned weapon outside the loadout. Slots on the tag shows only for a weapon you can win there.
- Search takes the place of the bottom bar when it is open. It never sits beside it.

### Window shapes

- **Wide window:** the layout above.
- **Phone, or any wide window under 500px high:** the same picture, with a smaller name and hanging pieces. The tag gets wider and lower, so the joke fits and the piece above stays visible. Under 720px and 600px width the bar tightens again.
- **Upright window** (at most 11:10 and at least 500px high): name on top, fighter on the left, rail and tag on the right. Vs bots becomes a band across the full page and cuts off the fighter. Online and Battle Royale share the line below.

### Phone rules

- **Always landscape.** On a phone the game turns itself and lies sideways, even when the phone is held upright. The upright layout is for tablets and tall windows, not for phones. A phone here means a short side of at most 600px.
- **At least 40px to touch, in both directions.** Where a button looks smaller, such as Equip, its touch area reaches beyond its edge.
- **At least 12px text.**
- **No layout work in each frame.** Swinging moves, turns and scales pieces that are already placed. Sizes are measured when the window or the tag changes. Reading a position is fine. Changing width, height or place in every frame is not.
- **Pictures are printed once.** The sheet is drawn again only for a new fighter, window size or blood setting. Hanging weapons and heads are finished pictures, made one after the other. The rail stops calculating when everything hangs still.
- **Measure before and after a change** with `node tools/menu-speed.js` in the `boxspiel` folder.

## Elevation & Depth

Depth comes from order, not from glow or blur. The menu itself is not a layer of its own. That lets the drawing of the fighter slide between its parts.

| Order | Layer | What it holds |
|---|---|---|
| 0 | Sheet | color, halftone, name, blood |
| 1 | Rail | steel, hooks, weapons, heads |
| 2 | Figure | the 3D fighter, what is thrown at it, flying bits |
| 3 | Type and buttons | play lines, bottom bar, lock note |
| 4 | Tag | cardboard tag with nail |
| 5 | Top bar | logo, slot machine, menu button and its list |

The rail lies under the figure, so weapons and heads scroll away behind the fighter's back. The fighter's drawing ignores touches, so a piece can still be tapped next to it. If the menu became a layer of its own, or if rail and buttons were put into one box, this effect would be lost.

### Shadow Vocabulary

- **Cast shadow of a hanging piece** (`drop-shadow` with an offset of 4.5% and 3.6% of the piece size, no blur, `#2a115761`): the flat shadow of a real object on paper. It follows the outline of the piece.

### Named Rules

**The Paper Stays Flat Rule.** Only objects hanging in front of the sheet cast a shadow. Type, buttons, panels and tags have none.

**The Buttons Stay Clean Rule.** Flying gore shrinks away before it reaches the play buttons or the bottom bar. Splashes on the sheet end above the play buttons.

## Shapes

Shapes are cut, printed or bent from steel.

- **Printed blocks** are plain rectangles with small corners (5px to 10px) and no outline.
- **Cardboard** has slightly rounder corners (8px to 12px), an outline in outline ink (2.5px to 4px) and a tilt of 1.6 degrees to the left. The rarity stamp on it tilts by 5 degrees.
- **Models** have a dark outline of steady thickness. In the menu their shadows are printed as violet halftone dots instead of smooth steps.
- **Halftone** is a hex grid of round dots, largest behind the fighter and fading to nothing. Dot spacing is `6.5px + 1.17%` of the window height.
- **Blood** has a round core, rays with drops at the ends and runs going down. Each fighter has its own fixed splash on a letter of the name, never in a hole of a letter.

## Components

### Play lines

Three lines of one width, one clear order. Vs bots is a solid press ink block with paper-colored letters. Online and Battle Royale are only letters.

- **Hover:** Vs bots turns signal red. The other two fill with press ink and turn their letters to paper.
- **Focus:** 3px press ink outline, 2px away. On the solid block a paper-colored ring sits between block and outline.
- **Pressed:** 97% size. Changes take 120ms.

### The rail (signature)

One steel bar runs across the whole page. Weapons and fighter heads share it, and only one of the two groups hangs there at a time.

- **How a piece hangs.** The shaft of the hook runs behind the piece. Its tip comes out through the front. The steel visibly carries the weight. This order is what makes it believable: shaft, piece, tip. Every model is shifted until the tip really has something to grab.
- **Weapons** hang upright. Whatever is longer than it is high hangs on its end.
- **Heads** end in a torn neck. From the inside out you see bone, raw flesh and ripped skin. One plain cartoon bone comes out of the inside of the neck, with two knobs at its end. Head and bone are **one single object** and wobble as a whole. No ribs, no spine, no loose second part. A thin line of blood runs from the hook tip over the face.
- **Size.** The piece in the middle is full size. Neighbors shrink to 63% with distance.
- **Not owned.** The piece hangs as a dark shape until it reaches the middle. There it shows its colors.

**How it moves.** Each piece is a pendulum of two links. The hook swings on the rail, and the piece wobbles on the hook tip. The browser's own scrolling decides where a piece is. The scroll speed decides how hard it swings, and each piece swings in a slightly different rhythm. There is no looping sway. When nothing moves, nothing is calculated.

Four small touches add a push without scrolling: the pointer passes over a piece, a tap lands on the piece that already hangs in the middle, the tag is nailed on, or the rail changes between weapons and heads. In the last case the new pieces drop onto the steel and clatter out.

### The cardboard tag

It belongs to the piece in the middle. A weapon tag shows name, joke and rarity. A fighter tag shows the fighting style and the trait, because the name already fills the poster. Tapping it opens the details.

- **Position:** a round nail holds it at the lower end of the piece. The nail follows the swinging piece, and the tag swings after it. It grows upward, so the bar below never jumps. If a piece is short, the tag moves up until the nail hits something.
- **While scrolling:** it lifts off and fades within 130ms, then lands on the new piece within 420ms.
- **Actions:** one small press ink button on the lower left corner, Equip or Slots. A round lock badge marks a weapon that is not yours. It sits on the upper left corner.
- **Rarity** is always written as a word, never shown by color alone.

### Top bar and menu list

Logo, Slots with coins, menu button. A red dot on the menu button means something is ready to collect. The list opens as one flat press ink panel with 8px corners. A row with something ready is signal red. Escape, a tap outside or a choice closes it.

### Bottom bar

Fighter and Weapons are plain words. A 4px press ink line under the word marks the current one (3px on phones). The three loadout weapons stand beside them without frames. The slot that is replaced next has a paper-colored ground. If a perk is set, a small round badge shows it on the slot.

### Search

A button, or the slash key, turns the bar into a press ink strip. It holds a paper-colored field and four filters: All, Owned, Melee, Ranged. The chosen filter is cardboard with press ink text.

### The fighter

- A new fighter drops onto the page and lands with a squash. At the same time the sheet prints itself once from left to right in 460ms, with the new color and name.
- A new weapon pops into the paw. Its weight pulls the paw, then the body, then the head.
- When nobody touches anything, the fighter smashes what the crowd throws. The hit splashes onto the sheet, stays for about nine seconds and fades within eleven. Turning blood off wipes red splashes at once. The logo jumps a little.
- Tap to taunt. Drag to turn.

### Calm version (reduced motion)

This is a full version of the menu, not a broken one. It starts by itself when the device asks for reduced motion. The Camera shake setting turns it on and off (`.calm`).

| Normal | Calm |
|---|---|
| Pieces swing and clatter | They hang straight |
| Scrolling glides to a chosen piece | It is in the middle at once |
| Tag swings and lands | Tag is simply there |
| Sheet prints from the left | New sheet is simply there |
| Fighter drops in, weapon pops into the paw | Both are in place at full size |
| Fighter smashes things, looks around, blinks | It stands still, and the picture is drawn again only after input |

Everything can still be read, chosen and tapped. The size difference between middle and neighbors stays, because it shows what is chosen. A taunt still plays when the player taps the fighter, because the player asked for it.

### No blood version

Turned off with the setting Blood and organs (`.noBlood`). It has the same jokes and the same amount of drawing.

| With blood | Without |
|---|---|
| Bone, flesh and ripped skin at the neck | White stuffing and a steel spring |
| Blood from the hook tip over the face | Nothing |
| Splash on the name | Clean name |
| Organs, skulls and heads thrown at the fighter | Duck, pizza, goose and bowling ball |
| Red splashes with runs | Splashes in toy colors, without runs |

Every new gory idea needs its toy version in the same change.

## Do's and Don'ts

### Do:

- **Do** let one fighter color fill the whole page and print all text on it in Press Ink (`#2a1157`).
- **Do** keep the order sheet, rail, figure, type, tag, top bar.
- **Do** keep hook shaft, piece and hook tip in that order from back to front.
- **Do** let head and bone move as one object.
- **Do** let motion come from the player's own movement, and let it come to rest.
- **Do** build the calm version and the no blood version together with every new idea.
- **Do** keep touch areas at 40px or more in both directions and phone text at 12px or more.
- **Do** put facts on cardboard and actions on press ink.
- **Do** write short, cheeky, dry English.

### Don't:

- **Don't** add columns of cards, a podium or permanent stat bars to the menu.
- **Don't** add arrow buttons to the rail.
- **Don't** put a new button on the first screen when it fits behind the menu button or the tag.
- **Don't** use color gradients on the sheet, on panels or on buttons. The rail's sharp steel bands and the existing logo are the only exceptions.
- **Don't** put shadows under type, buttons, panels or tags.
- **Don't** give a hanging head ribs, a spine or a second loose part.
- **Don't** let gore cover the play buttons or the bottom bar.
- **Don't** copy the look of the dialogs, rooms or fight displays into new work. They are waiting to be redone.
