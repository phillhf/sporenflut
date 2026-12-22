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
    gradlew.bat assembleRelease
