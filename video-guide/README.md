# Video guide

Records the features of the extension on live YouTube and makes a silent captioned video, 1920x1080, in English and Russian.
Needs Node.js, `ffmpeg` and `ffprobe` in `PATH`, and Google Chrome (another path: the `CHROME_PATH` environment variable). No npm packages.

```bash
node video-guide/record.js                 # all scenes, about a minute
node video-guide/record.js shorts home     # only these scenes
node video-guide/build.js                  # all languages
node video-guide/build.js en               # one language
```

The result is in `video-guide/output/` (not in git): `guide.<language>.mp4` and `description.<language>.txt`,
a video description with chapters.

- [record.js](record.js): the scenes. Each one runs in a headless Chrome with a new profile, signed out, so nothing personal gets into the video.
  A scene that fails is repeated with another profile.
- [texts.js](texts.js): the captions. To add a language, add its texts here.
- [build.js](build.js): the zoom, the captions, the title cards and the order of the parts.
- [recorder.js](recorder.js), [browser.js](browser.js): recording, the drawn cursor and the control of Chrome.

The videos shown are by NASA and the Blender Foundation. Recommended videos are blurred.
The main video must have chapters by its author: the extension does not export the chapters that YouTube generates.
