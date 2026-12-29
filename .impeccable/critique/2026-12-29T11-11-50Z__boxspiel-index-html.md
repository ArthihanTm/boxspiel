---
target: "critique this page of my app: https://rampaws.vercel.app"
p3_count: 28
url: "https://rampaws.vercel.app"
pr: 
title: "Rampaws: Raging Rampage"
total_score: 25
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 6
p2_count: 21
heuristics: [{"n":1,"score":2},{"n":2,"score":3},{"n":3,"score":2},{"n":4,"score":3},{"n":5,"score":2},{"n":6,"score":2},{"n":7,"score":3},{"n":8,"score":3},{"n":9,"score":2},{"n":10,"score":3}]
target_identity: "file:/home/user/boxspiel/boxspiel/index.html"
target_fingerprint: "sha256:dbfa4670252277f846cd8080e4244bb69e8eebe95b87220b159c9120dfed1173"
target_path: /home/user/boxspiel/boxspiel/index.html
timestamp: 2026-12-29T11-11-50Z
slug: boxspiel-index-html
---
## Rampaws main menu: design critique

### The short version
The menu looks great and could only be Rampaws. The live fighter, the crowd, the logo and the jokes sell the game in one glance, and you're two clicks from a bot fight. What fails is the feedback, mostly for people playing online: Quick match, invite links and Battle Royale can all sit there without showing that anything is happening. Friends get the weakest screen in the game, although your product notes count them as half your audience. The biggest opportunity is to make joining a friend feel as good as the menu already looks.

File names are relative to the app folder `boxspiel/`. The live page matches the repo, except for one networking commit that isn't deployed yet.

### Does it feel made for Rampaws?
Yes, clearly. Tap a weapon and the fighter on stage holds it. The loading line is "Sweeping the arena …", the Wood Axe is "Honest craftsmanship", and the slot machine, spotlights and crowd belong to one world. No other product could use this page unchanged.

The automated scan mostly flagged things you chose on purpose: hard shadows, purple gradients and thick button edges. I dropped those, along with alarms about pictures that load later and parts of the match screen that are hidden in the menu. It agreed with the design review on tiny phone text and tap targets. Only the scan caught the invisible focus ring in the slot machine. No enabled text failed the contrast check; the only weak text is the greyed-out "Spin 50" button.

### What's working
- **The stage is a real preview.** Every weapon you tap appears in the fighter's hands, and even locked ones can be tried for free in training.
- **It's honest about chances and prices.** Drop chances are published, you see exactly how many coins you're short, and buying takes a second tap.
- **Bot fights start fast.** Vs bots, then Enter the arena, and your last setup is remembered.

### Fix first (6)

**Quick match can look broken.**
After the click, nothing changes until a seat arrives. When I simulated a server that connects but never answers, the dialog looked the same after 8 seconds and the button was still active. Only the connection attempt has a time limit, not the wait for a seat.
Fix: show "Finding an arena…" with a Cancel button straight away, and give up with a clear message after about 8 seconds.
Where: `js/brawl/net.js:39`, `js/brawl/main.js:475`.

**Online matches probably cut out after five minutes.**
The live page still connects to the game server on Vercel, and your README says Vercel cuts every connection after 300 seconds. A Battle Royale takes 8 to 10 minutes. I concluded this from the code and the live page; I didn't play a live match to confirm it.
Fix: set up the separate game server from your latest commit, set `GAME_SERVER` and redeploy. Until then, warn players or offer Battle Royale against bots only.
Where: `vercel.json`, README section "Run the game server on its own".

**An invite link opens the normal menu with no sign of joining.**
Your friend sees Vs bots, Online and Battle Royale, and may click away before the room appears.
Fix: when the link has a room code, show "Joining room ABCDE…" from the loading screen until they're in or it fails.
Where: `js/brawl/main.js:629`.

**Pressing Escape kills the link you just sent.**
If nobody has joined yet, closing the room dialog deletes the room without a word. Your friend then reads "This room no longer exists. Is the code right?"
Fix: closing should shrink the room to a small "Room ABCDE, 1/4" badge. Only "Leave room" should end it, after a confirmation.
Where: `js/brawl/main.js:487`.

**When loading fails, players get developer instructions.**
They read "Please start the game through the local server and check that WebGL is enabled", with no button.
Fix: use two messages. For network trouble: "The arena couldn't load. Check your connection." with Try again. For missing 3D graphics: suggest another browser.
Where: `index.html:476`.

**New players can't choose which weapon they start with.**
They own three weapons for three slots. Picking slot 1 and then the Pistol changes nothing except the text "Next pick → 2", and the match starts with the axe.
Fix: if the weapon is already in the loadout, swap it with the selected slot.
Where: `js/brawl/main.js:97`.

### Worth fixing (21)

**Friends in a room are all called Rocko.**
People who join by link never see the name field, so host and guest show up with the same name.
Fix: make your own name editable in the room and number duplicates.
Where: `js/brawl/main.js:475`, `index.html:262`.

**You can't change fighter or weapon without leaving the room.**
Fix: add "Change" to your own seat and keep the room open behind it.
Where: `#room`.

**Guests see match options that look clickable but aren't.**
The only large button they get is "Leave room".
Fix: show a summary such as "Free for all, 3 min" and make "Waiting for the host" the main element.
Where: `#room`.

**You can pick a locked fighter and then play someone else.**
With locked Axel on stage, the match starts with Rocko and doesn't say so.
Fix: show "You'll fight as Rocko with Wood Axe" in the start dialog.
Where: `js/brawl/main.js:108`.

**Desktop beginners never learn how to move.**
In the first 20 seconds the only hint is "Tab: lock on to an enemy". Phone players get lessons for three matches.
Fix: give desktop the same lessons: move, aim, attack, jump, roll.
Where: `js/brawl/main.js:603`.

**The warning that progress lives in this browser is buried.**
It sits in the tips under Controls, so people find out when they switch devices.
Fix: say it in Rewards and Shop, and after the first unlock.
Where: `index.html:433`.

**The top bar turns into unexplained icons.**
At 1240 px and narrower the labels vanish. A coin opens the slot machine and a gem opens the shop, without tooltips.
Fix: keep short labels, at least for Shop and Slots, and give Slots a slot-machine icon.
Where: `arena.css:1332`.

**Phones never explain how to earn trophies.**
Fix: show a one-line version instead of hiding the text.
Where: `arena.css:1337`.

**The worst odds are cut off on phones.**
Legendary is sliced in half and Mythic (0.5%) is below the edge, with only a clipped row to hint at more.
Fix: use tighter rows or two columns so all six tiers fit.
Where: `#slotOdds`, 352 of 495 px visible at 844x390.

**Battle Royale bots use a difficulty you set somewhere else.**
It comes from the Vs bots dialog, and the Royale dialog never mentions it.
Fix: add Easy, Medium and Hard to the Royale dialog.
Where: `js/brawl/main.js:273`.

**A failed Battle Royale search drops you in the Online dialog.**
Fix: return to the Royale dialog and show the error there.
Where: `js/brawl/main.js:473`.

**"The game server can't be reached" has no next step.**
Fix: add Try again and Play vs bots buttons.
Where: `#netError`.

**"Vs 24 bots" seems to do nothing on a slow connection.**
At a simulated 1.6 Mbps the match started 14.8 seconds after the click, with no sign of loading.
Fix: change the button to "Loading the island…" and disable it.
Where: `js/brawl/main.js:477`.

**Nobody tells you Battle Royale doesn't work with friends.**
Private rooms only offer the five arena modes.
Fix: say so in both dialogs, or support it.
Where: `#room`, `#royaleBox`.

**You can't tell whether a weapon is any good.**
Only the ability and ultimate are described. Damage, speed and range are missing.
Fix: add three or four bars like the fighter stats, plus a Melee or Ranged tag.
Where: weapon card and details, `js/brawl/lobby.js:31`.

**Phone buttons are too small to hit reliably.**
At 844x390 the fighters are 30x30 px, the fighter info button 67x24, the filters 29 high and the top bar 34 high. On a 667x375 phone the fighters shrink to about 24x24.
Fix: make the fighters a swipeable row with 40 px targets and enlarge the touch area of the rest.
Where: `#choices`, `#fighterBio`, `#filters`, `.topbar`.

**Phone text gets too small to read.**
"+ Perk" and the slot numbers are 9 px, the filters and "Next pick" 10 px, "Starter" 11 px.
Fix: 12 px minimum. "Next pick" can go once weapons swap.
Where: `arena.css:405`.

**On phones all fighters look the same.**
Stats, traits and weapon abilities are hidden behind small info buttons.
Fix: show the trait in one line under the name.
Where: `arena.css:350`, `arena.css:391`.

**The first load is long and shows no progress.**
The menu took about 4 to 6 seconds on desktop and 5 to 8 on phone, and 10 on a slow connection. My test machine has no graphics card, so real devices should be faster. Phones also load the page twice, with 225 requests in total.
Fix: add a progress bar, and bundle the 100 or so scripts into a few files.
Where: `#loading`, `tools/build.js`, `js/brawl/turn.js`.

**A waiting gift is easy to miss.**
The Rewards button only turns from cream to green, and the text stays "0".
Fix: add the dot you already use on the Daily gift tab.
Where: `arena.css:1289`.

**Keyboard players lose their place in the slot machine.**
The focus ring is purple on a purple cabinet and effectively invisible (about 1.1:1). The turquoise ring on the cream weapon card is weak too (1.7:1).
Fix: use a white ring in the slot machine and a dark one on the weapon card.
Where: `style.css:94`, `arena.css:262`.

### Polish (28)
- **"Slots" means two things.** It's both the slot machine and the loadout. Call the machine "Spin" or "Weapon Slots".
- **"Next pick", "Starter" and "Start weapon" overlap.** Use one term, such as "First weapon". `#nextSlot`, `#equippedText`, `#royaleBox`.
- **The shop says "Characters", everything else says "Fighter".** Use "Fighters".
- **"Until 6:00 you come back" reads like a time of day.** Write "For the first 6 minutes". `index.html:249`.
- **"Next: 100 coins in 50" lacks a unit.** Write "in 50 trophies". `js/brawl/reward-menu.js:42`.
- **The name field suggests "Nameless", but an empty name becomes the fighter's name.** Show that name as the placeholder. `index.html:262`.
- **Icons have double meanings.** The crown, the people and the crosshair each stand for two or three things. Give the modes their own icons.
- **Quick match doesn't say the mode is random.** Add a short line under the button. `#quick`.
- **The main buttons mix opponents and modes.** Battle Royale also has bots and online play. Add a one-line subtitle to each.
- **Clicking outside a dialog doesn't close it.** Allow it everywhere except in a room.
- **Keyboard focus starts on Close in almost every dialog.** Pressing Enter twice opens and closes it. Start on the main action.
- **Vs bots is the eighth Tab stop.** Put the play buttons before the top bar in the markup.
- **"Done" in Settings is clipped at the bottom.** Pin it, as in Vs bots. Seen at 844x390 and 1280x720.
- **The two Settings columns are about 3 px out of line on phones.** Use shared grid rows.
- **Rewards repeat themselves ("100 coins / Coins").** Drop the second line. `js/brawl/reward-menu.js:14`.
- **If copying the link fails, an unexplained text field appears.** Label it "Copy this link". `index.html:272`.
- **Guests also see "Your room".** Use the host's name. `js/brawl/main.js:435`.
- **The Gems tab leads nowhere.** The text is honest, but hide the tab while sales are off and explain free gems elsewhere.
- **The digit 0 nearly closes up at small sizes.** Use Fredoka bold for small numbers. `#slotMoney`, top bar.
- **The result screen mentions the slot machine but doesn't link to it.** Make it a link. `#end`.
- **Match options sit below the fold.** On phones, Vs bots shows 248 of 355 px and the room 239 of 838. Move difficulty up and shorten the room.
- **Battle Royale controls are listed twice.** Keep the short list and link to Controls.
- **Screen readers announce the shop as "Shop 0 0".** Move the coin and gem counts out of the heading. `index.html:340`.
- **"Slots" is called "Open slot machine" for voice control.** Include the visible word in the label. `js/brawl/lobby.js:250`.
- **The name field in Online ends 4 px short of the buttons.** Align their right edges.
- **The Battle Royale text runs very wide on phones.** Lines reach about 97 characters. Cap the width and loosen the line spacing slightly. `arena.css:1256`.
- **Some small labels sit just under 12 px.** Raise the reward and shop type labels. `arena.css:1308`.
- **Weapon tiles can start out blank.** Two rows were still empty about 2.5 seconds after the menu appeared, possibly because of my slow test machine. Show a grey silhouette until the picture is ready.

### How different visitors fare
- **A friend with an invite link** sees no sign of joining, lands as a second Rocko, can't change fighter, and finds the link dead if the host closed the dialog too early.
- **A stranger on a phone** taps Quick match and sees nothing, may be cut off after five minutes, and gets no retry button when the server is down.
- **A first-time player on a computer** can't put the Pistol first and enters the arena without learning the movement keys.
- **Someone playing one-handed on a phone** struggles with 24 to 30 px fighter buttons and 9 px text.
- **Someone using only the keyboard** tabs through the whole top bar to reach the play buttons and can't see where they are in the slot machine.

### Design health: 25 of 40, acceptable
| | Score | What would raise it |
|---|---|---|
| You can tell what's happening | 2 | Quick match can look broken; an invite link opens the normal menu; "Vs 24 bots" seems to do nothing |
| Speaks the visitor's language | 3 | "Slots" means two things; overlapping weapon terms; "Until 6:00" |
| Easy to undo and get out | 2 | Escape kills the link; can't choose the start weapon; can't change fighter in a room |
| Consistent | 3 | Failed Royale search lands in Online; "Characters" and "Fighter"; icons with double meanings |
| Prevents mistakes | 2 | Escape kills the link; locked fighter swapped silently; hidden bot difficulty |
| Nothing to remember | 2 | Unexplained icons; no weapon values; hidden fighter traits on phones |
| Fast for people who come back | 3 | Focus starts on Close; Vs bots is the eighth Tab stop |
| Nothing unnecessary | 3 | Phone text too small; repeated reward labels |
| Helps recover from errors | 2 | Developer instructions when loading fails; no next step when the server is down |
| Help when it's needed | 3 | No movement lesson on desktop; trophy rule hidden on phones |

### Worth thinking about
- If a friend's link is the most important way in, why does it lead to the least designed screen?
- What if a room weren't a dialog at all, but your friends standing next to you on the stage?
- Does a newcomer need to see 47 locked weapons before their first fight?

I tested with a brand-new player in Chromium only. I didn't try real phones, Safari, live online matches or the account dialog, which is hidden on the live page.

## Reference block

#### All Findings
| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| F1 | P1 | 1 | `js/brawl/net.js:39`, `js/brawl/main.js:475`. | Quick match can look broken. | show "Finding an arena…" with a Cancel button straight away, and give up with a clear message after about 8 seconds. |
| F2 | P1 | 1 | `vercel.json`, README section "Run the game server on its own". | Online matches probably cut out after five minutes. | set up the separate game server from your latest commit, set `GAME_SERVER` and redeploy. Until then, warn players or offer Battle Royale against bots only. |
| F3 | P1 | 1 | `js/brawl/main.js:629`. | An invite link opens the normal menu with no sign of joining. | when the link has a room code, show "Joining room ABCDE…" from the loading screen until they're in or it fails. |
| F4 | P1 | 3 | `js/brawl/main.js:487`. | Pressing Escape kills the link you just sent. | closing should shrink the room to a small "Room ABCDE, 1/4" badge. Only "Leave room" should end it, after a confirmation. |
| F5 | P1 | 9 | `index.html:476`. | When loading fails, players get developer instructions. | use two messages. For network trouble: "The arena couldn't load. Check your connection." with Try again. For missing 3D graphics: suggest another browser. |
| F6 | P1 | 3 | `js/brawl/main.js:97`. | New players can't choose which weapon they start with. | if the weapon is already in the loadout, swap it with the selected slot. |
| F7 | P2 | 6 | `js/brawl/main.js:475`, `index.html:262`. | Friends in a room are all called Rocko. | make your own name editable in the room and number duplicates. |
| F8 | P2 | 3 | `#room`. | You can't change fighter or weapon without leaving the room. | add "Change" to your own seat and keep the room open behind it. |
| F9 | P2 | 4 | `#room`. | Guests see match options that look clickable but aren't. | show a summary such as "Free for all, 3 min" and make "Waiting for the host" the main element. |
| F10 | P2 | 5 | `js/brawl/main.js:108`. | You can pick a locked fighter and then play someone else. | show "You'll fight as Rocko with Wood Axe" in the start dialog. |
| F11 | P2 | 10 | `js/brawl/main.js:603`. | Desktop beginners never learn how to move. | give desktop the same lessons: move, aim, attack, jump, roll. |
| F12 | P2 | 1 | `index.html:433`. | The warning that progress lives in this browser is buried. | say it in Rewards and Shop, and after the first unlock. |
| F13 | P2 | 6 | `arena.css:1332`. | The top bar turns into unexplained icons. | keep short labels, at least for Shop and Slots, and give Slots a slot-machine icon. |
| F14 | P2 | 10 | `arena.css:1337`. | Phones never explain how to earn trophies. | show a one-line version instead of hiding the text. |
| F15 | P2 | 1 | `#slotOdds`, 352 of 495 px visible at 844x390. | The worst odds are cut off on phones. | use tighter rows or two columns so all six tiers fit. |
| F16 | P2 | 5 | `js/brawl/main.js:273`. | Battle Royale bots use a difficulty you set somewhere else. | add Easy, Medium and Hard to the Royale dialog. |
| F17 | P2 | 9 | `js/brawl/main.js:473`. | A failed Battle Royale search drops you in the Online dialog. | return to the Royale dialog and show the error there. |
| F18 | P2 | 9 | `#netError`. | "The game server can't be reached" has no next step. | add Try again and Play vs bots buttons. |
| F19 | P2 | 1 | `js/brawl/main.js:477`. | "Vs 24 bots" seems to do nothing on a slow connection. | change the button to "Loading the island…" and disable it. |
| F20 | P2 | 10 | `#room`, `#royaleBox`. | Nobody tells you Battle Royale doesn't work with friends. | say so in both dialogs, or support it. |
| F21 | P2 | 6 | weapon card and details, `js/brawl/lobby.js:31`. | You can't tell whether a weapon is any good. | add three or four bars like the fighter stats, plus a Melee or Ranged tag. |
| F22 | P2 | 5 | `#choices`, `#fighterBio`, `#filters`, `.topbar`. | Phone buttons are too small to hit reliably. | make the fighters a swipeable row with 40 px targets and enlarge the touch area of the rest. |
| F23 | P2 | 8 | `arena.css:405`. | Phone text gets too small to read. | 12 px minimum. "Next pick" can go once weapons swap. |
| F24 | P2 | 6 | `arena.css:350`, `arena.css:391`. | On phones all fighters look the same. | show the trait in one line under the name. |
| F25 | P2 | 1 | `#loading`, `tools/build.js`, `js/brawl/turn.js`. | The first load is long and shows no progress. | add a progress bar, and bundle the 100 or so scripts into a few files. |
| F26 | P2 | 1 | `arena.css:1289`. | A waiting gift is easy to miss. | add the dot you already use on the Daily gift tab. |
| F27 | P2 | 1 | `style.css:94`, `arena.css:262`. | Keyboard players lose their place in the slot machine. | use a white ring in the slot machine and a dark one on the weapon card. |
| F28 | P3 | 2 | see headline | "Slots" means two things. | It's both the slot machine and the loadout. Call the machine "Spin" or "Weapon Slots". |
| F29 | P3 | 2 | `#nextSlot`, `#equippedText`, `#royaleBox` | "Next pick", "Starter" and "Start weapon" overlap. | Use one term, such as "First weapon". `#nextSlot`, `#equippedText`, `#royaleBox`. |
| F30 | P3 | 4 | see headline | The shop says "Characters", everything else says "Fighter". | Use "Fighters". |
| F31 | P3 | 2 | `index.html:249` | "Until 6:00 you come back" reads like a time of day. | Write "For the first 6 minutes". `index.html:249`. |
| F32 | P3 | 2 | `js/brawl/reward-menu.js:42` | "Next: 100 coins in 50" lacks a unit. | Write "in 50 trophies". `js/brawl/reward-menu.js:42`. |
| F33 | P3 | 5 | `index.html:262` | The name field suggests "Nameless", but an empty name becomes the fighter's name. | Show that name as the placeholder. `index.html:262`. |
| F34 | P3 | 4 | see headline | Icons have double meanings. | The crown, the people and the crosshair each stand for two or three things. Give the modes their own icons. |
| F35 | P3 | 1 | `#quick` | Quick match doesn't say the mode is random. | Add a short line under the button. `#quick`. |
| F36 | P3 | 2 | see headline | The main buttons mix opponents and modes. | Battle Royale also has bots and online play. Add a one-line subtitle to each. |
| F37 | P3 | 3 | see headline | Clicking outside a dialog doesn't close it. | Allow it everywhere except in a room. |
| F38 | P3 | 7 | see headline | Keyboard focus starts on Close in almost every dialog. | Pressing Enter twice opens and closes it. Start on the main action. |
| F39 | P3 | 7 | see headline | Vs bots is the eighth Tab stop. | Put the play buttons before the top bar in the markup. |
| F40 | P3 | 8 | see headline | "Done" in Settings is clipped at the bottom. | Pin it, as in Vs bots. Seen at 844x390 and 1280x720. |
| F41 | P3 | 8 | see headline | The two Settings columns are about 3 px out of line on phones. | Use shared grid rows. |
| F42 | P3 | 8 | `js/brawl/reward-menu.js:14` | Rewards repeat themselves ("100 coins / Coins"). | Drop the second line. `js/brawl/reward-menu.js:14`. |
| F43 | P3 | 9 | `index.html:272` | If copying the link fails, an unexplained text field appears. | Label it "Copy this link". `index.html:272`. |
| F44 | P3 | 2 | `js/brawl/main.js:435` | Guests also see "Your room". | Use the host's name. `js/brawl/main.js:435`. |
| F45 | P3 | 8 | see headline | The Gems tab leads nowhere. | The text is honest, but hide the tab while sales are off and explain free gems elsewhere. |
| F46 | P3 | 8 | `#slotMoney` | The digit 0 nearly closes up at small sizes. | Use Fredoka bold for small numbers. `#slotMoney`, top bar. |
| F47 | P3 | 7 | `#end` | The result screen mentions the slot machine but doesn't link to it. | Make it a link. `#end`. |
| F48 | P3 | 6 | see headline | Match options sit below the fold. | On phones, Vs bots shows 248 of 355 px and the room 239 of 838. Move difficulty up and shorten the room. |
| F49 | P3 | 10 | see headline | Battle Royale controls are listed twice. | Keep the short list and link to Controls. |
| F50 | P3 | 2 | `index.html:340` | Screen readers announce the shop as "Shop 0 0". | Move the coin and gem counts out of the heading. `index.html:340`. |
| F51 | P3 | 4 | `js/brawl/lobby.js:250` | "Slots" is called "Open slot machine" for voice control. | Include the visible word in the label. `js/brawl/lobby.js:250`. |
| F52 | P3 | 4 | see headline | The name field in Online ends 4 px short of the buttons. | Align their right edges. |
| F53 | P3 | 8 | `arena.css:1256` | The Battle Royale text runs very wide on phones. | Lines reach about 97 characters. Cap the width and loosen the line spacing slightly. `arena.css:1256`. |
| F54 | P3 | 8 | `arena.css:1308` | Some small labels sit just under 12 px. | Raise the reward and shop type labels. `arena.css:1308`. |
| F55 | P3 | 1 | see headline | Weapon tiles can start out blank. | Two rows were still empty about 2.5 seconds after the menu appeared, possibly because of my slow test machine. Show a grey silhouette until the picture is ready. |

#### Heuristic Scores
1: 2, 2: 3, 3: 2, 4: 3, 5: 2, 6: 2, 7: 3, 8: 3, 9: 2, 10: 3

#### Run Details
Method: dual-agent (A: abc27460c08c06e3b · B: a0aab04117f8a80ea)
- Viewed live at https://rampaws.vercel.app; rooms, matchmaking and failure states tested on a local copy. Live and repo differ only in js/brawl/net.js and ticket() in js/brawl/main.js.
- CLI markup scan of index.html: exit 2, 63 hits (41 primary, 22 advisory). URL scans at 1440x900 and 390x844: exit 2, 23 hits each. Mostly false positives for brand choices.
- Overlay ran on the live page (menu plus 6 dialogs on desktop, 7 on phone). Not run locally because the CSP blocks foreign scripts.
- Alignment: 2 hits at 1440x900, 4 at 844x390, none kept after reading the crops. Dialogs cannot be reached by the measure command.
- F2 is inferred from code, README and the live markup, not observed in a match.
- Not tested: live online matches, account dialog (hidden), payment dialogs, real devices, Safari, screen reader output.
