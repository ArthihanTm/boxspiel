# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two groups, equally important:

- **Friends**, who get a link or a room code and want to be in a match together within moments.
- **Strangers**, who find the game online and join through the quick match.

Both play on a computer or a phone, in short sessions, and often without an account.

## Product Purpose

Rampaws: Raging Rampage is a bloody 3D arena game in the browser. Animal fighters go at each other with absurd weapons, against bots or online, in arena matches for up to four players or a Battle Royale with 25 fighters.

It should attract players who come back and bring friends, and earn money later. Gem packs are prepared but switched off (`PAYMENTS_MODE=off`). Nothing may present real purchases as available before `docs/go-live.md` is done.

## Positioning

A first-person 3D brawler that starts from a link: no installation and no required account. The weapons are jokes that play by their own rules, such as a laser salmon, a voodoo doll or a cuckoo clock that hits hardest on the beat.

## Operating Context

- Menu, then match, then result and rewards, then the next match. The lobby holds fighters, weapon loadout, perks, slot machines, daily quests, trophy road and shop.
- Friends join through a room code or an invite link. Strangers join through quick match or Battle Royale search. Bots fill empty spots.
- Phones always show the game sideways, also when held upright. Computers use mouse and keyboard, or keyboard only.
- The app lives in the folder `boxspiel`. `npm start` serves it on port 8770.

## Capabilities and Constraints

- 8 fighters, 50 weapons, 26 perks, 5 arena modes and Battle Royale. Details and numbers are in `boxspiel/README.md`.
- Plain JavaScript modules, HTML and CSS with Three.js. No framework.
- All game graphics are generated in the browser. The picture has to stay smooth on phones, and its sharpness adapts to the device.
- All text in the game is English.
- Without an account, progress is saved in the browser only. With a database, the server keeps it.
- Coins are earned by playing. Gems are the second currency. Slot spins cost coins only.
- Currently everything that affects a fight can also be earned for free. **Undecided:** whether this stays a fixed rule once gems are sold.
- **Undecided:** age rating, minimum age for purchases and the countries where gems are sold (see `docs/go-live.md`).

## Brand Commitments

- The name Rampaws: Raging Rampage, its logo and the animal fighters stay.
- The cartoon look stays: dark outlines, flat colors with hard shadow steps, purple with yellow, turquoise and coral. The source is `boxing-spiel-ideen.md`, the current state is in the code.
- Fonts in use: Titan One and Fredoka.
- Black humor and over-the-top gore stay. Texts are short, cheeky and dry. Confetti can replace blood and organs in the settings.
- The game starts immediately in the browser and plays well on a phone.

## Evidence on Hand

- Logo parts, icons and textures in `boxspiel/assets`, fonts in `boxspiel/vendor`.
- Balance figures from bot matches in `boxspiel/README.md` and `docs/battle-royale/design.md`.
- There are no player numbers, reviews, testimonials or press. Do not invent any.

## Product Principles

1. Into the fight fast: a friend with a link should never have to install, register or read first.
2. Phone and computer count equally. A change is finished when it works on both.
3. The joke never hides the information: health, cooldowns, threats and prices stay readable in the chaos.
4. Be honest about money, chances and saving. Say what something costs, how likely it is and where progress is kept.

## Accessibility & Inclusion

No standard has been set. These options exist and must keep working: playing without a mouse, confetti instead of blood, camera shake and damage numbers off, and aim assist and vibration on phones.
