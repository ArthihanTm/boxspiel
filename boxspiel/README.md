# Boxspiel

Boxen aus der Ego-Sicht im Browser, zurzeit gegen einen Computergegner.

## Starten

In diesem Ordner `python -m http.server 8770` ausführen und http://localhost:8770 öffnen. Three.js und die Schrift werden aus dem Internet geladen.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/game.js` | Kampfregeln, ohne Grafik und Tastatur; auch auf einem Server nutzbar |
| `js/bot.js` | Computergegner und Schwierigkeitsgrade |
| `js/scene.js` | 3D-Modelle: Halle, Ring, Publikum, Boxer |
| `js/view.js` | Bewegung, Kamera, Effekte |
| `js/main.js` | Steuerung, Ablauf, Anzeigen |
| `js/sound.js` | Geräusche |

Schlagwerte stehen oben in `js/game.js` (`PUNCHES`), die Stärke der Gegner in `js/bot.js` (`LEVELS`).

## Prüfen

- `node --test` prüft die Regeln.
- `node tools/balance.js` simuliert Kämpfe Bot gegen Bot.
- `node tools/strategies.js` zeigt, wie gut einfache Spielweisen gegen den Bot abschneiden.
