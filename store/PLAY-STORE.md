# Island Generals im Play Store veröffentlichen

Alles, was die App liefern muss, liegt in diesem Ordner. Die Schritte in der Play Console kann nur der Kontoinhaber machen.

Bei einem privaten Entwicklerkonto, das nach November 2023 angelegt wurde, verlangt Google vor der Veröffentlichung einen
**geschlossenen Test mit mindestens 12 Testern über 14 Tage am Stück**.

## 1. App anlegen
| Feld | Eintrag |
|---|---|
| App-Name | `Island Generals: Red vs Blue` (höchstens 30 Zeichen) |
| Standardsprache | Deutsch (de-DE) |
| App oder Spiel | Spiel |
| Preis | Kostenlos (lässt sich später nicht auf kostenpflichtig ändern) |

Paket-ID: `io.github.phillhf.sporenflut`. Sie lässt sich nach dem ersten Hochladen nie mehr ändern.

## 2. App-Signatur
**Play App Signing** annehmen. Zwei Möglichkeiten:
- **Google erzeugt den Schlüssel** (einfach): Die Store-Fassung lässt sich dann nicht über die APK von GitHub installieren.
  Wer wechselt, installiert neu und verliert den Spielstand.
- **Eigenen Schlüssel hochladen** (Ordner `sporenflut-keys`): Beide Fassungen passen auf Geräten ab Android 9 zusammen.
  Die Console führt durch den verschlüsselten Export. Diese Wahl geht nur ganz am Anfang.

SHA-256 des Schlüssels: `AA:5F:D9:A4:1F:12:1D:0F:62:5B:BA:FB:B2:94:9C:D7:FC:AC:16:96:8A:CC:17:C6:1D:69:A4:6A:2B:B3:6E:27`

## 3. App-Inhalte
| Frage | Antwort |
|---|---|
| Datenschutzerklärung | `https://github.com/phillhf/sporenflut/blob/main/docs/DATENSCHUTZ.md` |
| App-Zugriff | Alles ohne Anmeldung nutzbar |
| Werbung | Nein |
| Datensicherheit | Seit 0.4.0 (Mehrspieler): Daten erhoben: Ja, Typen „Name“ (Spielername) und „Andere Aktionen“ (Spielzüge); beide nicht geteilt, nur sitzungsspezifisch verarbeitet, freiwillig, Zweck „Funktionen der App“. Übertragung nicht verschlüsselt. Kein Konto. Löschen auf Anfrage: Nein, aber automatische Löschung innerhalb von 90 Tagen. Im Store steht damit weiter „Keine Datenerfassung angegeben“ |
| Zielgruppe | 13 Jahre und älter (jüngere Gruppen lösen Googles strengere Familienregeln aus) |
| Einstufung (IARC) | Kategorie Spiel; Gewalt: Ja, gegen Menschen (Soldaten) und gegen nicht-menschliche Figuren (Dinos, Roboter, Panzer), jeweils fantastisch, kindgerecht, unrealistisch, häufig aus Entfernung, kein Blut, kein realistisches Kriegsszenario; ergibt USK 6 (zuletzt ausgefüllt am 23.12.2026 für 0.4.0); Sexualität, Sprache, Drogen, Glücksspiel, Käufe, Austausch zwischen Nutzern, Standort: jeweils Nein |
| Nachrichten, Gesundheit, Finanzen, Behörde | Nein |

„Austausch zwischen Nutzern“ bleibt trotz Mehrspieler bei Nein: Googles Hilfe nimmt einen Mehrspielermodus ohne Chat und ohne geteilte Inhalte ausdrücklich aus. Kommt je ein Chat dazu, muss hier Ja stehen.

Der Hinweis zum Datenschutz muss auch in der App stehen: seit 0.2.1 im Startmenü unter „Datenschutz“.
Der IARC-Fragebogen setzt die Zustimmung zu den IARC-Nutzungsbedingungen voraus. Beim Store-Eintrag fragt Google, ob Grafiken mit KI erstellt wurden.

Zur Frage nach Gewalt: Google zählt auch geringe Kampfhandlungen mit, deshalb „Ja“.

## 4. Store-Eintrag
| Feld | Datei |
|---|---|
| Name, Kurz- und Langbeschreibung | `texte/title.txt`, `short_description.txt`, `full_description.txt` |
| App-Symbol | `icon-512.png` |
| Vorstellungsgrafik | `feature-1024x500.png` |
| Smartphone-Screenshots | `telefon/` (1080 × 1920, Google verlangt 9:16) |
| Neuigkeiten | `whatsnew/whatsnew-de-DE` |

Kategorie: **Strategie**. Die Kontakt-E-Mail ist Pflicht und öffentlich sichtbar, am besten eine eigene Adresse nur dafür.

## 5. Hochladen
1. `pwsh werkzeuge/bauen.ps1` ausführen.
2. Interner Test → Release erstellen → `ausgabe/Island-Generals-<Version>-NUR-PLAY-STORE.aab` hochladen und selbst ausprobieren.
3. Geschlossener Test, danach Zugang zur Produktion beantragen.

**Länder:** zum Start **nur Deutschland**. Das wird je Track eingestellt, unter „Länder/Regionen“ beim geschlossenen Test
und bei der Produktion. Weitere Länder lassen sich später jederzeit ergänzen.

Für jede neue Version `versionCode` und `versionName` in `app/build.gradle.kts` erhöhen.
