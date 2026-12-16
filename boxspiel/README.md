# Ringrandale

3D-Boxspiel in der Ego-Perspektive mit vier tierischen Boxern, Solo-Kampf, Training am Sandsack, geteilter Tastatur und Online-Duellen. Alle Spielgrafiken entstehen im Browser.

## Start

Im Ordner `boxspiel` mit Node.js 22 oder neuer `npm ci` und dann `npm start` ausführen. [Lokales Spiel öffnen](http://127.0.0.1:8770). Für andere Geräte im eigenen Netzwerk kann man in PowerShell mit `$env:HOST="0.0.0.0"` vor dem Start die Netzwerkschnittstellen freigeben und dann die angezeigte WLAN-Adresse verwenden.

Für Solo, Training und den geteilten Bildschirm genügt auch `python -m http.server 8770 --bind 127.0.0.1`. Für Online-Duelle wird der WebSocket-Endpunkt unter `/api/ring` benötigt.

## Spielen

- Unter **Steuerung** stehen Tasten und Regeln. Maus oder J/K für Jab und Cross, Q/E für Haken und Uppercut, A/S/D für Ausweichen, Leertaste für Blocken und Aufstehen. F zielt auf den Körper. R aktiviert die volle Randale-Leiste. G provoziert.
- Im Chaosmodus greifen kurze Ereignisse in den Kampf ein. Abgetrennte Teile wachsen nach und bleiben als Requisiten bis zur Revanche liegen. Die Blutanzeige lässt sich separat ausschalten.
- Jeder beginnt mit Boxhandschuhen. Ungeblockte Treffer bringen zwei Münzen, am Sandsack eine. Ein Gegentreffer kostet höchstens eine noch ungesicherte Münze. Beim Verlassen über das Spielmenü oder bei Kampfende wird der Rest lokal gutgeschrieben. Am selben PC teilen beide den Vorrat. Gekaufte Gegenstände verleihen keinen dauerhaften Stärkevorteil.
- **Mehrspieler** bietet einen privaten Raum mit Code und Link, automatische Suche mit gleichen Spielregeln und zwei Perspektiven an einer Tastatur. Nach Verbindungsabbruch wartet der Server 15 Sekunden.

## Betrieb und Tests

- `npm test` prüft Regeln, Sammlung und Server. `npm run test:browser` prüft mit Chromium die Oberfläche und zwei getrennte Online-Spieler. Bei Bedarf den Pfad zur Chrome-Datei über `CHROME_PATH` setzen.
- `npm run build` erstellt die statischen Dateien in `dist`. Vercel verwendet diesen Ordner und `api/ring.js`. Als Projektstamm den inneren Ordner `boxspiel` auswählen.
- `server/lobby.js` wertet Eingaben mit 60 Simulationsschritten pro Sekunde aus. Räume werden im Arbeitsspeicher gehalten und gehen bei einem Prozesswechsel verloren. Für mehrere Serverinstanzen ist ein gemeinsamer Zustandsdienst nötig.
- `node tools/balance.js` und `node tools/strategies.js` simulieren klassische Kämpfe. `npm run vendor` kopiert Three.js und die Schriften samt Lizenzen aus den installierten Paketen.
