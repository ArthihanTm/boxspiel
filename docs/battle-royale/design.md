# Battle Royale: Design

## Warum

Rampaws soll neben der Arena einen großen Modus bekommen: viele Spieler, eine Insel, Truhen, eine schrumpfende Zone und das chaotische Gefühl des Spiels mit Events und verrückten Waffen. Vorbilder sind Warzone und Fortnite Reload. Die Arena bleibt so, wie sie ist.

## Ziele

- 25 Spieler pro Runde. Die Schnellsuche funktioniert wie in der Arena; nach etwa 30 Sekunden füllen Bots die leeren Plätze.
- Solo-Runde gegen 24 Bots.
- Absprung mit Gleiten; mit Sprint stürzt man schneller.
- Alle starten mit ihrer Startwaffe (siehe unten), Bots mit der Holzaxt. Truhen geben eine von 43 Waffen (seltener Stufe für Stufe), dazu Snacks (Heilung) und Schildstücke. Es gibt 3 Waffenplätze.
- 200 HP plus bis zu 100 Schild.
- Bis 6:00 kommt man nach dem Tod nach 5 Sekunden aus der Luft zurück, nur mit der Startwaffe. Danach ist jeder Tod endgültig, und Ausgeschiedene schauen anderen zu.
- Die Zone schrumpft in 6 Stufen; eine Runde dauert etwa 8 bis 10 Minuten.
- Arena-Events laufen in einem Gebiet der Insel, nicht überall.
- Münzen: doppelt so viele wie in der Arena, pro Kill und als Bonus für die besten zehn Plätze. Wer ausscheidet, bekommt sie sofort und darf gehen.

## Anti-Ziele

- Nichts an der Arena ändern. Gesetzte Arena-Matches müssen vor und nach dem Umbau denselben Ablauf haben.

## Ansätze

1. **Royale als Regelschicht auf dem Arena-Kampf (gewählt).** Dieselbe Simulation, Waffen und Bots; ein Orts-Layer (`place.js`) tauscht Stadion gegen Insel, und Regel-Hooks (`tick`, `act`, `died`, `respawn`, `judge`, `area`) fügen Zone, Truhen und Leben hinzu. Vorteil: alle Waffen und Effekte funktionieren sofort, Arena-Code bleibt gleich.
2. Eigene Simulation für Royale. Mehr Freiheit, aber jede Waffe und jeder Effekt müsste doppelt gepflegt werden.
3. Royale als großer Arena-Modus ohne eigenen Ort. Einfach, aber ohne Häuser, Höhen und Wege fühlt es sich nicht wie Battle Royale an.

## Umsetzung

- `js/brawl/place.js`: aktueller Ort (`here`), Arena als Standard. Die Simulation ruft vor jedem Schritt `use(m.place)` auf.
- `js/royale/`:
  - `rules.js`: Runde, Zone, Truhen, Beute, Schild, Leben;
  - `bots.js`: Wege per A*, Truhen suchen, Zone meiden; gekämpft wird mit dem Arena-Bot;
  - `wire.js`: pro Spieler gefilterter und gepackter Stand (siehe Netz);
  - `lag.js`: Zurückspulen für faire Treffer (siehe Netz);
  - `map.js` und `look.js`: Umschaltpunkte für die Map-Daten und die Map-Ansicht;
  - `scene.js` und `client.js`: Ansicht und Anzeige im Browser, nur bei Bedarf geladen.
- Server (`server/brawl.js`): eigene Royale-Suche getrennt von der Arena, Einstieg bis 1 Minute vor 6:00, 15 Updates pro Sekunde mit gefiltertem Stand (unter 14 KB, `test/royale-shots.test.js` misst ganze Runden).
- Steuerung: `Q` rollt in Laufrichtung (acht Richtungen, im Stand nach hinten). Die Richtung wird beim Start in der Welt festgelegt (`act.to`), eine Kameradrehung verbiegt die Rolle nicht. `E` öffnet Truhen und nimmt Waffen, `1` bis `3` oder das Mausrad wechseln den Platz, `4` heilt, `5` legt Schild an. Auf dem Handy tippt man die Plätze und den Hinweis in der Mitte an.

## Map

Eigene Insel, rund 600 m breit, mit Biomen von Stadt, Wiese, Strand, Wüste und Schnee bis zu Vulkan, Pilzsumpf und Fleischland. Nichts steht im Raster: Paw City ist ein Pfotenabdruck aus krummen Straßen, und Häuser, Autos und Kleinkram werden mit festem Startwert zufällig an die Wege gestellt. Wahrzeichen: Jahrmarkt, Ufo-Absturz, Riesengerippe, Riesenente. Sprungpilze und Trampoline schleudern Spieler hoch.

- `land.js`: Gelände, Biome, Fluss, Buchten, Straßen (`ROADS`, Stadtstraßen mit `city`, Feldwege mit `dirt`).
- `map-data.js`: Häuser, Orte, Truhen, Hindernisse, Wegenetz der Bots. Rein rechnerisch, läuft auf Server und Client gleich.
- `ground.js`, `houses.js`, `things.js`, `wonders.js`, `chest.js`, `pen.js`, `map-view.js`: nur Optik.

Die Insel selbst ist in jeder Runde gleich. Aus der Zahl `roll` der Runde folgen fehlende Truhen (etwa 30 %), der Hotspot mit bester Beute und der Himmel; die Zone zieht zufällig zur Seite. So sehen alle Spieler dasselbe, ohne dass mehr übertragen wird.

Die erste Map, Knockout Cay von ChatGPT (nach `map-prompt.md`), ist damit abgelöst. Die Testseite `royale-map.html` gehört noch zu ihr. Die Platzhalter-Insel (`stub-map.js`) bleibt als Ersatz im Ordner.

## Waffen

`arms.js` ändert die Werte der Arena-Waffen nur für die Insel; in der Arena gilt weiter `weapons.js`.

- Schusswaffen reichen weiter (Pistole 46 m, Laser 72 m) und verlieren ab halber Reichweite Schaden. Geschosse fliegen schneller.
- `power` ist die Stärke auf der Insel. Sie ist aus vollen Runden mit 25 Bots eingestellt: seltenere Waffen gewinnen etwas öfter, keine tötet mit einem Treffer aus vollem Leben.
- `node tools/royale.js` misst das nach: jeder Bot behält eine feste Waffe, gezählt werden Siege und mittlerer Platz.
- Das Giraffengewehr dreht die Abschwächung um: 35 Schaden aus der Nähe, 60 ab 60 m, Reichweite 150 m, ein Schuss alle 3 s. Mit den Startwerten 70 bis 120 und 1,8 s gewann es in Bot-Runden rund ein Viertel aller Spiele. Kein Schuss kostet mehr als 199 Leben. Auch Nahkämpfer bekommen den vollen Schaden ab. Das Zielfernrohr ist ein eigenes gehaltenes Eingabebit (512), der lange Hals hebt Blick und Schüsse um bis zu 15 m, unter einem Dach nur bis zur Decke.
- Bots ab Mittel nutzen das Giraffengewehr bis 60 m, zielen mit Reaktionszeit und schießen auch daneben.
- Mauern des Betonmischers liegen in `m.walls` und über der Karte (`js/brawl/walls.js`): Laufen, Schüsse, Sicht, Kamera und Bots fragen dieselbe Stelle. Vor dem Bauen prüft `works-skills.js`, dass niemand eingemauert, keine Truhe verdeckt und kein letzter Ausgang verbaut wird. Höchstens zwei je Spieler.
- Den Papierflieger fliegt der Server, der Client schickt nur Blick und Knöpfe. Solange er fliegt, zählt sein Ort als Mitte der Sicht (`seatOf`), auch dafür, was in die Nachricht kommt. Über das Meer hinaus kann er niemanden tragen.
- Schaum und Tarnung gelten auch für Bots: `noticed` in `gadget-skills.js` liefert nur, wen man sehen kann.
- Der Takt der Kuckucksuhr wird mit der Verzögerung des Spielers (`m.delay`) zurückgerechnet.
- Nahkämpfer schlagen etwas weiter, springen beim Schlag nach vorn, laufen schneller und halten Beschuss besser aus (`STRIDE`, `TOUGH`).
- Schwere Nahkampfwaffen (Mond, Sense, Dreizack, Lanze, Hai, Axt, Farbroller, Rasenmäher, Säge, Springteufel, Bungee, Kuckucksuhr) brauchen auf offenem Feld Reichweite, nicht Schaden: In Bot-Runden half dem Mond selbst doppelter Schaden nicht, weil er langsam ausholte und Gegner aus der eigenen Reichweite stieß. Sie reichen deshalb weiter, einige holen schneller aus und stoßen weniger.
- Die Kuckucksuhr trifft im Takt doppelt. Ihre Stärke bleibt deshalb unter 2,49, sonst wäre ein Schlag tödlich. Ein Test prüft für jede Truhenwaffe Schlag und Fähigkeit gegen volles Leben.
- Pfanne, Pömpel, Schild, Kaktus und Magnet werfen etwas, statt zuzuschlagen.
- Ultimates, die in der Arena alle treffen, wirken hier nur im Umkreis von 24 m.
- Nicht in Truhen: Startaxt, Voodoo-Puppe, Baguette, Gans, Känguru, Spiegel und Zombie. Sie brauchen den engen Ring.

## Startwaffe und Perks

- Zur Wahl stehen eigene Waffen bis Selten, die auch in Truhen liegen (`canStart` in `arms.js`), sonst die Holzaxt. Sie liegt im Fach `own`, fällt beim Tod nicht zu Boden und ist nach dem Neustart wieder da. Wer sie gegen eine Fundwaffe tauscht, lässt sie wie jede andere liegen und bekommt sie beim nächsten Leben zurück.
- Ein Perk hängt an seiner Waffe, egal ob Startwaffe oder Fund. Bots tragen nur Perks, wenn ein Mensch welche mitbringt.
- Unverändert übernommen: Sharpened, Light, Quick Hands, Vampire, Heavy, Bonesaw, Sauce, Adrenaline, Hype, Chicken, Meat, Grudge, Encore, Loan, Nine Lives und Headless. An die Insel angepasst: Slip, Parts, Sender, Corpse, Piñata, Rope, Crowd, Potato, Laugh (Höhe des Bodens, Reichweite) und Final Form (die Uhr läuft erst nach der Landung).
- `test/royale-perks.test.js` hat für jeden der 26 Perks einen Beweis.

## Figuren mit eigener Regel

Axel, Nutmeg, Rico und Puff haben neben Zahlenwerten eine Eigenart (`gift` in `js/brawl/fighters.js`, Regeln in `js/brawl/traits.js`). Sie gelten in der Arena und auf der Insel.

- Nutmegs Segeln ist kein zweiter Fallschirm: 20 Ausdauer pro Sekunde, höchstens fünf Sekunden, und bis zur Landung kommt nichts zurück. Unter dem Schirm, in einem Kanal, betäubt oder in der Rolle geht es nicht. Eigenes Eingabe-Bit 1024, damit gehaltenes Springen bei allen anderen nichts ändert.
- Ricos Gespür ist reine Anzeige: `sensed` sucht geschlossene Truhen bis 25 m, `scene.js` zeichnet sie ohne Tiefentest. Welche Truhen offen sind, weiß jeder Client ohnehin, es reist also nichts Zusätzliches mit.
- Puffs Stacheln wirken einen Takt später (`f.sting`). So fällt niemand mitten im eigenen Schlag um, und zurückgegebener Schaden kann nichts weiter auslösen. Aufgebläht ist nur die Zeichnung, `size` und damit die Trefferfläche bleiben gleich.
- `glide` und `puff` sehen auch andere. Axels Zähler und Ricos Pause gehen nur an einen selbst.
- Die Köpfe, Schwänze und Stacheln stehen in `js/creatures.js`. Neue Figuren kommen dort als Eintrag dazu, statt überall Sonderfälle nach Nummer zu bekommen.

## Heilung und Schild tragen

- Heilung und Schild wandern beim Drüberlaufen in die Tasche und werden nie von selbst verbraucht. Es passen 4 Snacks, 2 Feasts, 4 Schildtränke und 2 Schildplatten hinein.
- Die Taste nimmt das kleinste Stück, das reicht, sonst das größte. Fehlt nichts, passiert nichts.
- Benutzen dauert 1,1 bis 2,4 Sekunden, macht langsam und verhindert Sprinten. Angriff, Fähigkeit, Ausweichen, Betäubung oder ein Waffenwechsel brechen ab, das Stück bleibt dann erhalten. Andere sehen, was man gerade isst oder trinkt.
- Beim Tod fällt der Inhalt der Tasche zu Boden.

## Supply Drops

- Der erste kommt nach gut einer Minute, danach alle 70 bis 90 Sekunden, solange die Zone größer als 40 m ist (`SUPPLY` in `rules.js`).
- Eine Kiste schwebt 16 Sekunden an einem Ballon herab, auf einen freien Platz unter offenem Himmel im kommenden Kreis. Alle hören die Ansage, sehen die Lichtsäule und finden die Kiste auf beiden Karten.
- Wer im roten Kreis darunter steht, wird platt.
- Inhalt: zwei Waffen ab Epic, ein Feast, eine Platte und zwei Schildtränke.
- Zwei von drei Bots in der Nähe laufen hin.

## Grafik der Insel

Cartoon mit Tuschelinien und flachen Farben, nur reicher. Die Arena nutzt dieselben Materialien, aber ohne den Zusatz `ISLAND` (`goOutside` in `js/art.js`), deshalb bleibt sie Pixel für Pixel gleich.

- `light.js`: zwei Schattenkarten. Die feste (Häuser, Bäume, Dinge) wird erst nach 5 m Weg neu gezeichnet, die bewegte (Kämpfer) jedes zweite Bild. Ab 36 m gehen sie in die gemalten Bodenschatten über.
- `ground.js`: Boden, Wasser, Himmel. Eine zweite Karte enthält den weichen Schatten am Fuß der Dinge, das Licht aus Fenstern und Lampen bei Nacht und Stellen ohne Gras.
- `meadow.js`: Gras und Blumen in Kacheln von 6 m rund um die Kamera, mit Wind. Sie weichen Kämpfern aus.
- `surface.js`: Material an einer Stelle, ohne Three.js. `sparks.js` macht daraus Einschläge, dazu Mündungsfeuer und Leuchtspuren.
- Poster, Lampen, Teppiche und Rahmen an den Häusern sind flach oder hängen über Kopfhöhe. Nichts davon versperrt den Weg, die Bots müssen es nicht kennen.
- Kleinteile und Linien blenden mit der Entfernung aus (`FINE` und `LINES` in `map-view.js`). Wahrzeichen behalten ihre Linie.
- Die Waffe in der Hand sinkt so weit ab, dass die kleine Karte frei bleibt (`setPanel` in `hands.js`).
- Stufen in `LEVELS` (`scene.js`). „Auto“ beginnt mit Medium, am Handy mit Low. Reicht das Tempo nicht, sinkt erst die Auflösung bis zur normalen Schärfe, dann die Stufe auf Low, dann weiter die Auflösung.

## 3D-Modelle

Wahrzeichen, Pflanzen und die Beute für Heilung und Schild entstehen in Blender: `tools/blender/models.py` baut sie aus weichen, runden Formen und schreibt `js/royale/sculpts.js`. Diese Datei nie von Hand ändern. Neu bauen, im Ordner `boxspiel`:

    blender -b --factory-startup -P tools/blender/models.py

`pen.js` zeichnet sie mit derselben Schattierung und Tuschelinie wie die Figuren und rundet auch die Kanten einfacher Kästen. Waffen am Boden sind die echten Modelle aus `js/brawl/models.js`.

## Handy

- Das Spiel liegt auf dem Handy immer quer, auch im Menü und wenn die Bildschirmdrehung gesperrt ist. Weil eine Webseite den Bildschirm auf dem iPhone nicht drehen darf, läuft das Spiel in einem Rahmen, den `js/brawl/turn.js` dreht. Auf Android stellt das Vollbild den Bildschirm zusätzlich richtig quer. Tablets und Computer haben keinen Rahmen.
- Links oben Karte und Zone, links unten der Stick, unten in der Mitte Leben und die fünf Plätze, rechts die Knöpfe.
- `Open` oder `Take` erscheint neben dem Angriff, sobald etwas in Reichweite ist. Am Schirm wird `Jump` zu `Dive`: halten fällt schneller.
- Die kleine Karte antippen öffnet die ganze Insel. Wer ausgeschieden ist, tippt für den nächsten Kämpfer.
- Abstände zu Kamera und Leisten immer über `--inset-top` und die drei anderen nehmen, nie über `env()`: Im Rahmen meldet der Browser dort nichts.

## Zielen

Anvisieren, Zielhilfe und Spielen ohne Maus gibt es nur in der Arena. Im Battle Royale zielt jeder selbst.

- Schüsse von Menschen beginnen auf der Insel im Auge der Kamera (`origin` in `skills.js`) und fliegen genau in Blickrichtung. So liegen sie auf jede Entfernung unter dem Fadenkreuz. Gemalt wird der Strahl ab dem Lauf bis zum echten Treffpunkt.
- Geschosse starten ebenfalls in Blickrichtung, ohne den Hub aus der Arena. Danach zieht die Schwerkraft.
- Nagelpistole und Tacker streuen weiter, die Mitte der Streuung ist das Fadenkreuz.

## Netz

- `forPlayer` packt den Stand für jeden Spieler, `unpack` stellt ihn im Browser wieder her. Übliche Werte reisen nicht mit. Taschen und Abklingzeiten anderer Spieler auch nicht.
- Ausführlich kommen die nächsten 12 Kämpfer bis 75 m. Alle anderen sind kurze Einträge mit Lage, Tempo, Haltung, Waffe und Leben in Vierteln.
- Beim Fallen und im Sturzflug zählt der Boden von der Höhe des letzten Schritts aus. Sonst fällt man in einem Schritt durch ein schräges Dach und steckt darunter fest.
- Eine Nachricht bleibt unter 14 KB, auch im größten Gedränge. Was der Browser selbst weiß (Nummer, volles Leben, Punkte gleich Kills), reist nicht mit. Abgetrennte Glieder für Spare Parts kommen zuletzt und nur, solange Platz ist.
- Ab 50 m zeichnet `js/brawl/distant.js` eine einfache Figur. Klein gezeichnet ist sie besser zu erkennen, weil die Konturen der ausführlichen dort zu einem schwarzen Fleck zusammenlaufen.
- Schüsse und Treffer gehen an alle im Umkreis von 170 m, an Schütze und Ziel auf jede Entfernung und an alle, an denen ein Strahl nah vorbeifliegt.
- Faire Treffer: Der Server merkt sich 250 ms lang alle Positionen und prüft Strahlen gegen das Bild, das der Schütze gesehen hat, auch für dessen eigene Stelle. Die Verzögerung ist die Laufzeit eigener Pings plus das Alter der letzten Eingabe. Zeitangaben vom Client zählen nicht.
- Tote sind nie zu treffen, und zurückgespult wird nie über einen Tod, ein neues Leben oder einen Teleport hinweg. Wer jetzt oder im Bild des Schützen in der Rolle unverwundbar ist, bleibt heil. Wände gelten vom Schützen bis zur zurückgespulten Stelle, deshalb kann ein Treffer bis zu 250 ms nach dem Sprung in Deckung ankommen.

## Offen für später

- Vercel trennt Verbindungen nach 5 Minuten; das Spiel verbindet sich neu und macht weiter. In einer 10-Minuten-Runde gibt es dadurch einmal einen kurzen Ruckler.

## Tagesaufgaben

- Jeden Tag drei Aufgaben, für alle dieselben: eine zählt überall, eine nur in der Arena, eine nur im Battle Royale (`js/brawl/quests.js`).
- Gezählt wird im Browser mit den Ereignissen der Runde, online genauso wie gegen Bots. Mit Konto zählt online der Server selbst, Bot-Kämpfe meldet der Browser. Ohne Konto wird sofort bezahlt, mit Konto am Ende der Runde. Training zählt nicht.
- Die Auswahl folgt aus dem Datum. Um Mitternacht (Ortszeit) kommen neue, eine laufende Runde wird aber mit den alten zu Ende gezählt.

## Konten und Spielstand

- `server/accounts.js` verbindet Anmeldung (`auth.js`, Better Auth), Spielstand (`progress.js`) und Spielserver (`brawl.js`). Die Regeln für Automaten, Lohn und Aufgaben sind dieselben Dateien wie im Browser.
- Guthaben ändert nur `book`, immer zusammen mit einer Zeile im `ledger`. Der eindeutige Schlüssel aus Spieler, Währung, Grund und Beleg verhindert doppelte Buchungen, `check (coins >= 0)` ein negatives Guthaben. Jede Anfrage sperrt zuerst die Zeile des Spielers.
- Der Spielstand hängt an `player`, nicht direkt am Nutzer. Beim ersten Anmelden wechselt nur `user_id`. Zwei Stände werden nie zusammengelegt, sonst ließen sich mit vielen Gästen Münzen sammeln.
- `settled` merkt sich abgerechnete Kämpfe. Online ist der Beleg die zufällige Kennung des Kampfs, bei Bots eine vom Browser. Gezählt werden nur Ereignisse, während der Spieler wirklich verbunden ist.
- Im Browser kennt `account.js` drei Zustände: `local` (Server ohne Datenbank), `server` und `down`. In `down` wird nichts gutgeschrieben, auch nicht zum Schein.
- Geht der Spielserver mitten im Kampf verloren, ist dieser Kampf nicht abgerechnet.

## Trophäen, Geschenke und Shop

- Alle Werte stehen in `js/brawl/economy.js`, das Browser und Server laden. Mit Konto entscheidet nur der Server (`progress.js`), der Browser schickt höchstens die Nummer einer Stufe oder eines Angebots.
- Ohne Konto rechnet `pocket.js` im Browser und speichert alles unter `box-arena-wallet`. Was aus einer Belohnung wird und welche Angebote es gibt, steht für beide in `market.js`, die Trophäen eines Kampfs in `trophiesFor` (`economy.js`). Edelsteine für Geld gibt es dort nicht.
- Kommt später eine Datenbank dazu, ziehen Waffen, Perks, Figuren, Skins und höchstens 2.000 Münzen einmal um. Trophäen, Edelsteine und die vier Waffen der Straße nicht, denn der Server kann sie nicht prüfen.
- Trophäen gibt es nur in offenen Räumen (`room.open`). Der Platz zählt am Ende der Runde. Wer geht, ist Letzter. Wer nur die Verbindung verliert und nicht zurückkommt, behält den Platz, den er wirklich hatte.
- Tageswechsel ist Mitternacht in Zürich, auch an den Tagen der Zeitumstellung.
- Angebote entstehen aus dem Datum und sind für alle gleich. Was jemand schon besitzt, wird durch das nächste aus derselben Reihe ersetzt. Der Preis steht nie in der Anfrage.
- Skins malt `coats.js` im Shader über das fertige Modell, die Form bleibt gleich. Mit Konten prüft der Server beim Beitreten, ob der Skin dem Spieler gehört, ohne Konten nur, ob es ihn gibt.
- Käufe: `payments.js` rechnet nach jeder Nachricht aus, wie viele Edelsteine ein Kauf gerade wert ist, und bucht nur den Unterschied. Deshalb sind doppelte und vertauschte Nachrichten egal. Sind Edelsteine aus einer Rückzahlung schon ausgegeben, sperrt `pay_block` weitere Käufe, das Guthaben wird nie negativ.
