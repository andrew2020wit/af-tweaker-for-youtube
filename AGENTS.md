# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## What this is

A browser extension (Chrome + Firefox, Manifest V3) called "AF Tweaker for YouTube" (up to 8.3.0: "Save YouTube Transcript as a formated text").
It injects UI into YouTube's watch page to load/export the transcript and adds a few playback-speed conveniences;
on Shorts it adds its own, separate set of features, and on the home page it aligns the scroll with Space.
Published on the Chrome Web Store and addons.mozilla.org.

[SPEC.md](SPEC.md) describes the extension's functionality and behavior; keep it in sync when changing behavior.

## Regular YouTube vs Shorts

Always tell apart the functionality for regular YouTube (the watch page: `/watch`, `/live/<id>`, `/clip/<id>`) and for Shorts (`/shorts/<id>`).
They have different pages, players (`#movie_player` and `#shorts-player`) and DOM, and YouTube switches between them without a page load,
keeping the hidden one in the DOM.

- For every new feature or change, first decide where it works and where it does not: regular videos, Shorts or both.
  If the request does not make it clear, ask the user.
- Regular videos are in `main.js`, Shorts are in `shorts.js`, the home page (`/`) is in `home.js`. A feature of one must not affect the others.
- Say where the feature works in [SPEC.md](SPEC.md) and in the changelog, and group its setting under the matching heading of the options page.
- Test both sides: that the feature works where it should and does nothing where it should not.

## README translations

[README.md](README.md) (English) is the source; its translations are `README.<language>.md`: `uk`, `ru`, `de`, `es`, `fr`, `it`.
Start every edit in the English file, then bring the same change to all the translations, in the same commit.
The structure is the same line by line. The names of YouTube's buttons stay in English, as on the options page.

## Source files

All extension source lives in [af-tweaker-for-youtube-extension/](af-tweaker-for-youtube-extension/):
- [manifest.json](af-tweaker-for-youtube-extension/manifest.json) — MV3 manifest; three content scripts (`main.js`, `shorts.js`, `home.js`) matched against `*://www.youtube.com/*` (not YouTube Music, Studio or the mobile site), plus an options page.
- [main.js](af-tweaker-for-youtube-extension/main.js) — the content script for regular videos (single IIFE `runAfTweakerForYoutube`, no modules/bundler).
- [shorts.js](af-tweaker-for-youtube-extension/shorts.js) — the content script for Shorts (single IIFE `runAfTweakerForYoutubeShorts`). The content scripts share no code or state.
- [home.js](af-tweaker-for-youtube-extension/home.js) — the content script for the home page (single IIFE `runAfTweakerForYoutubeHome`).
- [options.html](af-tweaker-for-youtube-extension/options.html) / [options.js](af-tweaker-for-youtube-extension/options.js) — settings page (transcript font size, Shorts buttons, the home page scroll), persisted via `chrome.storage.local`.
- [changelog.txt](af-tweaker-for-youtube-extension/changelog.txt) — dated, hand-written changelog; update this when shipping a version bump.

The extension has no build system, bundler or dependencies — plain JS/HTML/CSS loaded directly by the browser.
The root [package.json](package.json) holds only development tooling (the test suite); nothing of it ships with the extension.

## Development workflow

Run the automated tests after every change (see [Tests](#tests)), then load unpacked and reload manually in the browser:

1. Chrome: `chrome://extensions` → enable Developer mode → "Load unpacked" → select `af-tweaker-for-youtube-extension/`.
2. Firefox: `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on" → select `af-tweaker-for-youtube-extension/manifest.json`.
3. After editing `main.js`/`shorts.js`/`home.js`/`options.js`, click the reload icon for the extension in the browser's extensions page, then reload the YouTube tab to re-inject the content script.
4. Verify manually on a real `youtube.com/watch?v=...` or `youtube.com/shorts/...` page, whichever the change is for: the tests run against simplified fixtures, not against live YouTube.

## Tests

Vitest + jsdom, in [tests/](tests/). Install once with `npm install`, then:

- `npm test` — run all tests once;
- `npm run test:watch` — rerun on changes.

How they work:

- Black-box: [tests/helpers/extension.js](tests/helpers/extension.js) runs the content scripts of the manifest unchanged (as the browser runs them), with fake timers and recorders for browser APIs jsdom lacks (`URL.createObjectURL`, downloads, `window.open`, `navigator.clipboard`, `alert`, `chrome.storage`). Tests click the extension buttons and check the result: the Markdown file, the new-tab HTML, `playbackRate`, `localStorage`, the panel state.
- [tests/helpers/youtube-page.js](tests/helpers/youtube-page.js) renders a simplified watch page with only the elements `main.js` reads, using the live page's tag names, ids and attributes, and imitates the transcript panel: "Show transcript" loads segments after a delay, clicking "Chapters" during loading cancels it, the tabs share one panel and "Chapters" removes the segments (with the `legacy` markup, the tabs switch panels), and navigation to another video keeps the previous transcript rendered until `replaceTranscript()`. Navigation has two steps, as on the live site: `changeUrl()`, then `showVideo()` (the page header switches to the new video later than the URL, up to the end of an ad); `navigate()` does both. When YouTube changes its markup and the extension is fixed for it, update this fixture to the new live DOM first.
- [tests/helpers/shorts-page.js](tests/helpers/shorts-page.js) does the same for the Shorts page and `shorts.js`; `openShort()` imitates the switch to the next Short.
- [tests/helpers/home-page.js](tests/helpers/home-page.js) does it for the home page and `home.js`. jsdom has no layout, so the positions of the rows and the scroll are imitated; `finishScroll()` ends a smooth scroll.
- jsdom quirks: [tests/setup.js](tests/setup.js) polyfills `innerText` with `textContent`; jsdom's selector engine fails `#id <descendant>` selectors when the id repeats (YouTube repeats ids in list items), so `main.js` uses `[id=...]` there.
- Keep [SPEC.md](SPEC.md) and the tests in sync: a behavior change should come with a test.

Do not change the gecko id in the manifest (`youtube-transcript-to-text@andrew2020wit`, from the extension's former name):
Firefox would treat the extension as a different add-on, and installed copies would stop getting updates.

Bump the version with every change of the extension, do not add changes to the entry of an existing version:
small fixes and adjustments raise the last number (9.2.0 → 9.2.1).

When bumping the version, update `version` in [manifest.json](af-tweaker-for-youtube-extension/manifest.json) and add a dated entry
at the top of [changelog.txt](af-tweaker-for-youtube-extension/changelog.txt), in the format of the existing entries: a `YYYY-MM-DD v X.Y.Z` line
followed by lines indented with 4 spaces, one change per line, without bullet characters.

## Video guide

[video-guide/](video-guide/) records and builds the video guide of the extension on live YouTube, see its [README.md](video-guide/README.md).
The tests do not cover it. When a feature shown in the guide changes, update the scene in `record.js` and the captions in `texts.js`.

## Architecture notes (main.js, regular videos)

Everything runs inside one closure injected at `document_end`. Key pieces, since the control flow isn't obvious from any single function:

- **Button injection is polling-based, not event-driven.** `setInterval(addButtons, 1000)` re-checks every second for `ytd-watch-metadata #title` and inserts the button row before it if not already present — needed because YouTube is a SPA and swaps DOM content without full page loads. `removeOldButtons()` first drops a row left by the previous copy of the script: after an update, Firefox runs the new one in the open tabs.
- **Two transcript markups exist for two different YouTube DOM variants**: `getTranscriptSegments()` finds the older `ytd-transcript-segment-renderer` segments in the transcript panel or, if there are none, the newer `transcript-segment-view-model` ones; `transcriptParser()` reads them through `parseSegments()`, which skips a segment without a text or without a time like `1:05`/`1:02:03` (`isTime()`). Times come with colons or, in some YouTube languages, with dots (`1.05`). Both markups must be kept in sync when YouTube changes its transcript panel markup. As of December 2026, YouTube uses the newer markup for all checked videos; in November 2026, videos with chapters still had the older one.
- **Shown video vs URL**: after SPA navigation the URL changes at once, but the page header and description (title, channel, "Show transcript" button) show the previous video for a while, up to the end of an ad. `getShownVideoId()` reads the `video-id` attribute of `ytd-watch-metadata` (the URL's video while it is missing), `getUrlVideoId()` the `v` param or the `/live/<id>` path, `getCurrentVideoId()` is the URL's video or, for URLs without a video id like `/clip/<id>`, the shown one, and `isCurrentVideoShown()` compares the shown and the current video. The channel, the title and the transcript are trusted only while they match.
- **Transcript and chapters of the previous video**: YouTube also keeps the previous video's segments and chapters rendered for a few seconds. `updateRenderedVideos()` remembers in `renderedVideos` the shown video at the moment the rendered segments or chapters change (compared by the text of all elements without repeated ones: YouTube sometimes renders the transcript panel twice; the text is read only when the count, the first or the last element differs, since a transcript can have thousands of segments). It runs in the `watchRenderedVideos()` 500ms loop, on export, in the chapters tab switch, and on YouTube's `yt-page-data-updated` event, which comes right before the page switches to the new video. Export refuses segments that appeared under another video; chapters that appeared under another video are dropped (`getCurrentVideoChapters()`).
- **Transcript pipeline**: `getTranscript()` → parse raw segments (no segments → the transcript kept by `saveTranscript()` if it is of the current video, otherwise alert and `null`, export stops; segments of the previous video → alert and `null`) → `getCurrentVideoChapters()` reads chapter markers separately → `joinData()` splits the segments by chapter start times and runs `zipTranscript()` (~15s chunks) on each part, so a chunk never spans two chapters, producing one ordered array (`{isChapter, time, timeSecond, text}`), which both `makeFormatedText()` (Markdown export) and `makeHtml()` (new-tab view, via `openHtmlWithBlob`) consume.
- **Two load buttons**: `clickToLoadTranscript()` only clicks YouTube's "Show transcript" button; `clickToLoadTranscriptAndOpenChapters()` then runs `switchToChaptersTab()`, a self-rescheduling 200ms check (30s timeout). For videos with chapters YouTube shows an "In this video" panel with localized "Chapters"/"Transcript" tabs (`#subheader button[role=tab]`, chapters right before the transcript, which is the last; some videos have "Timeline" before them); videos without chapters get a tab-less transcript panel. Clicking the chapters tab before transcript segments render cancels the transcript loading, so the check waits for segments of the current video in the expanded panel (the previous video's leftover segments do not count), clicks the tab, and stops once that tab is selected (`aria-selected`; the panel's `target-id` does not tell the tabs apart, since the panel keeps the chapters one after a return to the transcript). Some visitors get a panel without tabs even for a video with chapters: then the check clicks "View all" of the chapters section in the description (`getShowChaptersButton()`), which opens the chapters panel next to the transcript. Chapters by the author and the ones generated by YouTube have different panels (`chaptersPanelTargetIds`). Opening the chapters tab removes the segments from the page, so `updateRenderedVideos()` saves every newly rendered transcript with its video in `savedTranscript`, and export still works from the chapters tab.
- **Speed control persists per channel in `localStorage`** (key `af-tweaker-for-youtube-channel-speed-data`, `{channelPath, speed}[]` with the most recent channel first, capped at 300 entries; the channel path, `/@handle` or `/channel/<id>`, is the `pathname` of `ytd-watch-metadata ytd-channel-name a`, read only while `isCurrentVideoShown()`; a video of several channels has no such link, so `getCurrentChannelKey()` returns `collaboration:<names>` for it; legacy `{channelName, speed}` entries from versions up to 8.0.0 are still matched by the displayed name and replaced on the next save; `migrateSpeedLSData()` moves the data from the key used up to 8.3.0, before the rename), separate from the font-size setting which lives in `chrome.storage.local` and is settable via the options page. A speed chosen with a button waits in `chosenSpeed` until the channel of the video it was chosen on is known (`saveChosenSpeed()`). `autoResetSpeed()` runs on a 200ms self-rescheduling loop to fight YouTube resetting `video.playbackRate` on navigation/ad events, and restores the saved speed (1 by default) whenever the channel path changes; an error in one run is logged and does not stop the loop. It only affects the main player's video (`#movie_player` only: not the Shorts player or previews; documented limitation for picture-in-picture), and not on a live stream (`.ytp-time-display.ytp-live`), where the buttons set the speed once and YouTube's own control keeps working. Stored speeds other than 1, 1.5 and 2 are ignored, since the player throws on some values.
- **Links and title in the export**: `getVideoUrl()` keeps only the video id (`v`, or the path for `/live/<id>`) and is shared with the copy URL button; a URL without a video id, like `/@handle/live`, gives way to the shown video's `/watch?v=<id>`, except for a clip, which keeps its link. `getVideoTimeUrl()` adds `t=<seconds>s` and is used for the chunk and chapter links; for a clip it links to the whole video. `getVideoTitle()` reads `ytd-watch-metadata #title h1`, because `document.title` carries the unread notification count; right after navigation it is the previous video's title, which the shown-video check covers.
- **New tab view**: `openHtmlWithBlob()` does not revoke the Blob URL after the page loads, so the opened tab can be reloaded; the URL lives until the YouTube tab is closed or reloaded.
- **All DOM queries are YouTube-selector-dependent** (`ytd-*` custom elements, YouTube's internal class/attribute names). Any breakage after a YouTube frontend change should be diagnosed by re-inspecting the live DOM for the relevant selector, not by assuming the extension's logic is wrong.
- `escapeHtml()` is used when building the new-tab HTML view (`makeHtml`) since it injects transcript/title text into `innerHTML`-equivalent string concatenation — preserve this when touching that path to avoid XSS via video titles/transcript text.

## Architecture notes (shorts.js, Shorts)

- **One player, a new action bar for every Short**: all Shorts play in the same `#shorts-player video` element. On a switch, it gets a new source (the browser resets the speed to 1),
  about 150ms later the URL changes, and then YouTube renders a new `reel-action-bar-view-model` (the column with "Like"). So a 200ms loop adds the buttons again (`addButtons()`)
  and drops the double speed when the video id or the source changes (`checkDoubleSpeed()`).
- **Fullscreen** is requested for `document.documentElement`, not for the player or `ytd-shorts`: only then YouTube turns on its own fullscreen layout (`ytd-shorts[is-fullscreen]`),
  and the comments and dialogs, which are outside `ytd-shorts`, stay visible.
- **Hiding YouTube's buttons** is CSS only. The labels are localized and the order varies (an ad has a menu in place of "Remix"), so "Share" and "Remix" are matched by the start of their icon path;
  when YouTube changes the icons, update the paths in `shorts.js` and in the fixture. "Save" is the only `toggle-button-view-model` right in the bar.
- **Space** is handled on `window` in the capture phase, before YouTube and the focused button; text fields, dialogs and menus (`ytd-popup-container`) keep it.
- The settings keys and their default values are listed both in `shorts.js` and in `options.js`; keep them in sync.

## Architecture notes (home.js, the home page)

- **The target is computed, not corrected**: the browser's own page scroll is cancelled and replaced with one smooth `scrollTo()` to the row, instead of a second scroll after it.
  The target is the first row that is not fully shown at the bottom of the window, put right under YouTube's fixed header (`#masthead-container` and `#chips-wrapper`).
- **Rows are found by position**: the grid (`ytd-rich-grid-renderer > #contents`) is a flat list of `ytd-rich-item-renderer`, without elements for rows; items with the same top are one row.
  `ytd-rich-section-renderer` is a shelf across the grid.
- **`scrollTarget`** is where the current scroll goes; the next press counts from it. It is dropped on `scrollend`, which also comes when the user interrupts the scroll.
- **Space** is handled on `window` in the bubbling phase, unlike in `shorts.js`: YouTube's handlers come first, and a key they have used (`defaultPrevented`) is left alone.
  YouTube keeps the hidden home page in the DOM, so the handler checks the URL.
- The setting key and its default value are listed both in `home.js` and in `options.js`; keep them in sync. The limits are checked only in `options.js`.
