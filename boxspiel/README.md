# Rampaws: Raging Rampage

A bloody 3D arena for up to four animal fighters with absurd weapons, against bots or online. All game graphics are generated in the browser.

## Getting started

In the `boxspiel` folder, run `npm ci` and then `npm start` with Node.js 22 or newer. [Open the local game](http://127.0.0.1:8770). To play from other devices on your network, set `$env:HOST="0.0.0.0"` in PowerShell before starting and use the Wi-Fi address it prints.

For bot matches without online play, `python -m http.server 8770 --bind 127.0.0.1` is enough. Online play needs the WebSocket endpoint `/api/arena`.

## Arena

Fights are in first person. Everyone walks in through their gate while the countdown runs, and the fight starts as soon as they are inside. You fight with your weapon only. If you die, you return after a short wait with a new body. Severed parts don't grow back until then: without legs you crawl, without arms you hold the weapon in your mouth.

| Key | Action |
| --- | --- |
| WASD, Shift, Space | Move, sprint (forward only), jump |
| Q / E | Dodge roll left / right. In Battle Royale, Q rolls the way you move |
| Mouse or arrow keys | Look around and aim |
| Left click or J | Attack |
| C, K or right click | Ability with cooldown |
| F, R or L | Ultimate when the meter is full |
| Tab | Lock on to an enemy |
| G | Taunt |
| A and D, left and right arrows or mouse wheel while dead | Browse your three weapons for the next life |
| 1, 2, 3 | Weapon for the next life |
| P or Esc | Pause |

When you get hit, a glowing arc around the crosshair shows where it came from and turns with you as you look around. Each attacker has their own arc, and harder hits make it bigger. It is red, or blue while your Battle Royale shield absorbs the hit. Traps and events point to themselves, not to whoever placed them.

| Fighter | Health | Speed | Jump height | Damage | Trait |
| --- | --- | --- | --- | --- | --- |
| Rocko | 200 | Normal | Normal | Normal | Ultimate charges 20% faster |
| Bruno | 224 | -14% | -15% | Normal | Knocked back 30% less |
| Mako | 180 | +5% | Normal | +6% | 10% more damage to enemies below 35% health |
| Gunny | 192 | +12% | +35% | Normal | Dodge rolls cost 30% less stamina |
| Axel | 208 | Normal | Normal | Normal | Grows back one lost limb every 8 seconds |
| Nutmeg | 196 | +5% | +20% | Normal | Glides while you hold jump in the air |
| Rico | 194 | +6% | Normal | Normal | Melee hits steal 12 stamina. Senses closed chests within 25 m through walls |
| Puff | 208 | -6% | Normal | Normal | Puffs up for 3 seconds when hit. Melee attackers then take 12% of their damage back |

Everyone starts from 200 base health, multiplied by their fighter's own value. These values never turn a hit that 200 health survives into a one-hit kill. In bot fights all eight win about equally often (`node tools/arena.js 400 --fighters`). The values are in `js/brawl/fighters.js`, the rules behind the last four traits in `js/brawl/traits.js`.

- Axel, Nutmeg, Rico and Puff are locked: you get them on the trophy road (150, 500, 1,000 and 1,800 trophies) or in the shop for 400 gems. You can try them with `Test weapons` and meet them as bots.
- **Axel** gets legs back first, then arms, then eyes. In weapon testing, full health also brings every limb back.
- **Nutmeg** pays 20 stamina per second for gliding, so a full bar lasts five seconds. You steer as usual. Stamina only comes back after landing, and an empty bar folds the skin away until then.
- **Rico** steals at most twice per second, so fast weapons don’t drain an enemy at once.
- **Puff** has to be puffed up already, so the first hit is free. Returned damage never triggers another return, and he is no easier to hit while he is puffed up.

- Choose a loadout slot, then pick an owned weapon to fill it. Slot 1 is your starting weapon. The light tile shows which slot your next pick will replace.
- Weapons and fighters hang on the rail. Swipe, drag, use the mouse wheel or the arrow keys to browse, then Equip, Enter or a tap on the weapon to pick it. The magnifier or `/` opens search and filters. Tap the cardboard tag for ability, ultimate, perk and skin.
- You can preview locked weapons without changing your loadout. Select a weapon again to see its attack, drag the fighter to rotate, or tap to taunt.
- Rewards, shop, quests, weapon test, controls and settings are behind the menu button at the top right.
- You start with Wood Axe, Pistol and Shield. The weapon slots hold 43 more for 50 coins a spin, and duplicates are possible. Piggy Bank, Bungee Cord, Giraffe Rifle and Cuckoo Clock are never in the slots or the shop: they wait on the trophy road, and you can still find them in Battle Royale chests, use them in Gun Game and try them in `Test weapons`.
- The second machine, the perk slots, costs 75 coins per spin and holds 26 perks with the same odds per rarity. Each weapon holds one perk, and perks can be moved between weapons for free. A duplicate raises the perk's level up to 3, after that it pays back 25 coins. Bots only get perks if a player brings one. Gun Game is played without perks, and the host of a private room can turn them off.
- At the end of a match you get one coin per kill. A win adds 60, 100 or 150 against easy, medium or hard bots and 150 online. Second place adds 20 and third place 10. Last place only gets its kill coins. Where coins and weapons are saved is explained under [Accounts and saved progress](#accounts-and-saved-progress).
- Three daily quests pay extra coins the moment they are done: one counts everywhere (40 coins), one only in the arena (50) and one only in Battle Royale (60). Everyone gets the same three, and new ones arrive at midnight. With an account they pay at the end of the match. Training does not count.

| Rarity | Chance | Weapons |
| --- | --- | --- |
| Common | 35.5% | Wood Axe, Pistol, Shield, Frying Pan, Toilet Plunger, Stale Baguette, Pogo Stick |
| Uncommon | 32% | Mango Machete, Wrecking Hammer, Meat Hook, Nail Gun, Stapler, Angry Goose, Cactus, Poison Dart Blower, Piggy Bank, Cement Mixer |
| Rare | 20% | Chainsaw, Disco Axe, Grill Master, Bone Cannon, Lawnmower, Bowling Ball, Jack-in-the-Box, Snowball Cannon, Washing Machine, Bungee Cord, Paint Roller |
| Epic | 9.5% | Laser Salmon, Pizza UFO, Beehive, Death Guitar, Gnome Launcher, Shark on a Leash, Boxing Kangaroo, Butcher’s Magnet, Giraffe Rifle, Paper Plane |
| Legendary | 2.5% | Quantum Duck, Lightning Fork, Unicorn Lance, Portal Trident, Ice Cream Truck, Zombie Arm, TV Remote, Cuckoo Clock |
| Mythic | 0.5% | Voodoo Doll, Grim Reaper’s Scythe, The Moon, Mirror of Doom |

Rarity reflects how unusual a weapon is, not how strong it is. In Free for all bot fights with four players every weapon wins between about 19% and 31% of the time, and rarer weapons win slightly more often on average (`node tools/arena.js 5000`). Team Carnage, Last Meat Standing and Blood Crown reward other things than kills, so there each weapon's damage gets a small correction (`MODE_POWER` in `js/brawl/weapons.js`).

Six weapons have a passive instead of an ability. It works on its own, so there is no button and no cooldown: Poison Dart Blower (poison that stacks), Snowball Cannon (snowballs grow in flight), Butcher’s Magnet (torn-off parts circle you), Ice Cream Truck (the fourth scoop freezes), Zombie Arm (kills fight for you) and Mirror of Doom (a reflection copies your hits).

The newest weapons play by their own rules:

- **Giraffe Rifle**: hold the ability to look through the scope. Without it the shot goes wide. It hurts more from far away, and never kills a fighter with 200 health in one shot. Enemies you aim at see a glint. Long Neck lifts your view and your shots 15 m up on the island (5 m in the arena) while your body stays down.
- **Pogo Stick**: jump higher and land on heads. The longer the fall, the bigger the damage, and attacking in the air drives you straight down. Big Bounce makes your next three jumps go higher and higher, Bouncy Castle keeps enemies within 8 m bouncing.
- **Piggy Bank**: each hit in a row adds 10% damage, up to 60%. A miss or five seconds without a hit empties the pig. Cash Out adds the damage you took in the last five seconds to your next hit, up to 90. Pay Later puts off all damage for six seconds and then takes it back in installments. A kill cancels the rest.
- **Cement Mixer**: lobbed splats that stop whoever they hit from jumping and rolling for two seconds. Instant Wall puts up a wall that stops people, shots and looks for eight seconds. Bunker is a small fort with firing slits and a way out behind you. Walls can be smashed, never shut anyone in and never block a chest. You can have two at a time.
- **Washing Machine**: six socks. They stay where they land until you pick them up, and with none left you get one back every three seconds. Hot Wash shrinks an enemy to half size and half damage for four seconds. Foam Party hides everything within eight meters, from bots too.
- **Bungee Cord**: a whip that hurts most with its tip. Snap Back ties an enemy to the spot for five seconds: more than seven meters away and they fly back. Tug of War ties nearby enemies together in pairs.
- **Paint Roller**: hits mark an enemy for six seconds, and only you see their outline through walls. Camouflage hides you while you stand still. Identity Crisis gives everyone within 20 meters the same look and no name. You still see who is on your team.
- **Paper Plane**: you fly it yourself in first person for up to five seconds while your body stands still. Hover stops it in the air so you can look around, attack flies on, and jump takes you back. Jumbo Jet picks up to three enemies and drops them where you like. Whoever is carried can shake loose by pressing jump again and again.
- **TV Remote**: quick zaps that also drain 6% of the enemy’s ultimate. Switch Channel swaps places with the enemy under your crosshair. Mute takes abilities and ultimates away from everyone within twelve meters for six seconds.
- **Cuckoo Clock**: hits on the beat deal double damage, the others less than normal. Watch the ring around the crosshair or listen. Rewind puts you back to where you were three seconds ago, with the health you had there. Alarm counts your damage for ten seconds and then deals it again, up to 100 per enemy.

- Modes: Free for all, Gun Game, Team Carnage, Blood Crown and Last Meat Standing. In Blood Crown, whoever kills the king takes the crown, even from range. Free for all, Team Carnage and Blood Crown run either by time (whoever leads at the end) or to a goal (whoever reaches it first). Gun Game and Last Meat Standing always run to a goal. In Gun Game everyone starts with the Wood Axe, each kill gives the next better weapon, and a kill with The Moon wins. You choose 10, 20, 30 or 40 weapons. Matches without a clock end after 20 minutes at the latest.
- **Test weapons** opens a practice arena with the weapon in your preview. Scroll or press V and B to switch weapons. Press P or tap pause to pair any weapon with any perk, including locked ones. Select the same perk again to remove it. Continue takes you back to the arena. Training choices leave your saved loadout untouched.
- The practice dummy has 1000 health and never fights back. It heals after four seconds without a hit. Ultimates refill almost at once and abilities recharge four times as fast. The display at the top counts damage and damage per second. You earn no coins here.
- **Play without a mouse** (when starting a match and in the settings) always aims at the nearest enemy. Tab switches targets. J, K and L are attack, ability and ultimate.
- Events: Thunderstorm, Ice Age with drifting controls, Sawmill, Meteor Shower, Moon Gravity, Blood Frenzy, Blackout and Weapon Roulette.
- After a match, a short highlight replay shows the winner's best moment, such as a multikill, a clutch at low health or the winning kill. A click or Space skips it. There is none after a draw or if the winner has no kills.
- Online there are private rooms with a code and link, and a quick match with a random mode, never the same one twice in a row. Bots fill empty spots. In a private room the host can turn bots off and play with two to four people, or choose two to four fighters including bots. The host sets the mode, the time (1 to 20 minutes) or the goal (any number, such as 7 kills), bot strength, random events, own or random weapons, health (50%, 100% or 150% of each fighter's own, so 100, 200 or 300 for a fighter with normal health), respawn time and how fast ultimates charge. Prizes shrink for matches shorter than two minutes or with a goal below the smallest preset. Latecomers then wait for the next match, and anyone who leaves for good is out. If you lose connection, your spot is kept for 45 seconds.
- The settings can replace blood and organs with confetti, and turn off camera shake and damage numbers.

## Battle Royale

- 25 fighters glide onto Rampage Island, against bots or online. You land with a start weapon you choose from your own, up to Rare. It never drops when you die, and you have it again after a respawn. Weapons that aren't in chests can't be chosen either. Perks work on the island, on your start weapon and on weapons from chests. Chests hold 43 of the weapons, food that heals and items that add up to 100 shield. You carry both: `4` heals, `5` puts on shield, and both take a moment.
- Supply drops land every minute or so with the best loot. Don't stand under them.
- `E` opens chests and picks up weapons, `1` to `3` or the mouse wheel switch between your three slots, `M` opens the map. Weapons you walk over go into a free slot, and you only switch to them if they are rarer than the one in your hand.
- Until 6:00 you come back five seconds after dying, with only your start weapon. After that every death is final. The zone shrinks in six steps, and a match takes about eight to ten minutes.
- `Q` rolls in the direction you are moving, in eight directions, or backwards if you stand still. `E` is for loot here.
- Shots go exactly where the crosshair points, at every distance. The Nail Gun and Stapler scatter around it, and thrown weapons still drop.
- Fights far away stay silent, except for quiet gunshots up to 170 m away and shots that pass close to you. Fighters are visible from far across the island. From 50 m on, they use a simpler figure that is easier to spot.
- Online, the server checks a shot against what you saw when you fired, up to 250 ms back.
- When you are out you get your coins at once, so you can leave or keep watching. Coins count double here: two per kill plus a bonus for the ten best places.
- Weapons have their own range and strength on the island (`js/royale/arms.js`), separate from the arena.
- A cross on the crosshair marks a hit, a bigger red one a kill. Shots throw splinters, sparks, sand, snow or water, depending on what they hit. Outside the zone the screen turns purple.
- **Island graphics** in the settings has four levels. Low leaves out moving shadows, grass and cloud shadows. Medium has them all. High adds denser grass and sharper shadows. Auto starts with Medium on a computer and Low on a phone, and drops to Low if the picture stutters. The arena always looks the same.

## Trophies, rewards and shop

All of this works with and without an account. Without one, it is saved in your browser only, so clearing the browser's data deletes it. All values and prices are starting values and sit in `js/brawl/economy.js`.

- **Trophies** come only from online quick matches, not from private rooms or bot matches. Battle Royale: 30 for the win, 20 for places 2 and 3, 10 up to place 10, 0 up to place 15, then -5. Arena: 12 for the winner or the winning team, 5 for second place, 0 for third, -4 for last place or the losing team. You never fall below 0. Leaving early counts as last place. After a lost connection you have 45 seconds to come back. If you join late, you can't lose any.
- The **trophy road** has 20 rewards up to 2,000 trophies: coins, gems, perks, four fighters and four weapons. What you claimed stays yours.
- There is a **daily gift** for seven days in a row, then it starts again. A missed day doesn't reset anything.
- The **shop** has six daily offers, three weapon skins a week and the locked fighters. The offers are the same for everyone on a given day, minus what you already own. Skins only change how a weapon looks. Gems never buy slot spins or coins, and everything that affects a fight can also be earned for free.
- **Gem packs** are off by default (`PAYMENTS_MODE=off`). `test` uses Stripe's test mode. Gems arrive only after a signed message from Stripe. Real payments are not switched on: read [docs/go-live.md](../docs/go-live.md) first. Buying gems always needs an account.

## On a phone

- The game always lies sideways, in the menu too, even when you hold the phone upright or have rotation locked. Turn the phone to the left.
- In Battle Royale, tap Open or Take for loot, tap a slot to switch weapon, heal or shield, hold Dive to fall faster and tap the small map for the whole island.
- Put your left thumb anywhere on the left half to move, and swipe on the right to look. Push all the way up to sprint. Dragging while you hold Attack, Ability or Ult also turns the camera. Roll goes left or right in the arena. In Battle Royale it follows the stick in every direction, or goes backwards if you stand still.
- **Aim assist** gently pulls towards an enemy near the crosshair, never through a pillar. **Vibration** and **Full screen** only show up where the browser supports them. All three can be turned off in the settings.
- The back gesture pauses a fight instead of leaving the page, and the screen stays on while you play. Invite opens the share menu of the phone.
- Rampaws can be installed from the browser menu. Safari on the iPhone has no full screen for websites, so there the way is Share, then Add to Home Screen.
- The picture gets less sharp when the phone can't keep up, and sharper again once it can.

## Accounts and saved progress

With a database, the server keeps coins, gems, trophies, weapons, perks, fighters, skins, loadout and quests, and the browser only shows them. Without `DATABASE_URL` there are no accounts. Everything except buying gems still works and is saved in the browser. A player can edit that save, which is fine as long as it only affects their own game.

- Everyone starts as a guest straight away. **Settings > Account** links an email address (six-digit code) or a Google account. Guest progress moves along the first time. If that sign-in already has progress, that progress opens and the guest one is deleted.
- A browser save moves over once: weapons, perks, characters, skins, loadout and up to 2,000 coins. Trophies, gems and the four trophy road weapons start fresh, because the server can't check them.
- Slot spins are drawn on the server with the same odds. Online matches are counted and paid by the server, each exactly once. Whoever joins more than 20 seconds late gets their own kills and quests, but no coins for their place. Whoever leaves early keeps their kill coins but counts as last for trophies.
- Bot matches run in the browser and could be faked, so they pay at most 600 coins a day, quests included. They never give gems or trophies.
- With accounts, a new day starts at midnight in Zurich for everyone.
- If the database is down, bot matches still work and the menu says that progress isn't being saved. Online you then play with the starter weapons.
- The server checks weapons, perk levels and fighters when you join, pick or come back. Joining the same room in a second tab takes over your own spot.
- Players can download or delete everything in the same window. Stored personal data: email address and, with Google, the Google ID. No name, picture, IP address or device. Records of gem purchases stay after an account is deleted, without a link to the player.

### Run it with accounts on your computer

You need PostgreSQL 14 or newer installed. `npm run dev` creates its own small database in `.data`, applies the migrations and starts the game. It does not touch other databases. Sign-in codes appear in the console. To use another database, set `DATABASE_URL`. If PostgreSQL is not found, set `PG_BIN` to its `bin` folder.

### Put it online

1. Create a Postgres database, for example on Neon in Frankfurt, close to the game server.
2. Set the variables from `.env.example` in the Vercel project. `BETTER_AUTH_SECRET` is required, and Google and email are optional. Use a separate database for previews.
3. Run `npm run migrate` with `DATABASE_URL_UNPOOLED` set to the direct address. Repeat this after every update that adds a file to `migrations`. Never change a migration that is already applied.

### Run the game server on its own

Vercel cuts every connection after 300 seconds (the most the free plan allows), and a new connection can end up on another instance that doesn't know the room. A Battle Royale takes eight to ten minutes, so online matches need one process that keeps running. The page and the accounts stay on Vercel, so the address and everything saved in the browser stay the same. Until `GAME_SERVER` is set, nothing changes.

1. Create a web service from this repository at a host that runs containers all the time, for example Render, Railway or Fly.io. It builds the `Dockerfile` at the top of the repository, so leave the root directory empty. Pick a region close to the players, such as Frankfurt, **exactly one instance** and no sleeping. Health check: `/healthz`. The host sets `PORT`, otherwise it is 8080.
2. Set `SITE_ORIGINS` there to every address of the page, separated by commas, for example `https://rampaws.vercel.app,https://boxspiel.vercel.app`. Other pages can't connect, and visitors are sent to the first address.
3. Only with accounts: also set `DATABASE_URL`, `BETTER_AUTH_SECRET` and `SITE_URL` there, with the same values as in Vercel. Without them online matches would not pay anything.
4. In Vercel, set `GAME_SERVER` to the address of the new service, for example `https://rampaws-game.example.com`, for Production only. Then redeploy, because the address is written into the page during the build.

Keep both on the same commit: page and game server share the rules, so an old server with a new page can show wrong weapons. Updating or restarting the game server ends the matches that are running. One Battle Royale room needs about a tenth of a CPU core, 150 MB of memory and 60 KB per second for each player.

To go back, remove `GAME_SERVER` and redeploy.

## Running and testing

- `npm test` checks rules, collection and server. The account tests start their own temporary PostgreSQL and are skipped if none is installed. `npm run test:browser` uses Chromium to check the interface and two separate online players. `PART=main`, `weapons`, `accounts`, `split` (page and game server on two addresses), `pocket` or `royale` runs only that part, so you can run them side by side. `PART=full` and `PART=fulltouch` play one whole Battle Royale against bots in the browser, which takes a few minutes. Set `CHROME_PATH` to your Chrome file if needed.
- `node tools/royale-shots.js <folder> [low|medium|high]` photographs six fixed spots on the island by day and night, and measures frame time, draw calls and triangles there.
- `node tools/stress.js` plays full Battle Royale rounds with all 50 weapons, random perks and constant ultimates. It reports crashes, broken numbers, fighters stuck in walls, the largest message and the time per step.
- `node tools/royale.js` plays full Battle Royale rounds with 25 bots and lists the win rate and average place of every weapon.
- `npm run build` creates the static files in `dist`. Vercel uses that folder plus `api/web.js` (accounts) and, without `GAME_SERVER`, `api/arena.js` (matches). Choose the inner `boxspiel` folder as the project root.
- Perks live in `perks.js` (values), `perk-rules.js` (rules), `perk-view.js` (effects), `perk-menu.js` and `perk-icons.js` (menu). `node tools/arena.js --perks` measures their balance in bot fights.
- The shop and rewards live in `economy.js` (values), `market.js` (rules), `pocket.js` (saving without an account), `goods.js`, `reward-menu.js`, `shop-menu.js`, `skin-menu.js` and `coats.js` (skin patterns), on the server in `progress.js` and `payments.js`.
- `server/brawl.js` processes inputs at 60 simulation steps per second. Rooms are kept in memory and are lost when the process changes. Running several server instances needs a shared state service. If the page has another address than the game server, there is no cookie, so the browser first gets a signed ticket from `/api/game/ticket` that is valid for two minutes.
- The arena lives in `js/brawl`: `weapons.js` and `events.js` hold the values, `sim.js` and `skills.js` the rules shared by browser and server. Later batches of weapons have their own files: `arsenal-*.js`, `larder-*.js` and `circus-*.js`, each with `skills` (rules), `models` and `view` (effects). `grip.js` holds where the paws sit on every weapon and how it swings, thrusts and recoils, for the arena, the first-person view and the menu alike. The main menu is a fight poster: `lobby.js` puts it together, `poster.js` prints sheet, name and blood, `rail.js` holds the rail with its pendulum physics, and `stage.js` runs the fighter's show. `../DESIGN.md` says why it looks the way it does. `node tools/arena.js` simulates bot matches and shows kills per weapon, and `--tune` balances the damage factors.
- `npm run vendor` copies Three.js and the fonts with their licenses from the installed packages.
