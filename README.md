# AF Tweaker for YouTube™

**English** | [Українська](README.uk.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Español](README.es.md) | [Français](README.fr.md) | [Italiano](README.it.md)

Formerly "Save YouTube Transcript as a formated text file".

https://youtu.be/3clVUVhE4jA

This is a YouTube extension that was originally created for exporting subtitles to a text file,
but over time its functionality has changed somewhat.
Now it's an extension with several features that I sometimes use.

## Chrome extension

[chromewebstore](https://chromewebstore.google.com/detail/save-youtube-transcript-a/cmahblfkoacaigpfdefeoapecbccogoo)

## Firefox extension

[addons.mozilla.org](https://addons.mozilla.org/firefox/addon/youtube-transcript-to-text/)

## Functionality

- Add the load transcription button (you have to load transcript before work with it)
- Open the transcript into a new tab to read it more conveniently
- Save the transcript as a formatted text file (md file, you can use any text editor, or Visual Studio Code)
- Add a button to double YouTube speed
- Add a button to copy the cleared url to clipboard (only the video id is kept: the time, playlist and all other parameters are removed)

If you turn it on, it will reset the speed for the video player, so you can set speed only with this extension.
Live streams are the exception: there YouTube's own speed control keeps working.

It remembers the speed and restores it when you reload the page (up to 300 channels).

On Shorts it works differently:

- Add a fullscreen button (it can be turned off in the settings)
- Add a button to double the speed of the current video; the next video starts at the normal speed
- Play and pause with Space
- Hide YouTube's "Save", "Share" and "Remix" buttons (each has its own checkbox in the settings)

On the home page, Space scrolls by whole rows of videos: the top row is fully visible, right under the YouTube header.
The next page starts with the bottom row that was not fully shown (from what percent a row counts as fully shown is set in the settings, 97% by default).

## Limitations

- Only the main player is affected by the remembered speed: not picture-in-picture, Shorts or the previews on hover.
- The extension works only on www.youtube.com, not on YouTube Music, YouTube Studio or the mobile site (m.youtube.com).

## Screenshots

![1.png](screens/1/1.jpg)

![2.png](screens/1/2.png)

![3.png](screens/1/3.png)

## Development

The extension itself has no dependencies. Automated tests (Vitest + jsdom) need Node.js:

```bash
npm install
npm test
```

## Licence: MIT

YouTube is a trademark of Google LLC. This extension is not affiliated with or endorsed by Google.
