# Ringrandale

Blutige 3D-Arena für bis zu vier tierische Kämpfer mit absurden Waffen, gegen Bots oder online. Alle Spielgrafiken entstehen im Browser.

## Start

Im Ordner `boxspiel` mit Node.js 22 oder neuer `npm ci` und dann `npm start` ausführen. [Lokales Spiel öffnen](http://127.0.0.1:8770). Für andere Geräte im eigenen Netzwerk kann man in PowerShell mit `$env:HOST="0.0.0.0"` vor dem Start die Netzwerkschnittstellen freigeben und dann die angezeigte WLAN-Adresse verwenden.

Für Kämpfe gegen Bots und das klassische Boxen ohne Online genügt auch `python -m http.server 8770 --bind 127.0.0.1`. Online braucht die WebSocket-Endpunkte `/api/arena` (Arena) und `/api/ring` (Boxen).

## Arena

Gekämpft wird in der Ego-Perspektive. Alle laufen durch ihr Tor ein, lassen sich feiern und kämpfen dann nur mit ihrer Waffe. Wer stirbt, kommt nach kurzer Zeit mit neuem Körper zurück. Abgetrennte Teile wachsen bis dahin nicht nach: ohne Beine wird gekrochen, ohne Arme steckt die Waffe im Maul.

| Taste | Aktion |
| --- | --- |
| WASD, Umschalt, Leertaste | Laufen, Sprinten (nur vorwärts), Springen |
| Q / E | Ausweichrolle links / rechts |
| Maus oder Pfeiltasten | Umsehen und zielen |
| Linksklick oder J | Angreifen |
| C, K oder Rechtsklick | Fähigkeit mit Abklingzeit |
| F, R oder L | Ultimate bei voller Anzeige |
| Tab | Gegner anvisieren |
| G | Provozieren |
| 1 bis 0 | Eigene Waffe für das nächste Leben |
| P oder Esc | Pause |

- Zu Beginn besitzt man Holzaxt, Pistole und Schild. Weitere 17 Waffen gibt es nur am Waffenautomaten im Menü, kaufen kann man sie nicht. Eine Runde kostet 50 Münzen, Doppelte sind möglich.
- Am Ende eines Kampfes gibt es eine Münze pro Kill. Ein Sieg bringt dazu 60, 100 oder 150 gegen leichte, mittlere oder schwere Bots und 150 online, Platz 2 bringt 20 und Platz 3 bringt 10. Der letzte Platz bekommt nur das Kill-Geld. Geld und Sammlung liegen im Browser, getrennt vom Geld des klassischen Boxens. Der Server prüft den Besitz nicht.

| Seltenheit | Chance | Waffen |
| --- | --- | --- |
| Gewöhnlich | 36 % | Holzaxt, Pistole, Schild, Bratpfanne |
| Ungewöhnlich | 32 % | Mango-Machete, Abrisshammer, Fleischerhaken, Nagelknarre |
| Selten | 20 % | Kettensäge, Disco-Axt, Grillmeister, Knochenkanone |
| Episch | 9,5 % | Laserlachs, Pizza-UFO, Bienenstock, Todesgitarre, Zwergenwerfer |
| Legendär | 2,5 % | Quantenente, Blitzgabel, Einhornlanze |

Die Seltenheit richtet sich danach, wie ausgefallen eine Waffe ist, nicht nach ihrer Stärke. Seltenere sind im Schnitt nur wenige Prozent stärker.

- Modi: Jeder gegen jeden, Team-Gemetzel, Gun Game, Blutkrone und Letztes Stück Fleisch. Jeder gegen jeden, Team und Blutkrone gehen wahlweise auf Zeit (wer am Ende vorne liegt) oder aufs Ziel (wer es zuerst erreicht). Gun Game und Letztes Stück Fleisch gehen immer aufs Ziel. Im Gun Game starten alle mit der Holzaxt, jeder Kill bringt die nächstbessere von 20 (oder 10) Waffen, und ein Kill mit der Einhornlanze gewinnt. Kämpfe ohne Uhr enden spätestens nach 20 Minuten.
- **Ohne Maus spielen** (beim Kampfstart und in den Einstellungen) visiert immer den nächsten Gegner an. Tab wechselt, J, K und L sind Angriff, Fähigkeit und Ultimate.
- Ereignisse: Gewittersturm, Eiszeit mit driftender Steuerung, Sägewerk, Meteoritenhagel, Mondgravitation, Blutrausch, Stromausfall und Waffenroulette.
- Online gibt es private Räume mit Code und Link sowie eine schnelle Suche. Bots füllen freie Plätze. Nach Verbindungsabbruch bleibt der Platz 45 Sekunden reserviert.
- In den Einstellungen lassen sich Blut und Organe durch Konfetti ersetzen und das Kamerawackeln ausschalten.

## Klassisches Boxen

Das Boxspiel liegt weiter unter `boxen.html` und ist im Menü verlinkt.

- Unter **Steuerung** stehen Tasten und Regeln. WASD zum Laufen, Q/E zum Ausweichen. Die Kamera bleibt fest auf dem Gegner, die Maus zielt auf Kopf oder Körper. Links- und Rechtsklick (J/K) für Jab und Cross, mit Umschalt (U/I) Haken und Uppercut, Leertaste für Blocken und Aufstehen. F zielt auf den Körper. R aktiviert die volle Randale-Leiste. G provoziert.
- Im Chaosmodus greifen kurze Ereignisse in den Kampf ein. Abgetrennte Teile wachsen nach und bleiben als Requisiten bis zur Revanche liegen. Die Blutanzeige lässt sich separat ausschalten.
- Jeder beginnt mit Boxhandschuhen. Ungeblockte Treffer bringen zwei Münzen, am Sandsack eine. Ein Gegentreffer kostet höchstens eine noch ungesicherte Münze. Beim Verlassen über das Spielmenü oder bei Kampfende wird der Rest lokal gutgeschrieben. Am selben PC teilen beide den Vorrat. Gekaufte Gegenstände verleihen keinen dauerhaften Stärkevorteil.
- **Mehrspieler** bietet einen privaten Raum mit Code und Link, automatische Suche mit gleichen Spielregeln und zwei Perspektiven an einer Tastatur. Nach Verbindungsabbruch wartet der Server 15 Sekunden.

## Betrieb und Tests

- `npm test` prüft Regeln, Sammlung und Server. `npm run test:browser` prüft mit Chromium die Oberfläche und zwei getrennte Online-Spieler, für das Boxen und die Arena. Bei Bedarf den Pfad zur Chrome-Datei über `CHROME_PATH` setzen.
- `npm run build` erstellt die statischen Dateien in `dist`. Vercel verwendet diesen Ordner und `api/ring.js` und `api/arena.js`. Als Projektstamm den inneren Ordner `boxspiel` auswählen.
- `server/lobby.js` (Boxen) und `server/brawl.js` (Arena) werten Eingaben mit 60 Simulationsschritten pro Sekunde aus. Räume werden im Arbeitsspeicher gehalten und gehen bei einem Prozesswechsel verloren. Für mehrere Serverinstanzen ist ein gemeinsamer Zustandsdienst nötig.
- Die Arena liegt in `js/brawl`: `weapons.js` und `events.js` enthalten die Werte, `sim.js` und `skills.js` die Regeln, die Browser und Server teilen. `node tools/arena.js` simuliert Bot-Kämpfe und zeigt die Kills je Waffe, mit `--tune` gleicht es die Schadensfaktoren an.
- `node tools/balance.js` und `node tools/strategies.js` simulieren klassische Kämpfe. `npm run vendor` kopiert Three.js und die Schriften samt Lizenzen aus den installierten Paketen.
