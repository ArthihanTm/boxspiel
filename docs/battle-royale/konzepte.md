# Battle Royale: Drei Konzepte für die neue Insel

Stand: Schritt 1. Es ist noch keine Insel ausgewählt. Karten und Bilder kommen aus groben 3D-Modellen (`boxspiel/tools/konzepte/`). Sie sind nicht spielbar und nicht mit Bots gemessen.

Empfehlung: **Prime Cut**.

## Die alte Insel in Zahlen

24 volle Runden mit 25 Bots, `node tools/royale-map.js 24`.

![Kämpfe (rot) und tote Gegenden (schraffiert) auf der alten Insel](konzepte/alt-kaempfe.jpg)

- 31 % der Kämpfe in Paw City, 40 % außerhalb aller Orte. Mount Boom, Mossy Hollow, Port Plunder und Gore Fair haben jeweils unter 2 %.
- 19 % der Insel sind tot (weniger als 3 Kämpfersekunden und 0,1 Kämpfe je Feld und Runde). Auf 50 % wird fast nie gekämpft.
- Deckung heißt: In höchstens 6 m steht etwas Brusthohes, und zwar in mindestens 3 von 16 Richtungen. 58 % der Fläche haben keine.

## Ziele

| Messwert | Alte Insel | Ziel |
|---|---|---|
| Erste Waffe nach der Landung, 9 von 10 Kämpfern | 9,4 s | höchstens 10 s |
| Erste Waffe nach dem Wiederkommen, 9 von 10 | 26,5 s | höchstens 18 s |
| Erster Kampf, die Hälfte der Kämpfer | 10,5 s | 10 bis 20 s |
| Erster Kampf, 9 von 10 Kämpfern | 70 s | höchstens 45 s |
| Pause zwischen zwei Kämpfen, 9 von 10 | 59 s | höchstens 45 s |
| Längstes Stück ohne Deckung zwischen Nachbarorten | 81 m | höchstens 30 m |
| Anteil der Wege ohne Deckung | 60 % | höchstens 35 % |
| Kämpfe je Ort | 0,2 bis 31 % | 3 bis 18 % |
| Kämpfe unterwegs, außerhalb der Orte | 40 % | höchstens 30 % |
| Tote Gegenden | 19 % | höchstens 5 % |
| Fläche, auf der fast nie gekämpft wird | 50 % | höchstens 25 % |
| Länge einer Runde | 8,2 min | bleibt bei 8 bis 10 min |
| Zeichenaufrufe und Dreiecke je Qualitätsstufe | wird in Schritt 2 gemessen | nicht mehr als alt |

Bots fliegen direkt zu Truhen, Menschen brauchen länger. Die Zeiten taugen nur zum Vergleich alt gegen neu, auf derselben Maschine.

## Prime Cut

Sir Loin war der ungeschlagene Champion im Schwergewicht. Vor 40 Jahren ging er K. o. und fiel ins Meer. Seitdem lebt eine Stadt auf ihm und von ihm. Satt ist sie noch nicht. Die Karte ist seine Schneidetafel: 13 Orte, 12,7 Hektar.

![Karte von Prime Cut](konzepte/prime-karte.jpg)

1. **Chop Town**: Marktstadt am 60 Meter hohen Fleischerhaken. Gekämpft wird auf Dächern, in Gassen und auf drei Höhen.
2. **The Rib Cage**: Gefängnis unter den Rippen. Eine lange Schlucht mit Zellen an den Seiten, von oben einsehbar.
3. **Heartbreak Hotel**: Hotel rund um das Herz, das immer noch schlägt. Kämpfe im Kreis, Adern als Rampen.
4. **Molar Marina**: Hafen im offenen Maul. Zähne sind Deckung, die Zunge ist die Rampe, im Goldzahn liegt Beute.
5. **Snout Spa**: Wellness in den Nasenlöchern. Dampf nimmt die Sicht, Geysire schleudern dich hoch.
6. **Left Hook**: Halbinsel aus einem Boxhandschuh. Boxringe, kurze Wege, bester Ort für Nahkampf.
7. **St. Shank's**: Krankenhaus im Gipsbein. Enge Flure mit Türen an beiden Enden.
8. **The Buckle**: Casino auf der goldenen Gürtelschnalle. Beste Beute, aber rundum offen.
9. **Low Blow**: Budenstadt in den Falten der Boxershorts. Tiefe Stoffgräben, Dächer darüber.
10. **Fat Chance**: Skipiste aus Speck. Weite Sicht, schnelle Abfahrt, wenig Zeit zum Nachdenken.
11. **Rump Station**: Güterbahnhof auf dem Hinterteil. Züge sind Mauern, Lücken sind Schusslinien.
12. **Medium Rare**: Ein Hinterbein liegt auf dem Grill. Unten glüht die Kohle, oben läufst du über den Rost.
13. **Best Before**: Das andere Hinterbein ist abgelaufen. Schimmelwald mit kurzer Sicht und federnden Pilzen.

![Prime Cut im Abendlicht, vom Brustkorb Richtung Chop Town](konzepte/prime-stimmung.jpg)

![The Rib Cage auf Augenhöhe: Zellen und Steaks unter den Rippenbögen](konzepte/prime-augenhoehe.jpg)

**So läuft eine Runde.** Drei Wege führen von vorn nach hinten: über den Rücken (schnell, aber jeder sieht dich), durch die Rippen (eng, viel Deckung) und am Bauch entlang (leise und langsam). Wer in den Beinen landet, hat am Anfang Ruhe, muss aber als Erster los, wenn die Zone kommt.

**Stärken**

- Von oben und auf der Minikarte sofort zu erkennen
- Haken, Hörner, Rippen und Herz ragen weit heraus und zeigen dir, wo du bist
- Jeder Ort hat eine eigene Farbe und eine eigene Art zu kämpfen

**Schwächen**

- Beine sind Sackgassen und brauchen einen zweiten Ausgang
- Viel Rot und Rosa: Kämpfer und Beute müssen sich davon abheben, das prüfe ich als Erstes
- Viele Sonderformen, also am meisten Arbeit. Ohne Blut wird er zum Plüschtier mit Nähten und Watte

## Table for 25

Ein Riese ist vom Essen aufgestanden und nicht zurückgekommen. Sein gedeckter Tisch treibt im Meer. Reserviert ist für 25, satt wird nur einer. 12 Orte, 19,7 Hektar.

![Karte von Table for 25](konzepte/table-karte.jpg)

1. **Soup Harbor**: Suppenteller mit Knödelinseln und Booten. Der Rand schützt, in der Mitte bist du Einlage.
2. **Spaghetti Junction**: Nudelknoten auf vielen Ebenen. Von überall kommt jemand.
3. **Death by Chocolate**: Torte mit drei Stockwerken. Wer oben steht, sieht alles.
4. **Swiss Bank**: Käse voller Löcher. Tunnel, Gucklöcher und ein Tresor.
5. **Lobster Court**: Der Hummer auf dem Teller. Scheren sind Tore, der Panzer ist das Dach.
6. **Side Salad**: Blätterdschungel mit kurzer Sicht und weicher Landung.
7. **Crumb Town**: Dorf aus Brot und Keksen. Klassischer Häuserkampf.
8. **Red Sea**: Ausgelaufener Wein. Offen und flach, nur das Glas gibt Schutz.
9. **Burnout Point**: Kerze als Leuchtturm. Nachts das hellste Ziel der Insel.
10. **Seasoned Veterans**: Salz- und Pfefferstreuer. Zwei Türme, die aufeinander schießen.
11. **Napkin Alps**: Zerknüllte Serviette als Gebirge. Grate, Täler, Hinterhalte.
12. **Cutlery Crossing**: Messer und Gabel als Brücken. Schmal und von überall zu sehen.

![Table for 25 bei Tag, vorn der Suppenteller mit Knödelinseln](konzepte/table-stimmung.jpg)

![Kämpfer zwischen Krümeln vor der Schokotorte](konzepte/table-augenhoehe.jpg)

**So läuft eine Runde.** Flacher Tisch, steile Gerichte. Du springst von Teller zu Teller, und jeder Teller ist eine eigene kleine Arena. Dazwischen gibt es nur Krümel.

**Stärken**

- Die Orte sind von Weitem am leichtesten zu unterscheiden
- Einfache runde Formen: leicht zu bauen, gut fürs Handy
- Den Witz versteht man sofort

**Schwächen**

- Zwischen den Tellern ist es flach und offen, also genau das Problem der alten Insel
- Wenig Boxen und wenig Fleischerei, passt am schwächsten zum neuen Look
- Häuser wirken auf einem Tisch fremd

## Title Shot

Ein Berg, der sich zum größten Kampf der Welt hochwindet. Unten kommst du als Niemand an, oben hängt der Gürtel. 10 Orte auf drei Terrassen, 17,5 Hektar, 60 Meter hoch.

![Karte von Title Shot](konzepte/title-karte.jpg)

1. **Main Event**: Der Titelring auf dem Gipfel. Vier Pfosten, Scheinwerfer, kein Versteck.
2. **Weigh-In**: Hafen mit Riesenwaage. Lagerhallen und weite Tore, hier beginnt der Aufstieg.
3. **Press Row**: Druckerei für Kampfplakate. Rollende Walzen, Papierbahnen als Rampen.
4. **Last Round**: Kneipenviertel. Enge Hinterzimmer und ein Bierkrug als Ausguck.
5. **The Ropes**: Wald aus Ringpfosten und Seilen. Federn, springen, ausweichen.
6. **Ticket Town**: Kassen, Fanshops und Schwarzhändler. Dichte Straßen, viele Eingänge.
7. **The Corner**: Rotes und blaues Trainingslager. Zwei Festungen, ein Platz dazwischen.
8. **Hype House**: Funkhaus mit vier Etagen und einem Mast, den jeder sieht.
9. **Blood Bank**: Blutbank mit Glastanks und Rohren. Schnelle Kämpfe auf kurze Distanz.
10. **Meat Locker**: Kühlhaus kurz vor dem Gipfel. Eiszapfen sind Deckung.

![Title Shot in der Kampfnacht, oben der Titelring im Scheinwerferlicht](konzepte/title-stimmung.jpg)

![Trainingslager auf der zweiten Terrasse mit Blick zum Titelring](konzepte/title-augenhoehe.jpg)

**So läuft eine Runde.** Jede Runde ist ein Aufstieg. Die Zone zieht nach oben, die Kämpfe werden höher und enger, und das Finale steigt oft im Titelring. Eine Fleischerschiene mit Haken windet sich vom Hafen bis zum Gipfel.

**Stärken**

- Die spannendste Geschichte: unten anfangen, oben gewinnen
- Der Gipfel zeigt dir immer, wo du bist
- Passt gut zum Kampfplakat

**Schwächen**

- Wer zuerst oben ist, hat zu große Vorteile
- Die letzten Kreise ähneln sich in jeder Runde
- Steile Wände verdecken unten die Sicht auf andere Orte, und der weite Blick von oben kostet Leistung

## Offen

- Welche Insel wird gebaut?
- Fahrbare Haken an der Fleischerschiene wären eine neue Bewegung und brauchen ein Ja.
- `DESIGN.md` liegt nur auf dem Branch `claude/determined-tesla-xf5vos`, nicht auf `main`.
