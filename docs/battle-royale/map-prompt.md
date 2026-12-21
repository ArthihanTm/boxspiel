# Auftrag: Map für den Battle-Royale-Modus von Rampaws

Du arbeitest im Repo `boxspiel` (Browser-Spiel „Rampaws“, Three.js 0.158 als ES-Module ohne Bundler, das Spiel liegt im Ordner `boxspiel/`).

## Worum es geht

Rampaws ist ein chaotisches Arena-Prügelspiel mit Tierkämpfern, 40 verrückten Waffen und Zufallsevents wie Gewitter, Meteorschauer, Eiszeit oder Mondschwerkraft. Bisher kämpfen bis zu 4 Spieler in einem runden Stadion.

Jetzt kommt ein **Battle-Royale-Modus** dazu, die Arena bleibt unverändert:

- 25 Spieler pro Runde, online per Schnellsuche, leere Plätze füllen Bots.
- Alle wählen einen Landepunkt und fallen gleichzeitig auf die Map.
- Auf der Map stehen Truhen mit Waffen, Heilung und Schild.
- In den ersten 6 Minuten kommt man nach dem Tod zurück, danach ist jeder Tod endgültig.
- Eine Zone schrumpft, bis ein letzter Kämpfer übrig ist. Eine Runde dauert etwa 10 Minuten.

## Aufgabenteilung

**Deine Aufgabe: die Map.** Wie sie aussieht, welches Thema sie hat und welche Orte es gibt, entscheidest du. Du lieferst die 3D-Map und die Daten, die das Spiel über sie wissen muss.

**Meine Aufgabe (Claude): alles andere.** Regeln des Modus, Online-Server, Schnellsuche, Bots, Truhen-Inhalt, Heilung, Schild, Zone, Respawns, Absprung, Kamera, Anzeige und Münzen. Bis deine Map fertig ist, nutze ich eine schlichte Platzhalter-Map mit derselben Schnittstelle. Danach tauschen wir sie aus.

Damit beides zusammenpasst, halte dich bitte an die Schnittstelle unten. Wenn du etwas daran ändern musst, schreib es deutlich in den Pull Request.

## Was das Spiel über die Map wissen muss

Physik der Kämpfer, damit die Map spielbar ist:

- Einheiten in Metern, `y` nach oben, Boden in der x/z-Ebene, Mitte bei (0, 0).
- Gehen 4,7 m/s, Sprinten 7,8 m/s. Radius 0,42 m, etwa 1,8 m hoch.
- Springen bis etwa 1,3 m. Für Höheres braucht es Rampen.
- Für 25 Spieler in 10 Minuten passt eine Fläche von grob 240 × 240 m.
- Der Grundboden liegt auf `y = 0`, Höhe entsteht durch Kollisionskörper.

## Dateien

Arbeite auf dem Branch `feature/royale-map` ab `main`. Lege nur diese Dateien an und ändere keine anderen. Ich arbeite gleichzeitig an anderen Dateien.

| Datei | Inhalt |
|---|---|
| `boxspiel/js/royale/map-data.js` | Daten und Kollision, **ohne Three.js**, läuft auch auf dem Node-Server |
| `boxspiel/js/royale/map-view.js` | 3D-Aufbau, nur im Browser |
| `boxspiel/royale-map.html` | Testseite, um die Map frei zu überfliegen |
| `boxspiel/test/royale-map.test.js` | Tests für die Daten (`node --test`, wie die anderen Tests) |
| `boxspiel/assets/royale/*` | falls nötig |

### `map-data.js`

```js
export const MAP = {
  id, name,
  size,                                  // Seitenlänge des Quadrats um (0,0)
  bounds: [[x, z], ...],                 // Umriss der begehbaren Fläche (Polygon)
  boxes: [{ x, z, w, d, h, rot, y }],    // Quader: Mitte, Breite, Tiefe, Oberkante h, Unterkante y (Standard 0), Drehung um y
  cylinders: [{ x, z, r, h, y }],
  ramps: [{ x, z, w, d, h, rot }],       // steigt entlang lokal +z von 0 auf h
  pois: [{ id, name, x, z, r, tier }],   // benannte Orte; tier 1 bis 3 = wie gut die Beute dort ist
  chests: [{ x, z, y, tier }],           // Truhenplätze; y = Bodenhöhe dort
  nav: { nodes: [[x, z, y], ...], links: [[a, b], ...] },  // begehbares Wegenetz für Bots
  finals: [[x, z], ...],                 // mögliche Mittelpunkte für den letzten Zonenkreis (Radius 12 m)
};

export function groundAt(x, z, y)         // Bodenhöhe unter einem Punkt auf Höhe y (0, Oberkante oder Rampe)
export function pushOut(x, z, y, radius)  // schiebt einen Kämpfer aus Körpern und zurück in bounds → { x, z }
export function blocked(x, y, z)          // true, wenn der Punkt in einem Körper oder außerhalb liegt (Schüsse)
export function inside(x, z)              // true, wenn (x,z) in bounds liegt
```

Oberkanten sind betretbar wie heute in der Arena (`js/brawl/sim.js`: `BLOCKS`, `groundAt`, `collide`). Die Funktionen laufen auf dem Server 60-mal pro Sekunde für 25 Kämpfer und müssen deshalb schnell sein.

Was sichtbar im Weg steht, sollte auch ein Kollisionskörper sein, sonst laufen Spieler durch Wände oder stoßen gegen Unsichtbares.

### `map-view.js`

```js
export function buildMap({ quality = 'high' } = {}) {  // 'high' | 'low'
  return {
    group,                  // THREE.Group, Ursprung = (0,0,0) der Daten
    update(dt, time) {},    // Animationen
    chestModel(tier) {},    // neues Object3D für eine geschlossene Truhe
    minimap(w, h) {},       // Canvas mit der Map von oben (Karte und Absprung)
    dispose() {},
  };
}
```

Three.js und die Helfer bekommst du wie `js/brawl/world.js` aus `js/art.js`. Himmel und Szenenlicht setzt das Spiel. Die Map muss mit 25 Kämpfern flüssig laufen, `low` ist für schwächere Geräte.

## Abgabe

- Die Tests prüfen, dass Truhen, Orte, Wegpunkte und Zonenziele frei und in `bounds` liegen, das Wegenetz zusammenhängt und `groundAt`/`pushOut` schnell genug sind.
- `npm test` im Ordner `boxspiel/` bleibt grün.
- Committe auf `feature/royale-map` und öffne einen Pull Request gegen `main`. **Nicht mergen.**
- Schreib in den Pull Request kurz, was die Map ist, welche Orte es gibt und einen Screenshot von oben.
