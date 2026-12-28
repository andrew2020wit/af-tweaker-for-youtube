# AF Tweaker for YouTube™

[English](README.md) | [Українська](README.uk.md) | [Русский](README.ru.md) | **Deutsch** | [Español](README.es.md) | [Français](README.fr.md) | [Italiano](README.it.md)

Früher „Save YouTube Transcript as a formated text file“.

https://youtu.be/3clVUVhE4jA

Dies ist eine YouTube-Erweiterung, die ursprünglich für den Export von Untertiteln in eine Textdatei entwickelt wurde,
deren Funktionsumfang sich mit der Zeit aber etwas verändert hat.
Heute ist sie eine Erweiterung mit mehreren Funktionen, die ich gelegentlich nutze.

## Chrome-Erweiterung

[chromewebstore](https://chromewebstore.google.com/detail/save-youtube-transcript-a/cmahblfkoacaigpfdefeoapecbccogoo)

## Firefox-Erweiterung

[addons.mozilla.org](https://addons.mozilla.org/firefox/addon/youtube-transcript-to-text/)

## Funktionen

- Schaltfläche zum Laden des Transkripts (das Transkript muss geladen sein, bevor man damit arbeiten kann)
- Transkript in einem neuen Tab öffnen, um es bequemer zu lesen
- Transkript als formatierte Textdatei speichern (md-Datei, die sich mit jedem Texteditor oder mit Visual Studio Code öffnen lässt)
- Schaltfläche für die doppelte YouTube-Geschwindigkeit
- Schaltfläche zum Kopieren des bereinigten Links in die Zwischenablage (nur die Video-ID bleibt erhalten: Zeit, Playlist und alle anderen Parameter werden entfernt)

Ist die Erweiterung aktiviert, setzt sie die Geschwindigkeit des Videoplayers zurück, sodass sich die Geschwindigkeit nur mit dieser Erweiterung einstellen lässt.
Livestreams sind die Ausnahme: Dort funktioniert weiterhin die Geschwindigkeitssteuerung von YouTube.

Die Erweiterung merkt sich die Geschwindigkeit und stellt sie beim Neuladen der Seite wieder her (für bis zu 300 Kanäle).

Bei Shorts funktioniert sie anders:

- Schaltfläche für den Vollbildmodus (lässt sich in den Einstellungen ausschalten)
- Schaltfläche für die doppelte Geschwindigkeit des aktuellen Videos; das nächste Video startet mit normaler Geschwindigkeit
- Wiedergabe und Pause mit der Leertaste
- Ausblenden der YouTube-Schaltflächen „Save“, „Share“ und „Remix“ (jede hat ein eigenes Kontrollkästchen in den Einstellungen)

Auf der Startseite scrollt die Leertaste um ganze Videoreihen: Die oberste Reihe ist vollständig sichtbar, direkt unter der Kopfzeile von YouTube.
Die nächste Seite beginnt mit der untersten Reihe, die nicht vollständig angezeigt wurde (ab welchem Prozentsatz eine Reihe als vollständig angezeigt gilt, wird in den Einstellungen festgelegt, standardmäßig 97 %).

## Einschränkungen

- Die gespeicherte Geschwindigkeit gilt nur für den Hauptplayer: nicht für Bild-im-Bild, Shorts oder die Vorschau beim Darüberfahren mit der Maus.
- Die Erweiterung funktioniert nur auf www.youtube.com, nicht bei YouTube Music, in YouTube Studio oder auf der mobilen Website (m.youtube.com).

## Screenshots

![1.png](screens/1/1.jpg)

![2.png](screens/1/2.png)

![3.png](screens/1/3.png)

## Entwicklung

Die Erweiterung selbst hat keine Abhängigkeiten. Für die automatisierten Tests (Vitest + jsdom) wird Node.js benötigt:

```bash
npm install
npm test
```

## Lizenz: MIT

YouTube ist eine Marke von Google LLC. Diese Erweiterung steht in keiner Verbindung zu Google und wird nicht von Google unterstützt.
