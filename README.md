# Spielzeugkrieg (Arbeitstitel)

Strategiespiel in Echtzeit für Android: Rot gegen Blau auf einer Spielzeuginsel. Nachfolger von Sporenflut, derzeit als Testversion.
Ohne Werbung, ohne Internet, ohne Berechtigungen.

## Installation
APK aus dem neuesten [Release](../../releases) auf dem Handy öffnen und die Installation aus dieser Quelle erlauben. Ab Android 8.

## Spielweise
- Feldzug: Auf der Weltkarte ein Nachbarfeld angreifen. Bei Sieg bekommt es die eigene Farbe, bei Niederlage die des Gegners. Zuletzt fällt die Hauptstadt.
- Endlos: Insel für Insel wird es etwas schwerer.
- Werkstatt: Orden aus jeder Schlacht verbessern Startarmee, Ausbildung, Verteidigung, Marschtempo, Fallschirmjäger, Bomben und Funkgerät.
- Neue Gebäude und Fähigkeiten kommen nach und nach dazu. Nach Niederlagen lässt der Gegner nach.
- Vom eigenen Gebiet in ein Nachbargebiet wischen: Truppen greifen an oder verstärken.
- Über mehrere eigene Gebäude wischen: Sie schicken gemeinsam.
- Gebäude: Stadt, Kaserne (mehr Nachschub), Burg (hält viel aus), Reiterhof (schnelle Reiter), Panzerwerk (langsame, starke Panzer).
- Wilde Gebiete: Aufzieh-Dinos plündern Nachbarn. Wer sie besiegt, bekommt Truppen und Befehlspunkte.
- Eingreifen: Bomben auf fremde, Fallschirmjäger in eigene Gebiete. Wer zurückliegt, bekommt Befehlspunkte schneller.

## Aufbau
- `app/src/main/assets/engine.js` – Regeln, Levelerzeugung, Gegner
- `app/src/main/assets/bilder.js` – gezeichnete Figuren und Gebäude
- `app/src/main/assets/welt.js` – Weltkarte des Feldzugs
- `app/src/main/assets/game.js`, `index.html` – Anzeige, Steuerung, Menüs
- `app/src/main/java/…/MainActivity.java` – Android-Hülle

## Testen
    node --test tests/regeln.test.js
    node tests/balance.js      (Schwierigkeit)
    node tests/ablauf.js       (Oberfläche in unsichtbarem Edge/Chrome)

## Bauen
    pwsh werkzeuge/bauen.ps1      (Tests, APK und AAB nach ausgabe/)

Ohne Signierschlüssel: `gradlew.bat assembleRelease`. Store-Unterlagen: [store/PLAY-STORE.md](store/PLAY-STORE.md)
