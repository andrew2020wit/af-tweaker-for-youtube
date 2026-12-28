runAfTweakerForYoutube()

function runAfTweakerForYoutube() {
    let youtubePlayerSpeed = 1;
    let lastChannelPath = null;
    // a speed chosen with a button and not saved yet, see saveChosenSpeed
    let chosenSpeed = null;
    // incremented by every transcript load click to cancel a pending switch to the chapters tab
    let chaptersTabSwitchId = 0;
    // the video that the page showed when the rendered transcript segments and chapters appeared, see updateRenderedVideo
    const renderedVideos = {
        transcript: {mark: '', videoId: null},
        chapters: {mark: '', videoId: null},
    };

    const idPrefix = 'af-tweaker-for-youtube-';

    const downloadHtmlElementId = idPrefix + 'download';
    const newTabHtmlElementId = idPrefix + 'new-tab';
    const reloadButtonId = idPrefix + 'reload';
    const reloadWithChaptersButtonId = idPrefix + 'reload-with-chapters';
    const doubleSpeedButtonId = idPrefix + 'double-speed';
    const singleSpeedButtonId = idPrefix + 'single-speed';
    const speed15ButtonId = idPrefix + '1-5-speed';
    const copyUrlButtonId = idPrefix + 'copy-url';
    const defaultTranscriptFontSize = '20px';

    const buttonsElementId = 'af-tweaker-for-youtube-buttons';
    const channelSpeedLSKey = idPrefix + 'channel-speed-data';
    // the key of versions up to 8.3.0, before the extension was renamed, see migrateSpeedLSData
    const legacyChannelSpeedLSKey = 'youtube-transcript-to-text-extension-channel-speed-data';
    const activeButtonClass = idPrefix + 'active-button';
    const speeds = [1, 1.5, 2];
    const chaptersTabSwitchTimeoutMilliseconds = 30000;
    const chaptersTabSwitchCheckIntervalMilliseconds = 200;
    const renderedVideosCheckIntervalMilliseconds = 500;
    const speedCheckIntervalMilliseconds = 200;
    // the browser reads the file after the download click, asynchronously; FileSaver.js waits 40 seconds as well
    const downloadUrlLifetimeMilliseconds = 40000;

    // the icons have no fill of their own: they take the text color (fill: currentcolor), so they follow YouTube's light and dark themes
    const buttonsHtml = `
          <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin: 4px;">
          	<div id="${reloadButtonId}"  title="load transcript"
			style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M480-160q-134 0-227-93t-93-227q0-134 93-227t227-93q69 0 132 28.5T720-690v-110h80v280H520v-80h168q-32-56-87.5-88T480-720q-100 0-170 70t-70 170q0 100 70 170t170 70q77 0 139-44t87-116h84q-28 106-114 173t-196 67Z"/></svg>
			</div>

			<div id="${reloadWithChaptersButtonId}" title="load transcript and open chapters"
			style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M120-280v-80h560v80H120Zm0-160v-80h560v80H120Zm0-160v-80h560v80H120Zm680 320q-17 0-28.5-11.5T760-320q0-17 11.5-28.5T800-360q17 0 28.5 11.5T840-320q0 17-11.5 28.5T800-280Zm0-160q-17 0-28.5-11.5T760-480q0-17 11.5-28.5T800-520q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440Zm0-160q-17 0-28.5-11.5T760-640q0-17 11.5-28.5T800-680q17 0 28.5 11.5T840-640q0 17-11.5 28.5T800-600Z"/></svg>
			</div>

			<div id="${newTabHtmlElementId}" title="open loaded transcript in new tab"
			style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h240v80H200v560h560v-240h80v240q0 33-23.5 56.5T760-120H200Zm440-400v-120H520v-80h120v-120h80v120h120v80H720v120h-80Z"/></svg>
			</div>
    
    		<div id="${downloadHtmlElementId}" title="download loaded transcript"
    		style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
               <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/></svg>
			</div>
			
            <div id="${copyUrlButtonId}" title="copy to clipboard cleared current video url"
    		style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
               <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M360-240q-33 0-56.5-23.5T280-320v-480q0-33 23.5-56.5T360-880h360q33 0 56.5 23.5T800-800v480q0 33-23.5 56.5T720-240H360Zm0-80h360v-480H360v480ZM200-80q-33 0-56.5-23.5T120-160v-560h80v560h440v80H200Zm160-240v-480 480Z"/></svg>
			</div>
			
			<div id="${singleSpeedButtonId}" title="set playback speed to 1"
    		style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
               <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M240-280v-320h-80v-80h160v400h-80Zm174 0 126-212-114-188h94l66 110 68-110h92L634-492l126 212h-94l-80-134-80 134h-92Z"/></svg>
			</div>
			
            <div id="${speed15ButtonId}" title="set playback speed to 1.5"
    		style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
               <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M240-280v-80h80v80h-80Zm-120 0v-320H40v-80h160v400h-80Zm500 0 120-200-120-200h80l80 133 80-133h80L820-480l120 200h-80l-80-133-80 133h-80Zm-260 0v-80h140v-80H360v-240h220v80H440v80h60q33 0 56.5 23.5T580-440v80q0 33-23.5 56.5T500-280H360Z"/></svg>
			</div>
			
			<div id="${doubleSpeedButtonId}" title="set playback speed to 2"
    		style="cursor: pointer; width: 24px; height: 24px; display: block; fill: currentcolor;">
               <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M200-280v-160q0-33 23.5-56.5T280-520h80v-80H200v-80h160q33 0 56.5 23.5T440-600v80q0 33-23.5 56.5T360-440h-80v80h160v80H200Zm280 0 120-200-120-200h80l80 133 80-133h80L680-480l120 200h-80l-80-133-80 133h-80Z"/></svg>
			</div>
          </div>
`;

    setInterval(addButtons, 1000);

    function addButtons() {
        const oldButtonsElement = document.getElementById(buttonsElementId);

        if (oldButtonsElement) {
            return;
        }

        const titleElement = document.querySelector('ytd-watch-metadata #title');

        if (!titleElement) {
            return;
        }

        const buttonsElement = document.createElement("div");
        buttonsElement.id = buttonsElementId;


        titleElement.before(buttonsElement);

        buttonsElement.insertAdjacentHTML("beforeend", buttonsHtml);

        document.getElementById(reloadButtonId).addEventListener("click", () => {
            clickToLoadTranscript();
        });

        document.getElementById(reloadWithChaptersButtonId).addEventListener("click", () => {
            clickToLoadTranscriptAndOpenChapters();
        });

        document.getElementById(downloadHtmlElementId).addEventListener("click", () => {
            clickToDownload();
        });

        document.getElementById(newTabHtmlElementId).addEventListener("click", () => {
            clickToNewTab();
        });

        document.getElementById(copyUrlButtonId).addEventListener("click", () => {
            copyUrl();
        });

        speeds.forEach(speed => {
            const speedButton = getSpeedButtonElement(speed);

            speedButton.addEventListener("click", () => {
                setSpeed(speed);
            });
        });

        restoreActiveSpeedButtonClass();
    }

    function copyUrl() {
        const cleanedUrl = getVideoUrl().toString();

        navigator.clipboard.writeText(cleanedUrl).then(() => {
            console.log(cleanedUrl);
        }, (error) => {
            // for example, when the page loses focus before the copy
            console.error('AF Tweaker for YouTube: copyUrl:', error);
            alert('The link was not copied to the clipboard.');
        });
    }

    /**
     * @param {number} value
     */
    function setSpeedForVideoElement(value) {
        // only the main player: YouTube has other players too, for example for Shorts and for the previews on hover
        const video = document.querySelector('#movie_player video');

        // pages without the main player (for example, search) have no video to set; that is not an error
        if (video) {
            video.playbackRate = value;
        }
    }

    /**
     * @returns {boolean} true if the main player plays a live stream (not its recording)
     */
    function isLiveStreamPlaying() {
        return !!document.querySelector('#movie_player .ytp-time-display.ytp-live');
    }

    function clickToNewTab() {
        const transcript = getTranscript();

        if (!transcript) {
            return;
        }

        const html = makeHtml(transcript);

        openHtmlWithBlob(html);
    }

    function clickToDownload() {
        const transcript = getTranscript();

        if (!transcript) {
            return;
        }

        const text = makeFormatedText(transcript);

        const fileName = getVideoTitle() + ' - YouTube.md';

        saveTxtToFile(text, fileName);
    }

    /**
     * @returns {string} the video title from the watch page; unlike document.title, it has no unread notification
     * count ("(3) "). Right after navigation to another video it is the previous video's title, see getShownVideoId
     */
    function getVideoTitle() {
        const title = document.querySelector('ytd-watch-metadata #title h1')?.innerText.trim();

        return title || document.title.replace(/^\(\d+\) /, '').replace(/ - YouTube$/, '');
    }

    /**
     * @returns {boolean} true if YouTube's "Show transcript" button was found and clicked
     */
    function clickToLoadTranscript() {
        chaptersTabSwitchId++;

        const button = document.querySelector('#button-container.ytd-video-description-transcript-section-renderer button');

        if (!button) {
            console.error('AF Tweaker for YouTube: clickToLoadTranscript: button not found.');

            return false;
        }

        button.click();

        return true;
    }

    function clickToLoadTranscriptAndOpenChapters() {
        if (!clickToLoadTranscript()) {
            return;
        }

        switchToChaptersTab(chaptersTabSwitchId, getCurrentVideoId(), Date.now(), false);
    }

    /**
     * Switches the "In this video" panel from the transcript tab to the chapters tab.
     * Re-checks itself until the chapters panel is open: clicking the chapters tab before the transcript
     * segments are rendered cancels the transcript loading, and the loading time varies.
     *
     * @param {number} switchId
     * @param {string|null} videoId
     * @param {number} startTime
     * @param {boolean} isTranscriptLoaded
     */
    function switchToChaptersTab(switchId, videoId, startTime, isTranscriptLoaded) {
        if (switchId !== chaptersTabSwitchId || videoId !== getCurrentVideoId()) {
            return;
        }

        if (Date.now() - startTime > chaptersTabSwitchTimeoutMilliseconds) {
            console.error('AF Tweaker for YouTube: switchToChaptersTab: timeout.');

            return;
        }

        updateRenderedVideos();

        // the segments left from the previous video do not count: a click on the chapters tab would cancel the loading
        const isTranscriptLoadedNow = isTranscriptLoaded || (isTranscriptShown() && isRenderedForCurrentVideo(renderedVideos.transcript));

        if (isTranscriptLoadedNow) {
            if (isChaptersPanelShown()) {
                return;
            }

            const chaptersTab = getChaptersTab();

            if (chaptersTab) {
                chaptersTab.click();
            } else if (!getCurrentVideoChapters().length) {
                // the panel has no tabs when the video has no chapters
                return;
            }
        }

        setTimeout(() => {
            switchToChaptersTab(switchId, videoId, startTime, isTranscriptLoadedNow);
        }, chaptersTabSwitchCheckIntervalMilliseconds);
    }

    /**
     * @returns {boolean}
     */
    function isTranscriptShown() {
        const segment = document.querySelector('ytd-engagement-panel-section-list-renderer[visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED] :is(ytd-transcript-segment-renderer, transcript-segment-view-model)');

        return !!segment;
    }

    /**
     * @returns {boolean}
     */
    function isChaptersPanelShown() {
        const panel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id=engagement-panel-macro-markers-description-chapters][visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED]');

        return !!panel;
    }

    /**
     * @returns {HTMLElement|null}
     */
    function getChaptersTab() {
        const tabs = document.querySelectorAll('ytd-engagement-panel-section-list-renderer[visibility=ENGAGEMENT_PANEL_VISIBILITY_EXPANDED] #header #subheader button[role=tab]');

        // the tabs are "Chapters" and "Transcript", in this order; their labels are localized
        return tabs.length > 1 ? tabs[0] : null;
    }

    /**
     * @returns {string|null} the id of the video in the page URL: the "v" query param, or the id in the path of "/live/<id>"
     */
    function getUrlVideoId() {
        const url = new URL(window.location.href);

        return url.searchParams.get('v') || url.pathname.match(/^\/live\/([^/]+)/)?.[1] || null;
    }

    /**
     * After navigation to another video, the URL changes at once, but the watch page shows the previous video
     * (its title, channel and description with the "Show transcript" button) for a while: up to the end of an ad.
     *
     * @returns {string|null} the id of the video that the watch page shows; the URL's video while the page has no id yet
     */
    function getShownVideoId() {
        return document.querySelector('ytd-watch-metadata')?.getAttribute('video-id') || getUrlVideoId();
    }

    /**
     * @returns {string|null} the URL's video or, if the URL has no video id (for example, "/clip/<id>"), the shown video
     */
    function getCurrentVideoId() {
        return getUrlVideoId() || getShownVideoId();
    }

    /**
     * @returns {boolean} true if the watch page shows the current video, see getShownVideoId
     */
    function isCurrentVideoShown() {
        return getShownVideoId() === getCurrentVideoId();
    }

    /**
     * @returns {{isChapter: boolean, chapterId?: number, time: string, timeSecond: number, text: string}[]|null}
     * null if the transcript is not loaded or is left from the previous video
     */
    function getTranscript() {
        updateRenderedVideos();

        const transcriptObjects = transcriptParser();

        if (!transcriptObjects.length) {
            alert('Transcript not found. Maybe you should load the transcript first.');

            return null;
        }

        if (!isRenderedForCurrentVideo(renderedVideos.transcript)) {
            alert('The loaded transcript is of the previous video. Load the transcript of this video first.');

            return null;
        }

        return joinData(transcriptObjects, getCurrentVideoChapters());
    }

    /**
     * Remembers the video that the page shows when the rendered elements change:
     * after navigation to another video, YouTube keeps the previous video's transcript segments and chapters for a few seconds.
     *
     * @param {{mark: string, videoId: string|null}} renderedVideo
     * @param {ArrayLike<Element>} elements
     */
    function updateRenderedVideo(renderedVideo, elements) {
        // the first and the last elements tell one list from another; YouTube sometimes renders a transcript twice,
        // so the count of elements is not used
        const mark = elements.length ? elements[0].textContent + '\n' + elements[elements.length - 1].textContent : '';

        if (mark !== renderedVideo.mark) {
            renderedVideo.mark = mark;
            renderedVideo.videoId = getShownVideoId();
        }
    }

    function updateRenderedVideos() {
        updateRenderedVideo(renderedVideos.transcript, getTranscriptSegments().elements);
        updateRenderedVideo(renderedVideos.chapters, getChapterElements());
    }

    /**
     * @param {{mark: string, videoId: string|null}} renderedVideo
     * @returns {boolean} true if the elements appeared while the page showed the current video, and the page still shows it
     */
    function isRenderedForCurrentVideo(renderedVideo) {
        return renderedVideo.videoId === getCurrentVideoId() && isCurrentVideoShown();
    }

    function watchRenderedVideos() {
        updateRenderedVideos();

        setTimeout(() => {
            watchRenderedVideos();
        }, renderedVideosCheckIntervalMilliseconds);
    }

    /**
     * Finds the rendered transcript segments in one of YouTube's two markups: the older one first, in the transcript panel;
     * then the newer one, in the expanded panel that has such segments, or else in the first one
     * (a transcript panel stays hidden while the chapters panel is open).
     *
     * @returns {{elements: ArrayLike<Element>, timeSelector: string, textSelector: string}}
     */
    function getTranscriptSegments() {
        const legacyPanel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id=engagement-panel-searchable-transcript]');
        const legacySegments = legacyPanel?.querySelectorAll('div#segments-container ytd-transcript-segment-renderer') ?? [];

        if (legacySegments.length) {
            return {elements: legacySegments, timeSelector: '.segment-timestamp', textSelector: 'yt-formatted-string'};
        }

        const segmentSelector = 'transcript-segment-view-model';
        const panels = [...document.querySelectorAll('ytd-engagement-panel-section-list-renderer')];
        const modernPanel = panels.find(panel => panel.getAttribute('visibility') === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED' && panel.querySelector(segmentSelector))
            || panels.find(panel => panel.querySelector(segmentSelector));

        return {
            elements: modernPanel?.querySelectorAll(segmentSelector) ?? [],
            timeSelector: '.ytwTranscriptSegmentViewModelTimestamp',
            textSelector: '[role=text]',
        };
    }

    /**
     * @returns {{time: string, text: string}[]} An array of transcript segments with their timestamp label and text.
     */
    function transcriptParser() {
        const {elements, timeSelector, textSelector} = getTranscriptSegments();

        return parseSegments(elements, timeSelector, textSelector);
    }

    /**
     * @param {ArrayLike<Element>} segments
     * @param {string} timeSelector
     * @param {string} textSelector
     * @returns {{time: string, text: string}[]}
     */
    function parseSegments(segments, timeSelector, textSelector) {
        const result = [];

        for (const segment of segments) {
            const time = segment.querySelector(timeSelector)?.innerText.trim();
            const text = segment.querySelector(textSelector)?.innerText.trim();

            // a segment without a time or a text, or with a time in another format, is skipped instead of failing the whole export
            if (isTime(time) && text) {
                result.push({time, text});
            }
        }

        return result;
    }

    /**
     * @param {string|undefined} value
     * @returns {boolean} true if the value is a time like "1:05" or "1:02:03"
     */
    function isTime(value) {
        return /^\d+(:\d+){1,2}$/.test(value ?? '');
    }


    /**
     * Merges consecutive transcript segments into chunks of about timestampIntervalSec seconds.
     *
     * @param {{time: string, text: string}[]} transcript
     * @param {number} timestampIntervalSec
     * @returns {{time: string, text: string}[]}
     */
    function zipTranscript(transcript, timestampIntervalSec = 15) {
        const result = [];

        let lastTimestamp = timeStringToSecondNumber(transcript[0]?.time);
        let lastTime = '';
        let textChunk = ''

        transcript.forEach(item => {
            const timestamp = timeStringToSecondNumber(item.time);
            textChunk += item.text + ' ';

            if (!lastTime) {
                lastTime = item.time;
            }

            if (timestamp > lastTimestamp + timestampIntervalSec) {
                result.push({
                    time: lastTime,
                    text: textChunk
                });

                lastTimestamp = timestamp;
                lastTime = '';
                textChunk = '';
            }
        })

        if (textChunk) {
            result.push({
                time: lastTime,
                text: textChunk
            });
        }

        return result;
    }

    /**
     * @returns {ArrayLike<Element>} the rendered chapters
     */
    function getChapterElements() {
        const container = document.querySelector('ytd-macro-markers-list-renderer[panel-target-id=engagement-panel-macro-markers-description-chapters]');

        return container?.querySelectorAll('ytd-macro-markers-list-item-renderer') ?? [];
    }

    /**
     * @returns {{time: string, text: string}[]}
     */
    function chaptersParser() {
        const result = [];

        for (const chapter of getChapterElements()) {
            // [id=details] matches like #details; jsdom (tests) fails "#details <descendant>" on ids repeated in every chapter
            const text = chapter.querySelector("div[id=details] [title]:not([hidden])")?.innerText.trim();
            const time = chapter.querySelector("div#details div#time")?.innerText.trim();

            // a chapter without a time cannot be placed in the transcript
            if (isTime(time)) {
                result.push({text: text || time, time});
            }
        }

        return result;
    }

    /**
     * Call updateRenderedVideos first.
     *
     * @returns {{time: string, text: string}[]} the chapters of the current video; a chapters list left from the previous
     * video is not used, since the current video may have no chapters
     */
    function getCurrentVideoChapters() {
        return isRenderedForCurrentVideo(renderedVideos.chapters) ? chaptersParser() : [];
    }

    /**
     * @param {{isChapter: boolean, chapterId?: number, time: string, timeSecond: number, text: string}[]} data
     * @returns {string}
     */
    function makeFormatedText(data) {
        const title = getVideoTitle();
        const videoUrl = getVideoUrl().toString();

        let result = '# ' + title + '\n\n';

        result += '[' + videoUrl + '](' + videoUrl + ")\n\n";

        data.forEach(item => {
            let text = '';

            if (item.isChapter) {
                text = '## ' + item.text + '\n\n';
            } else {
                text = `[${item.time}](${getVideoTimeUrl(item.timeSecond)})` + '\n\n'
                    + item.text + '\n\n';
            }

            result += text;
        })

        return result;
    }

    function saveTxtToFile(content, fileName) {
        const contentType = 'text/plain';
        const link = document.createElement('a');
        const file = new Blob([content], {type: contentType});
        const url = URL.createObjectURL(file);

        link.href = url;
        link.download = fileName;
        link.click();

        // the file stays in memory until its URL is revoked, and a YouTube tab lives long
        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, downloadUrlLifetimeMilliseconds);
    }

    /**
     * @param {string} value
     * @returns {string}
     */
    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        }[char]));
    }

    /**
     * @param {{isChapter: boolean, chapterId?: number, time: string, timeSecond: number, text: string}[]} data
     * @returns {string}
     */
    function makeHtml(data) {
        const videoUrl = escapeHtml(getVideoUrl().toString());
        const title = escapeHtml(getVideoTitle() + ' - YouTube');

        let html = `<!doctype html>
        <html><head> <meta charset="UTF-8">

        <meta name="viewport" content="width=device-width">

        <title> ${title} </title>
        <style>

        body {
            margin: auto;
            max-width: 600px;
            font-family: "Segoe UI", roboto, verdana, sans-serif;
            background-color: hsl(0 0% 90%);
        }

        p {
            margin: 8px 0;
        }

        .time {
            color: #888;
            font-size: small;
        }

        .text {
            font-size: large;
        }

        </style>

        </head><body class="af-tweaker-for-youtube">`;

        html += `<h1> <a href="${videoUrl}" target="_blank"> ${title} </a> </h1>`;

        // page navigation

        const chapters = data.filter(item => item.isChapter);

        const chapterIdPrefix = 'chapter-';

        if (chapters.length > 0) {
            html += `<ol class="page-navigation">`;
            chapters.forEach((chapter) => {
                html += `<li> <a href="#${chapterIdPrefix + chapter.chapterId}"> ${escapeHtml(chapter.time + ': ' + chapter.text)}</a> </li>`
            })

            html += `</ol>`;
        }

        // main part
        data.forEach((item) => {
            if (item.isChapter) {
                html += `<h2 id="${chapterIdPrefix + item.chapterId}"> <a href="${escapeHtml(getVideoTimeUrl(item.timeSecond))}" target="_blank"> ${escapeHtml(item.text)} </a></h2>`;
            } else {
                html += `<p class="time"> <a href="${escapeHtml(getVideoTimeUrl(item.timeSecond))}" target="_blank"> [${escapeHtml(item.time)}] </a></p>`;
                html += `<p class="text">${escapeHtml(item.text)}</p>`;
            }
        })

        html += `</body></html>`;

        return html;
    }

    function openHtmlWithBlob(html) {
        const blob = new Blob([html], {type: 'text/html'});
        const url = URL.createObjectURL(blob);

        // the URL is not revoked after the page loads, so the opened tab can be reloaded;
        // the browser releases it when this YouTube tab is closed or reloaded
        if (!window.open(url, '_blank')) {
            console.warn('Popup blocked');
            URL.revokeObjectURL(url);
        }
    }

    /**
     * Splits the transcript segments by chapters and merges the segments of each chapter into chunks,
     * so a chunk never spans two chapters and each chapter heading goes right before its first segment.
     *
     * @param {{time: string, text: string}[]} transcript
     * @param {{time: string, text: string}[]} chapters
     * @returns {{isChapter: boolean, chapterId?: number, time: string, timeSecond: number, text: string}[]}
     */
    function joinData(transcript, chapters) {
        const result = [];

        let segmentIndex = 0;

        /**
         * @param {number} endSecond
         */
        const pushChunksBefore = (endSecond) => {
            const segments = [];

            while (segmentIndex < transcript.length && timeStringToSecondNumber(transcript[segmentIndex].time) < endSecond) {
                segments.push(transcript[segmentIndex]);
                segmentIndex++;
            }

            zipTranscript(segments).forEach(chunk => {
                result.push({
                    isChapter: false,
                    time: chunk.time,
                    timeSecond: timeStringToSecondNumber(chunk.time),
                    text: chunk.text,
                });
            });
        };

        const chapterSeconds = chapters.map(chapter => timeStringToSecondNumber(chapter.time));

        // segments before the first chapter
        pushChunksBefore(chapterSeconds[0] ?? Infinity);

        chapters.forEach((chapter, index) => {
            result.push({
                isChapter: true,
                chapterId: index + 1,
                time: chapter.time,
                timeSecond: chapterSeconds[index],
                text: chapter.text,
            });

            pushChunksBefore(chapterSeconds[index + 1] ?? Infinity);
        });

        return result;
    }

    /**
     * @param {string} time
     * @returns {number}
     */
    function timeStringToSecondNumber(time) {
        if (!time) {
            return 0;
        }

        const times = time.split(':').map(x => +x);

        return (times.at(-3) || 0) * 60 * 60 + (times.at(-2) || 0) * 60 + times.at(-1); // hours / minutes / seconds
    }

    function addStyles() {
        const transcriptFontSizeLSKey = 'transcriptFontSizeYtExt';
        // the font size comes from the settings, so it has a style element of its own: it cannot break the other rules
        const fontSizeStyle = document.createElement('style');
        const buttonsStyle = document.createElement('style');

        const setFontSizeStyle = (fontSize) => {
            // a value that is not a font size (for example, "20px} body {...") would inject other CSS rules
            const transcriptFontSize = isFontSize(fontSize) ? fontSize : defaultTranscriptFontSize;

            fontSizeStyle.textContent = `
            ytd-transcript-segment-renderer yt-formatted-string {
                font-size: ${transcriptFontSize} !important;
                line-height: 1.2;
            }
            `;
        };

        buttonsStyle.textContent = `
            .${activeButtonClass} {
                background-color: hsl(100 16% 45% / 0.47);
            }
            `;

        setFontSizeStyle(defaultTranscriptFontSize);
        document.head.append(fontSizeStyle, buttonsStyle);

        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get([transcriptFontSizeLSKey], (result) => {
                if (result && result[transcriptFontSizeLSKey]) {
                    setFontSizeStyle(result[transcriptFontSizeLSKey]);
                }
            });

            if (chrome.storage.onChanged) {
                chrome.storage.onChanged.addListener((changes, areaName) => {
                    if (areaName === 'local' && changes[transcriptFontSizeLSKey]) {
                        setFontSizeStyle(changes[transcriptFontSizeLSKey].newValue);
                    }
                });
            }
        }
    }

    /**
     * @param {unknown} value
     * @returns {boolean} true if the value is a valid CSS font size, for example "20px" or "1.5rem"
     */
    function isFontSize(value) {
        return typeof value === 'string' && CSS.supports('font-size', value);
    }

    /**
     * Used by the copy URL button and as the video link in the export.
     *
     * @returns {URL} the current page URL that keeps nothing but the video id: the "v" query param
     * (or the path, for example "/live/<id>"); the hash is dropped too, since it can hold a time ("#t=20")
     */
    function getVideoUrl() {
        const url = new URL(window.location.href);
        const videoId = url.searchParams.get('v');

        url.search = '';
        url.hash = '';

        if (videoId) {
            url.searchParams.set('v', videoId);
        }

        return url;
    }

    /**
     * @param {number} second
     * @returns {string} the video URL (see getVideoUrl) that starts playback at this second
     */
    function getVideoTimeUrl(second) {
        const url = getVideoUrl();

        url.searchParams.set('t', second + 's');

        return url.toString();
    }

    /**
     * @returns {HTMLAnchorElement|null} the channel link in the video header; null while the page still shows
     * the previous video (see getShownVideoId), since the link is of the previous video's channel then
     */
    function getChannelLinkElement() {
        if (!isCurrentVideoShown()) {
            return null;
        }

        return document.querySelector('ytd-watch-metadata ytd-channel-name a');
    }

    /**
     * @returns {string|undefined}
     */
    function getCurrentChannelName() {
        return getChannelLinkElement()?.textContent.trim() || undefined;
    }

    /**
     * @returns {string|undefined} the channel link path, "/@handle" or "/channel/<id>"; unlike the name, it is unique
     */
    function getCurrentChannelPath() {
        return getChannelLinkElement()?.pathname || undefined;
    }

    /**
     * Moves the speeds saved under the key of versions up to 8.3.0 to the current key.
     * Speeds already saved under the current key are newer, so they are kept, and the old ones are only removed.
     *
     * @returns {void}
     */
    function migrateSpeedLSData() {
        try {
            const legacyData = localStorage.getItem(legacyChannelSpeedLSKey);

            if (legacyData === null) {
                return;
            }

            if (localStorage.getItem(channelSpeedLSKey) === null) {
                localStorage.setItem(channelSpeedLSKey, legacyData);
            }

            // only after a successful save, so that a failed migration is repeated on the next start
            localStorage.removeItem(legacyChannelSpeedLSKey);
        } catch (error) {
            // no access to localStorage or no space left
            console.error('AF Tweaker for YouTube: migrateSpeedLSData:', error);
        }
    }

    /**
     * Entries with channelName instead of channelPath were saved by earlier versions.
     *
     * @returns {{channelPath?: string, channelName?: string, speed: number}[]}
     */
    function getSpeedLSDate() {
        let data;

        try {
            data = JSON.parse(localStorage.getItem(channelSpeedLSKey));
        } catch {
            // unreadable data, or no access to localStorage (for example, when the site data is blocked)
            return [];
        }

        if (!Array.isArray(data)) {
            return [];
        }

        // only the speeds of the buttons: the player throws on some values (for example, 100)
        return data.filter(item => (!!item?.channelPath || !!item?.channelName) && speeds.includes(item?.speed))
    }

    /**
     * @param {{channelPath?: string, channelName?: string, speed: number}} item
     * @param {string|undefined} channelPath
     * @param {string|undefined} channelName
     * @returns {boolean}
     */
    function isSpeedItemOfChannel(item, channelPath, channelName) {
        if (item.channelPath) {
            return item.channelPath === channelPath;
        }

        return !!channelName && item.channelName === channelName;
    }

    /**
     * @param {number} speed
     */
    function saveSpeedForCurrentChannel(speed) {
        const currentChannelPath = getCurrentChannelPath();

        if (!currentChannelPath || !speed) {
            return;
        }

        const currentChannelName = getCurrentChannelName();
        const currentSpeedData = getSpeedLSDate();

        const maxDataLength = 50;

        const speedData = currentSpeedData
            .filter(item => !isSpeedItemOfChannel(item, currentChannelPath, currentChannelName))
            .slice(0, maxDataLength - 1);

        const newSpeedData = [ { channelPath: currentChannelPath, speed }, ...speedData];

        try {
            localStorage.setItem(channelSpeedLSKey, JSON.stringify(newSpeedData));
        } catch (error) {
            // no access to localStorage or no space left: the speed still applies, it is only not remembered
            console.error('AF Tweaker for YouTube: saveSpeedForCurrentChannel:', error);
        }
    }

    /**
     * @returns {void}
     */
    function restoreSpeedForCurrentChannel() {
        const currentChannelPath = getCurrentChannelPath();

        if (!currentChannelPath) {
            return;
        }

        const currentChannelName = getCurrentChannelName();
        const currentSpeedData = getSpeedLSDate();

        // an entry by path comes first; an entry by name is a fallback for data saved by earlier versions
        const speedData = currentSpeedData.find(item => item.channelPath === currentChannelPath)
            || currentSpeedData.find(item => isSpeedItemOfChannel(item, currentChannelPath, currentChannelName));

        youtubePlayerSpeed = speedData?.speed || 1;
        setActiveSpeedButtonClass(youtubePlayerSpeed);
    }

    /**
     * @param {number} value
     */
    function setSpeed(value) {
        youtubePlayerSpeed = value;
        setActiveSpeedButtonClass(value);
        chosenSpeed = {videoId: getCurrentVideoId(), speed: value};
        saveChosenSpeed();

        // at once, without waiting for the next check; a live stream gets the speed only here, see autoResetSpeed
        try {
            setSpeedForVideoElement(value);
        } catch (error) {
            console.error('AF Tweaker for YouTube: setSpeed:', error);
        }
    }

    /**
     * Saves the speed chosen with a button for the channel of the video it was chosen on.
     * Right after navigation the channel is not known yet (see getChannelLinkElement), so the speed waits until it is.
     */
    function saveChosenSpeed() {
        if (!chosenSpeed || !getCurrentChannelPath()) {
            return;
        }

        if (chosenSpeed.videoId === getCurrentVideoId()) {
            saveSpeedForCurrentChannel(chosenSpeed.speed);
        }

        chosenSpeed = null;
    }

    /**
     * @returns {void}
     */
    function autoResetSpeed() {
        // an error must not stop the check for good, so the next check is scheduled in any case
        try {
            const currentChannelPath = getCurrentChannelPath();

            if (currentChannelPath !== lastChannelPath) {
                lastChannelPath = currentChannelPath;
                saveChosenSpeed();
                restoreSpeedForCurrentChannel();
            }

            // a live stream cannot play faster than it is broadcast, so YouTube's own speed control is left to work there
            if (!isLiveStreamPlaying()) {
                setSpeedForVideoElement(youtubePlayerSpeed);
            }
        } catch (error) {
            console.error('AF Tweaker for YouTube: autoResetSpeed:', error);
        }

        setTimeout(() => {
            autoResetSpeed();
        }, speedCheckIntervalMilliseconds)
    }

    /**
     * @param {number} speed
     * @returns {HTMLElement|null}
     */
    function getSpeedButtonElement(speed) {
        switch (speed) {
            case 1:
                return document.getElementById(singleSpeedButtonId);
            case 1.5:
                return document.getElementById(speed15ButtonId);
            case 2:
                return document.getElementById(doubleSpeedButtonId);
            default:
                console.error("getSpeedButtonElement: Invalid speed value");
                return null;
        }
    }

    /**
     * @returns {(HTMLElement)[]}
     */
    function getAllSpeedButtonElements() {
        return speeds.map(speed => getSpeedButtonElement(speed)).filter(btn => btn);
    }

    /**
     * @param {number} speed
     */
    function setActiveSpeedButtonClass(speed) {
        getAllSpeedButtonElements().forEach(btn => btn?.classList.remove(activeButtonClass));

        getSpeedButtonElement(speed)?.classList.add(activeButtonClass);
    }

    /**
     * @returns {void}
     */
    function restoreActiveSpeedButtonClass() {
        setActiveSpeedButtonClass(youtubePlayerSpeed);
    }

    addStyles();
    migrateSpeedLSData();
    lastChannelPath = getCurrentChannelPath();
    restoreSpeedForCurrentChannel();
    autoResetSpeed();
    watchRenderedVideos();
    // YouTube fires it right before the page switches to another video: what is rendered until then is the previous video's
    document.addEventListener('yt-page-data-updated', () => {
        updateRenderedVideos();
    });
}

