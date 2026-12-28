# Specification: AF Tweaker for YouTube

This document describes what the extension does and how it behaves, as implemented in version 9.2.2.
The source of truth is [main.js](af-tweaker-for-youtube-extension/main.js) (regular videos), [shorts.js](af-tweaker-for-youtube-extension/shorts.js) (Shorts) and [home.js](af-tweaker-for-youtube-extension/home.js) (the home page); update this file when behavior changes.

## 1. Purpose

The extension adds a row of buttons to the YouTube watch page to:

- open the video transcript (optionally switching the side panel to the chapters list);
- export the loaded transcript, merged with chapters, as a Markdown file or as a readable page in a new tab;
- copy a cleaned-up link to the current video;
- force a playback speed (1x, 1.5x, 2x) that is remembered per channel.

On Shorts it has a separate set of features (10): a fullscreen button, a double speed button, play/pause with Space, and hiding some of YouTube's buttons.

On the home page, Space scrolls the videos by whole rows (11).

Where the features work:

| Feature                                              | Regular videos (`/watch`, `/live/<id>`, `/clip/<id>`) | Shorts (`/shorts/<id>`) | Home page (`/`) |
|------------------------------------------------------|---------------------------------------------------------|-------------------------|-----------------|
| Button row, transcript, export, copy URL (3–7)       | yes                                                     | no                      | no              |
| Playback speed remembered per channel (8)            | yes                                                     | no                      | no              |
| Transcript font size (9)                             | yes                                                     | no                      | no              |
| Fullscreen and double speed buttons (10.1–10.3)      | no                                                      | yes                     | no              |
| Play/pause with Space (10.4)                         | no (YouTube has its own)                                | yes                     | no              |
| Hiding "Save", "Share" and "Remix" (10.5)            | no                                                      | yes                     | no              |
| Space scrolls by whole rows of videos (11)           | no                                                      | no                      | yes             |

## 2. Platform and packaging

- Browser extension, Manifest V3, published for Chrome (Chrome Web Store) and Firefox (addons.mozilla.org, gecko id `youtube-transcript-to-text@andrew2020wit`).
  The gecko id keeps the name the extension had up to 8.3.0: with another id, Firefox would treat it as a different add-on and stop updating installed copies.
- Permissions: `clipboardWrite`, `storage`.
- Three content scripts, `main.js` for regular videos, `shorts.js` for Shorts and `home.js` for the home page, injected at `document_end` into every page matching `*://www.youtube.com/*`.
  Other YouTube sites (YouTube Music, YouTube Studio, the mobile site `m.youtube.com`) have no watch page the extension works with, so it does not run there.
- For Firefox, `data_collection_permissions` declares that the extension collects no data (`required: ["none"]`).
- An options page, `options.html` / `options.js`.
- No background script, no network requests of its own: everything is read from and done through the YouTube page DOM.

## 3. Button row

### 3.1 Placement

- Every 1 second the content script checks whether the button row (`#af-tweaker-for-youtube-buttons`) exists.
  If it does not and the video title element `ytd-watch-metadata #title` exists, the row is inserted right before the title.
- Because of the polling, the row reappears after YouTube's single-page navigation re-renders the watch page.
- On pages without `ytd-watch-metadata #title` (home, search, Shorts, etc.) no row is shown.
- When the row is (re)inserted, the button of the current speed is highlighted.
- On script start, a row that is already on the page is removed (also one with the id used up to 8.3.0, `#youtube-transcript-to-text-chrome-extension-buttons`):
  when the extension is updated, Firefox runs the new script in the open tabs, where the buttons of the previous copy no longer work.

### 3.2 Buttons

Buttons are 24x24 icons, centered in one row, in this order. The icons are drawn in the text color, so they follow YouTube's light and dark themes;
the button of the current speed has a translucent green background.

| # | Icon               | Tooltip                                     | Action                                           |
|---|--------------------|---------------------------------------------|--------------------------------------------------|
| 1 | circular arrow     | load transcript                             | [Load transcript](#41-load-transcript)           |
| 2 | list               | load transcript and open chapters           | [Load transcript and open chapters](#42-load-transcript-and-open-chapters) |
| 3 | window with a plus | open loaded transcript in new tab           | [New tab view](#62-new-tab-view)                 |
| 4 | download arrow     | download loaded transcript                  | [Markdown download](#61-markdown-download)       |
| 5 | two sheets         | copy to clipboard cleared current video url | [Copy clean URL](#7-copy-clean-url)              |
| 6 | "1X"               | set playback speed to 1                     | [Playback speed](#8-playback-speed)              |
| 7 | "1.5X"             | set playback speed to 1.5                   | [Playback speed](#8-playback-speed)              |
| 8 | "2X"               | set playback speed to 2                     | [Playback speed](#8-playback-speed)              |

## 4. Loading the transcript

The extension does not fetch the transcript itself: it makes YouTube render it in the side panel and later reads it from the DOM.
Export buttons work only with a transcript that is rendered or has been rendered for the current video (5.1.2).

### 4.1 Load transcript

- Clicks YouTube's "Show transcript" button in the video description
  (`#button-container.ytd-video-description-transcript-section-renderer button`).
- The side panel stays on the transcript tab.
- If the "Show transcript" button is not found, an error is logged to the console and nothing else happens.
- Cancels a pending switch to the chapters tab started by button 2.

### 4.2 Load transcript and open chapters

Does the same as 4.1, then switches the side panel to the chapters tab or, if the panel has no tabs, opens the chapters panel next to it.
If the open panel already shows the transcript of the current video, "Show transcript" is not clicked:
YouTube would render the transcript again, over the chapters opened right after the click.

YouTube behavior this relies on:

- For a video with chapters, YouTube opens an "In this video" panel with two tabs: "Chapters" and "Transcript" (in this order, labels localized).
  Some videos have a third tab, "Timeline", before them; so the chapters tab is recognized as the last but one.
- For a video without chapters, YouTube opens a transcript panel without tabs.
- Some visitors get the transcript panel without tabs for a video with chapters too (YouTube decides it for a visitor, not for a video).
  Then the "View all" button of the "Chapters" section in the video description opens the chapters in a panel of its own, above the transcript panel;
  the transcript stays on the page.
- A video has chapters by its author (panel `engagement-panel-macro-markers-description-chapters`) or the ones generated by YouTube
  (`engagement-panel-macro-markers-auto-chapters`); both work the same way. For some videos the page has a list of generated chapters
  that YouTube does not show anywhere: no tab, no "View all".
- Clicking the chapters tab before the transcript segments are rendered cancels the transcript loading. The loading time varies from a fraction of a second to several seconds.
- As of December 2026, both tabs are in one panel. Opening the chapters tab removes the transcript segments from the page and gives the panel
  the `target-id` of the chapters panel (`engagement-panel-macro-markers-description-chapters`); after a return to the transcript tab the panel keeps it.
  Before that, each tab was a panel of its own, and the segments stayed in the hidden transcript panel. Both variants are supported.

Algorithm: a check runs every 200 ms.

1. Until the expanded panel contains transcript segments of the current video, keep waiting.
   The segments left from the previous video (5.1.1) do not count: clicking the chapters tab would cancel the loading of this video's transcript.
2. Once the transcript is shown:
   - if the expanded panel has at least two tabs and the last but one (chapters) is selected (`aria-selected`), the switch is done;
     without tabs, the switch is done if a chapters panel is expanded;
   - otherwise, if the expanded panel has at least two tabs, click the last but one and check again;
   - otherwise, if the video has no chapters (the current video's chapters list is empty, see 5.1.1), stop: the panel stays on the transcript;
   - otherwise click "View all" of the "Chapters" section in the description, if it is there, and check again.
3. The check stops without switching when:
   - 30 seconds have passed since the click (an error is logged to the console if the transcript has not loaded);
   - any of the two load buttons is clicked again (the newer click takes over);
   - the current video changes (5.1.1).

Export works from the chapters tab too: the transcript is kept (5.1.2).

## 5. Transcript extraction

Runs when an export button (3 or 4) is clicked.

### 5.1 Transcript segments

Two YouTube markups are supported:

1. Older markup: in the first `ytd-engagement-panel-section-list-renderer[target-id=engagement-panel-searchable-transcript]`,
   each `div#segments-container ytd-transcript-segment-renderer` gives a time (`.segment-timestamp`) and a text (`yt-formatted-string`).
2. Newer markup, used if there are no segments in the older one: in the expanded engagement panel that has such segments,
   or else in the first panel that has them (a transcript panel is hidden while the chapters panel is open),
   each `transcript-segment-view-model` gives a time (`.ytwTranscriptSegmentViewModelTimestamp`) and a text (`[role=text]`).

As of December 2026, YouTube renders the newer markup for videos with and without chapters; in November 2026, videos with chapters had the older one.

Times are strings like `1:05` or `1:02:03`, or `1.05` and `1.02.03` in some languages of YouTube (for example, Danish, Finnish, Indonesian and Serbian);
they are converted to seconds for ordering and links, and exported as YouTube shows them.
A segment without a text, or without a time in this format, is skipped, and the rest of the transcript is exported.

If no segments are found, the alert "Transcript not found. Maybe you should load the transcript first." is shown
and the export stops: no file is downloaded and no tab is opened.

### 5.1.1 Transcript and chapters of the previous video

After single-page navigation to another video, the URL changes at once, but the page keeps showing the previous video
(its title, channel and description with the "Show transcript" button) for a while: usually a fraction of a second, up to the end of an ad before the video.
The shown video is the `video-id` attribute of `ytd-watch-metadata`; while the attribute is missing, the URL's video is taken as shown.
The current video is the URL's video (the `v` parameter, or the id in `/live/<id>`);
if the URL has no video id (for example, a clip, `/clip/<id>`), the shown video is the current one.
YouTube also keeps the previous video's transcript and chapters rendered for a few seconds.

To tell them apart, the content script checks whether the rendered segments (the ones 5.1 reads) and the rendered chapters (5.3) have changed
and, if they have, remembers the video the page shows at that moment.
They are compared by their text without repeated lines, since YouTube can render the same transcript anew or twice.
The text is read only when the count of the elements, the first or the last one is different, so that long transcripts do not slow the page down.
The check runs every 500 ms, on export, during the switch to the chapters tab (4.2)
and on YouTube's `yt-page-data-updated` event, which comes right before the page switches to another video.

- If the segments appeared while the page showed another video, or the page does not show the current video yet,
  the alert "The loaded transcript is of the previous video. Load the transcript of this video first." is shown and the export stops.
- Chapters that appeared while the page showed another video are not used: the export has no chapters, since the current video may have none.

### 5.1.2 Transcript removed from the page

Opening the chapters tab removes the segments from the page (4.2), so the content script keeps the last rendered transcript
together with the video it appeared under. When the page has no segments, the export uses the kept transcript if it is of the current video.
The transcript is kept when the check of 5.1.1 notices it: if the user opens the chapters tab within 500 ms after the transcript appears, it can be missed.

### 5.2 Chunking

Within each part of the transcript split by chapters (5.4), consecutive segments are merged into chunks of about 15 seconds:

- segment texts are concatenated, each followed by a space;
- a chunk is closed after the first segment whose time is more than 15 seconds past the last segment of the previous chunk
  (past the first segment of the part for the first chunk);
- a chunk's time is the time of its first segment;
- the remaining segments form the last chunk.

### 5.3 Chapters

Chapters are read from the first `ytd-macro-markers-list-renderer` whose `panel-target-id` is one of the two chapters panels (4.2):
by the author of the video or generated by YouTube. The export does not tell them apart.
for each `ytd-macro-markers-list-item-renderer`, its title and time. If a chapter has no title, its time is used as the title.
A chapter without a time in the format of 5.1 is skipped, since it cannot be placed in the transcript.

### 5.4 Merging

The segments are split by chapters, each part is chunked separately (5.2), and the result is one ordered list:

- chunks of the segments earlier than the first chapter come first, without a chapter heading;
- each chapter is followed by the chunks of its segments: from the chapter start time up to the start of the next chapter,
  so a chunk never spans two chapters and a chapter heading goes right before its first segment;
- every chapter (5.3) is included, even one without segments (for example, a chapter that starts after the last segment);
- chapters are numbered from 1 in their order.

## 6. Export

Both formats link to the video URL: the same link the copy URL button copies (7), which keeps nothing but the video id.
A time link is the video URL with `t=<seconds>s` added, for example `https://www.youtube.com/watch?v=gL0JrhG2wug&t=20s`
(`https://www.youtube.com/live/<id>?t=20s` when the video id is in the path).
On a clip page (`/clip/<id>`) the time links lead to the whole video, `/watch?v=<shown video id>&t=<seconds>s`: a clip plays only its own part.

The video title is the title on the watch page (`ytd-watch-metadata #title h1`), not the page title:
YouTube adds the unread notification count to the page title, like `(3) Video - YouTube`.
Only if the title element is missing, the page title is used without the count and the " - YouTube" suffix.
Right after navigation the title is still the previous video's, so the export waits until the page shows the current video (5.1.1).

### 6.1 Markdown download

Button 4 downloads a `text/plain` file named `<video title> - YouTube.md`.
The file's Blob URL is revoked 40 seconds after the download starts, so the file does not stay in memory.

Content:

```markdown
# <video title>

[<video URL>](<video URL>)

## <chapter title>

[<chunk time>](<time link to the chunk seconds>)

<chunk text>
```

The chapter and chunk blocks repeat in the merged order (5.4); every block is followed by an empty line.

### 6.2 New tab view

Button 3 builds an HTML page and opens it in a new tab through a Blob URL.
The Blob URL is kept, so the opened tab can be reloaded; the browser releases it when the YouTube tab is closed or reloaded.
If the browser blocks the popup, the Blob URL is revoked, a warning is logged to the console and nothing else happens.

The page contains:

- `<video title> - YouTube` as `<title>` and as an `<h1>` linking to the video URL;
- if there are chapters, a numbered list of `<time>: <title>` links to the chapter headings on the same page;
- for each chapter, an `<h2>` with a time link to the chapter start;
- for each chunk, a grey `[<time>]` time link to that second, followed by the chunk text.

Layout: centered column up to 600 px wide, light grey background, large text, small grey time links.
All YouTube-provided text (title, chapter titles, times, transcript text) and the links are HTML-escaped.
Links to YouTube open in a new tab.

## 7. Copy clean URL

Button 5 writes to the clipboard a link to the current video that keeps nothing but the video id:

- every query parameter except `v` is removed, whatever it is and wherever `v` stands among them
  (time, playlist, index, tracking and any other parameters);
- the hash (`#...`) is removed too, since it can also hold a time (`#t=20`);
- the scheme, host and path stay as they are.

For example, `https://www.youtube.com/watch?v=gL0JrhG2wug&t=20s` and
`https://www.youtube.com/watch?list=PL1&v=gL0JrhG2wug&index=3&pp=abc` both become `https://www.youtube.com/watch?v=gL0JrhG2wug`.
When the video id is in the path instead of `v` (for example, `/live/<id>`), no query parameters are kept at all.
A clip (`/clip/<id>`) also keeps its own link without parameters.
On other pages whose URL has no video id, the link is `/watch?v=<shown video id>`: for example, `/@handle/live` opens whatever the channel streams at the moment.

The export (6) links to the video with the same URL.
A copied link is also logged to the console; there is no visual confirmation.
If the browser refuses to write to the clipboard (for example, the page lost focus), the error is logged
and the alert "The link was not copied to the clipboard." is shown.

## 8. Playback speed

### 8.1 Enforcement

- Every 200 ms the content script sets `playbackRate` of the main player's video (`#movie_player video`) to the current extension speed.
  Other players, such as the Shorts player and the previews on hover, are not affected.
  This runs on every `www.youtube.com` page, not only on the watch page.
- As a result, the speed cannot be changed with YouTube's own controls: it is reset within 200 ms. Only the extension buttons change it.
- On a live stream (the player's time display `.ytp-time-display` has the `ytp-live` class) the speed is not enforced:
  a live stream cannot play faster than it is broadcast, so YouTube's own speed control works there. A recording of a stream is not a live stream.
- Pages without the main player's `<video>` element are skipped silently.
- An error during a check (for example, the player refusing a value) is logged to the console and does not stop the next checks.
- The initial speed is 1x.

### 8.2 Speed buttons

- Buttons 6–8 set the speed to 1, 1.5 or 2 at once (on a live stream too), highlight the clicked button and remember the speed for the current video's channel.
- The highlighted button always shows the extension's current speed (which is not enforced on a live stream, see 8.1).

### 8.3 Per-channel memory

- The channel is identified by the path of its link in the video header (`ytd-watch-metadata ytd-channel-name a`):
  `/@handle` or `/channel/<id>`. Unlike the displayed name, the path is unique.
- For a video of several channels YouTube shows their names without links (`ytd-watch-metadata #attributed-channel-name`, like "First and Second").
  Such a video is identified by `collaboration:<names>` in place of the path, separately from the speeds of the channels themselves.
- The channel is known only while the page shows the current video (5.1.1): right after navigation the header still shows the previous video's channel.
- When the speed is set and the channel is known, `{channelPath, speed}` is saved as the first entry of a list in `localStorage`
  (key `af-tweaker-for-youtube-channel-speed-data`); older entries for the same channel are removed; the list keeps up to 300 channels.
- A speed set while the channel is not known yet is saved once the page shows the channel of the video it was set on;
  if another video is opened before that, it is not saved.
- On script start and whenever the channel changes (checked every 200 ms), the saved speed of the new channel is restored, or 1x if there is none.
- Versions up to 8.0.0 saved `{channelName, speed}`. Such an entry is used when the channel has no entry by path and its displayed name matches;
  the next speed change on that channel replaces it with an entry by path.
- Versions up to 8.3.0, before the extension was renamed, used the key `youtube-transcript-to-text-extension-channel-speed-data`.
  On script start its data is moved to the current key; if the current key already has data, the old data is only removed.
  If the data cannot be moved, an error is logged to the console, the old data stays, and the move is repeated on the next start.
- While the channel is unknown (for example, on a page without the video header, or right after navigation), the current speed is kept.
- Invalid or unreadable stored data, or no access to `localStorage`, is treated as an empty list; entries with a speed other than 1, 1.5 or 2 are ignored.
- If the speed cannot be saved (no access to `localStorage` or no space left), it still applies, and an error is logged to the console.

## 9. Transcript font size

- The extension styles transcript text in both markups (`ytd-transcript-segment-renderer yt-formatted-string` and `transcript-segment-view-model [role=text]`) with the configured font size (with `!important`) and line height 1.2.
- The options page has one text field, "transcript font size", with a hint below it. On save, the trimmed value is:
  - saved if it is a valid CSS font size (`CSS.supports('font-size', value)`, for example `20px` or `1.5rem`); "Options saved." is shown for 1.5 seconds;
  - not saved otherwise; the error "Not a CSS font size. Use, for example, 20px or 1.5rem." is shown in red until the next save;
  - if empty, the saved value is removed, so the default is used; "Options saved." is shown for 1.5 seconds;
  - if the browser fails to save or remove the value, "Not saved: <the browser's error>" is shown in red until the next save.
- The Shorts settings (10.5) are saved with the same button; if the font size is not valid, nothing is saved.
- The value is stored in `chrome.storage.local` under the key `transcriptFontSizeYtExt` and applied to open YouTube tabs immediately, without a reload.
- Until a value is saved, if the stored value is removed, or if it is not a valid CSS font size, 20px is used.
  The font size rule has a style element of its own, so a stored value cannot affect other styles.

## 10. Shorts

Works only on `/shorts/<id>` pages. Nothing here affects regular videos.

### 10.1 Buttons

- Two round 48x48 buttons are added at the top of YouTube's column of buttons (`ytd-shorts reel-action-bar-view-model`), above "Like":
  "fullscreen" and "double speed for this video". They look like YouTube's buttons and follow its light and dark themes.
- YouTube renders the column anew for every Short, so every 200 ms the content script checks whether the buttons are there and adds them if not.
- On script start, buttons that are already on the page are removed (3.1).

### 10.2 Fullscreen

- The button opens the whole page in fullscreen, and YouTube switches to its own fullscreen layout of Shorts: without the page header, with the video of almost the full screen height.
  The buttons, the comments and the switch to another Short work there; fullscreen stays on after the switch.
- In fullscreen the button has another icon and closes fullscreen; Esc works too.
- The button is shown by default and can be turned off in the settings (10.5).

### 10.3 Double speed

- The button switches the current Short between 2x and 1x. While 2x is on, the button has a translucent green background,
  and the speed is checked every 200 ms and set again if something has changed it.
- When another Short opens, the speed returns to 1x. A return to the previous Short does not turn 2x on again.
- The speed is not remembered anywhere, and the speeds saved for channels (8.3) are neither used nor changed.
- While 2x is off, the extension does not touch the speed, so YouTube's own speed control works.

### 10.4 Space

- Space pauses and plays the Short; holding it toggles once. YouTube itself does not react to Space on Shorts.
- It works wherever the focus is, also on a button that has just been clicked: Space does not press that button (Enter does).
- Space is left alone in text fields (search, comments), in dialogs and menus (`ytd-popup-container`, `role=dialog`), and with Ctrl, Alt, Shift or Meta.

### 10.5 Settings

The options page has a "Shorts" group of checkboxes. They are saved with the "Save" button and applied to open YouTube tabs immediately, without a reload.

| Checkbox                       | Key in `chrome.storage.local`  | Default |
|--------------------------------|--------------------------------|---------|
| show the fullscreen button     | `isShortsFullscreenButtonShown` | on      |
| hide YouTube's "Save" button   | `isShortsSaveButtonHidden`      | off     |
| hide YouTube's "Share" button  | `isShortsShareButtonHidden`     | off     |
| hide YouTube's "Remix" button  | `isShortsRemixButtonHidden`     | off     |

YouTube's buttons are recognized in any language: "Save" as the toggle button right in the column, "Share" and "Remix" by their icons.
A button whose icon YouTube has changed is not hidden until the extension is updated.

## 11. Home page: scrolling with Space

Works only on the home page (`/`), not on the other pages with a grid of videos (subscriptions, channels, search).

- Space scrolls down by one page, like the browser does, but the new page starts with a whole row of videos: the top edge of the row is right under YouTube's header
  (the search bar and the bar with topics, which stay on the screen). It is one smooth scroll, or a jump if the user has turned animations off in the system.
- The new page starts with the bottom row of the screen, the one that is shown only in part. If at least 97% of its height is already visible, it counts as fully shown,
  and the page starts with the next row. So nothing is skipped, except the hidden 3% at most.
- The percent is set on the options page, in the "Home page" group: from 90 to 100, 97 by default (`homeRowFullyShownPercent` in `chrome.storage.local`).
  Another value is not saved, and an error is shown; an empty field is saved as the default. A change applies to open YouTube tabs immediately, without a reload.
- A shelf across the whole page, like "Shorts", counts as a row.
- A row that does not fit on the screen goes to the top too, and the next presses scroll through the rest of it page by page.
- The page is scrolled without the alignment when the next row is not loaded yet; the scroll never goes beyond the end of the page.
- A press during the scroll continues from the row the scroll goes to, so quick presses skip no rows on the way.
- Space keeps its usual action in text fields, on buttons (also the topic that has just been clicked), in menus, dialogs and players,
  and while the focus is in a part of the page that can be scrolled itself, like a long side menu. Space with Ctrl, Alt, Shift or Meta is left alone too: Shift+Space scrolls up as usual.

## 12. Stored data

| Storage                | Key                                                     | Value                             | Written by           |
|------------------------|---------------------------------------------------------|-----------------------------------|----------------------|
| `localStorage` (www.youtube.com) | `af-tweaker-for-youtube-channel-speed-data` | JSON array of `{channelPath, speed}` (`channelPath` is `collaboration:<names>` for videos of several channels; entries saved up to 8.0.0: `{channelName, speed}`), newest first, up to 300 | speed buttons |
| `chrome.storage.local` | `transcriptFontSizeYtExt`                                | CSS font size string              | options page         |
| `chrome.storage.local` | `isShorts...` (10.5)                                     | booleans                          | options page         |
| `chrome.storage.local` | `homeRowFullyShownPercent` (11)                          | number, 90–100                    | options page         |

## 13. Known limitations

- All features depend on YouTube's internal DOM (element names, ids, attributes); a YouTube frontend change can break any of them.
- Exports contain only what YouTube has rendered: the transcript has to be loaded first, in the language selected in the YouTube panel.
- The speed of section 8 applies only to the main player (picture-in-picture, Shorts and other extra players are not affected); Shorts have a separate double speed button (10.3).
- Every new tab view stays in memory until the YouTube tab is closed or reloaded.
- A channel that changes its handle loses its saved speed.
- The names of a video of several channels depend on the YouTube language ("and", "and 2 more"), so its saved speed is lost when the language changes,
  and videos with the same text, like "First and 2 more", share one speed.
