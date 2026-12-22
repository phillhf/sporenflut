# Sporenflut

Strategiespiel in Echtzeit für Android: Pilzkolonien erobern den Wald über ein Netz aus Myzelfäden.
Ohne Werbung, ohne Internet, ohne Berechtigungen.

## Installation
APK aus dem neuesten [Release](../../releases) auf dem Handy öffnen und die Installation aus dieser Quelle erlauben. Ab Android 8.

## Spielweise
- Von einer eigenen (goldenen) Kolonie zu einer anderen wischen: Sporen greifen an oder verstärken.
- Über mehrere eigene Kolonien wischen: Sie schicken gemeinsam.
- Sporen laufen nur über Myzelfäden. Gegnerische Sporen auf demselben Faden heben sich auf.
- Brutpilze wachsen schneller, Wehrpilze im Steinring halten mehr aus.
- Ab Level 11 gibt es Einbahnfäden, ab 21 Schleuderpilze, ab 31 Regen, danach gemischt.
- Jedes zehnte Level hat einen Riesenpilz und bringt dreimal so viel Tau.
- Gegner spielen verschieden: Einer greift ständig an, einer verschanzt sich, einer sammelt und schlägt dann zu.
- Siege bringen Tau für den Ausbau von Startsporen, Wachstum und Abwehr.

## Aufbau
- `app/src/main/assets/engine.js` – Regeln, Levelerzeugung, Gegner
- `app/src/main/assets/game.js`, `index.html` – Anzeige, Steuerung, Menüs
- `app/src/main/java/…/MainActivity.java` – Android-Hülle

## Testen
    node --test tests/regeln.test.js
    node tests/balance.js      (Schwierigkeit)
    node tests/ablauf.js       (Oberfläche in unsichtbarem Edge/Chrome)

## Bauen
    pwsh werkzeuge/bauen.ps1      (Tests, APK und AAB nach ausgabe/)

Ohne Signierschlüssel: `gradlew.bat assembleRelease`. Store-Unterlagen: [store/PLAY-STORE.md](store/PLAY-STORE.md)
