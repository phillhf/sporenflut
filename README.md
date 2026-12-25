# Island Generals: Red vs Blue

Strategiespiel in Echtzeit für Android: Rot gegen Blau auf einer Spielzeuginsel. Bis Version 0.2.1 hieß das Spiel Sporenflut, daher der Name des Repos.
Ohne Werbung, ohne Konto, ohne Server. Allein spielt man ganz ohne Internet. Im Mehrspieler verbinden sich die Handys direkt miteinander.

## Installation
APK aus dem neuesten [Release](../../releases) auf dem Handy öffnen und die Installation aus dieser Quelle erlauben. Ab Android 8.

## Spielweise
- 100 Feldzüge mit je eigener Weltkarte: ein Nachbarfeld angreifen. Bei Sieg bekommt es die eigene Farbe, bei Niederlage die des Gegners. Zuletzt fällt die Hauptstadt, dann öffnet sich der nächste Feldzug.
- Endlos: Insel für Insel etwas schwerer, mit wechselnder Form, Landschaft und Aufgabe.
- Aufgaben: alles erobern, Hauptquartier einnehmen, Hauptquartier halten, Konvoi ans Ziel bringen, Boss besiegen.
- Minen treffen jeden und werden nach einer Weile wieder scharf.
- Werkstatt: Orden aus jeder Schlacht verbessern Startarmee, Ausbildung, Verteidigung, Marschtempo, Fallschirmjäger, Bomben und Funkgerät.
- Neue Gebäude und Fähigkeiten kommen nach und nach dazu. Nach Niederlagen lässt der Gegner nach.
- Vom eigenen Gebiet in ein Nachbargebiet wischen: Truppen greifen an oder verstärken.
- Über mehrere eigene Gebäude wischen: Sie schicken gemeinsam.
- Jeder Wisch bleibt bestehen: Das Gebiet schickt laufend weiter, bis man es einmal antippt oder neu wischt. Bei „Hälfte“ bleibt die andere Hälfte als Wache, bei „Alle“ geht alles.
- Gebäude: Stadt, Kaserne (mehr Nachschub), Burg (hält viel aus), Reiterhof (schnelle Reiter), Panzerwerk (langsame, starke Panzer), Geschützturm (schießt auf Feinde in der Nähe).
- Wilde Gebiete: Aufzieh-Dinos plündern Nachbarn. Wer sie besiegt, bekommt Truppen und Befehlspunkte.
- Ausbauen: Doppelt auf eine eigene Stadt tippen und sie gegen Soldaten zu Kaserne, Burg oder Geschützturm machen. Das Baumenü zeigt, was jedes Gebäude bringt.
- Generäle: sechs Figuren mit eigener Fähigkeit, freigeschaltet durch Bosse und Feldzüge.
- Sterne: bis zu drei je Feld. Eroberte Felder lassen sich ohne Risiko wiederholen.
- Tagesinsel: jeden Tag eine neue Insel mit Sonderregel, ohne Internet.
- Armeen: zwei, drei oder vier auf der Karte, im Menü einstellbar.
- Sammlung: Erfolge und neues Aussehen für die eigene Armee.
- Eingreifen: Bomben auf fremde, Fallschirmjäger in eigene Gebiete. Wer zurückliegt, bekommt Befehlspunkte schneller.

## Mehrspieler
Ab 0.4.0. Über Bluetooth zu zweit auf echten Handys gespielt; WLAN und Runden zu dritt oder zu viert sind bisher nur automatisch getestet:
- 2 bis 4 Handys, jeder gegen jeden, jeder mit eigener Farbe. Einer tippt auf „Spiel eröffnen“, die anderen auf „Beitreten“.
- Bluetooth: Handys nah beieinander. Bis Android 11 müssen sie vorher in den Bluetooth-Einstellungen gekoppelt sein, weil das Spiel den Standort nicht abfragt.
- WLAN: alle im selben Netz oder im Hotspot eines Handys. Ein Internetzugang ist nicht nötig.
- Karten mit 30, 40 oder 50 Gebieten (im Feldzug höchstens 17). Zwei Finger zoomen, neben dem eigenen Land wischen schiebt die Karte.
- Gerecht: Werkstatt zählt nicht, alle sechs Generäle stehen jedem offen, alle starten gleich stark.
- Reißt die Verbindung ab, wartet das Spiel und verbindet sich neu. Der Gastgeber kann auch ohne den Verschwundenen weiterspielen.
- Alle Handys brauchen dieselbe Version.

## Aufbau
- `app/src/main/assets/engine.js` – Regeln, Levelerzeugung, Gegner
- `app/src/main/assets/bilder.js` – gezeichnete Figuren und Gebäude
- `app/src/main/assets/welt.js` – Weltkarte des Feldzugs
- `app/src/main/assets/game.js`, `index.html` – Anzeige, Steuerung, Menüs
- `app/src/main/assets/runde.js`, `mehrspieler.js` – Mehrspieler: Gleichlauf und Raum
- `app/src/main/java/…/MainActivity.java` – Android-Hülle
- `app/src/main/java/…/Funk.java`, `Leitung.java` – Bluetooth und WLAN

## Testen
    node --test tests/regeln.test.js tests/ziele.test.js tests/neues.test.js tests/runde.test.js
    node tests/balance.js      (Schwierigkeit)
    node tests/ablauf.js, ablauf-ziele.js, ablauf-groessen.js, ablauf-neues.js, ablauf-bauen.js, ablauf-mehrspieler.js      (Oberfläche in unsichtbarem Edge/Chrome)

## Bauen
    pwsh werkzeuge/bauen.ps1      (Tests, APK und AAB nach ausgabe/)

Ohne Signierschlüssel: `gradlew.bat assembleRelease`. Store-Unterlagen: [store/PLAY-STORE.md](store/PLAY-STORE.md)
