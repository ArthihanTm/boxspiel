# Boxing-Multiplayer: Ideensammlung

Stand: 16.12.2026. Fest stehen der Multiplayer und die Punkte unter „Entschieden“. Alles Weitere sind Vorschläge.

**Grundidee:** Zwei Spieler boxen live gegeneinander. Wer Timing, Abstand und Ausdauer besser im Griff hat, gewinnt.

## Entschieden

- **Sicht:** Ego-Sicht, echtes 3D
- **Technik:** Three.js im Browser
- **Grafik:** Cartoon-Stil nach dem Vorbild von [Bad Batch](https://bad-batch-seven.vercel.app)
  - flache Farben mit 2 bis 3 harten Schattenstufen
  - gleichmäßig dicke, dunkelblaue Konturen (`#1b1f3b`)
  - Lila als Raumfarbe, dazu Koralle `#ff7a59`, Gelb `#ffd45e`, Türkis `#35d0c8`, Creme `#fff6e3`
  - runde, einfache Formen; Anzeigen als Creme-Karten mit Schrift Fredoka
  - Stilprobe: `boxen-cartoon-stil.html`

## Stand der Umsetzung

Spielbar im Ordner `boxspiel`: Kampf gegen den Computer in drei Stufen, mit allen vier Schlägen, Blocken, Ausweichen, Kontern, Ausdauer, Niederschlag, Runden, K. o. und Punktewertung.

Es fehlen noch: Multiplayer, Tutorial und Training am Boxsack.

## Kernfunktionen (erste Version)

### Kampf
- **Schläge:** Jab, Cross, Haken, Uppercut, jeweils zum Kopf oder Körper. Schnelle Schläge sind schwach, starke sind langsam und riskant.
- **Verteidigung:** Blocken, Ausweichen, Schritt zurück. Wer im richtigen Moment ausweicht, kann hart kontern.
- **Ausdauer:** Jeder Schlag kostet Kraft. Wer nur draufhaut, wird langsam und schlägt schwächer.
- **Treffer:** Kopftreffer führen eher zum Niederschlag, Körpertreffer senken die Ausdauer.
- **Niederschlag:** Der Ringrichter zählt bis 10, der Spieler kämpft sich per Minispiel hoch. Das wird mit jedem Mal schwerer.

### Match
- 3 Runden zu je 90 Sekunden mit kurzer Pause
- Sieg durch K. o., technischen K. o. (3 Niederschläge in einer Runde) oder Punkte

### Multiplayer
- **Online 1 gegen 1** mit automatischer Gegnersuche
- **Privater Kampf** gegen Freunde per Einladung oder Code
- **Revanche** direkt nach dem Kampf
- **Verbindungsabbruch:** kurze Zeit zum Wiederverbinden, danach gewinnt der Gegner

### Einstieg
- Kurzes Tutorial und Training am Boxsack oder gegen einen Bot

## Später ausbauen

- **Rangliste:** Ligen und Saisons, Gegner auf ähnlichem Niveau
- **Eigener Boxer:** Aussehen, Handschuhe, Hosen, Einlaufmusik, Jubel
- **Kampfstile:** z. B. Techniker (schnell), Puncher (stark), Konterboxer (gute Abwehr)
- **Turniere:** 8 Spieler im K.-o.-System
- **Zuschauen:** Freunde schauen live zu und feuern an
- **Gyms:** Teams, die gegeneinander antreten
- **Wiederholung:** Zeitlupe des K. o. zum Teilen

## Wichtig fürs Spielgefühl

- **Wucht:** Sound, Kamerawackeln und ein kurzer Stopp bei harten Treffern
- **Schnelle Reaktion:** Verzögerung fällt beim Boxen sofort auf, deshalb früh online testen.
- **Fairness:** Der Server entscheidet über Treffer. Kaufbares ändert nur das Aussehen, nie die Stärke.

## Noch offen

- Nur am PC spielbar oder auch am Handy?
- Nur 1 gegen 1 oder auch Modi mit mehr Spielern?
