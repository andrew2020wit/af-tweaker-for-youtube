// A simplified YouTube watch page: only the elements and attributes main.js reads,
// with the same tag names, ids and attributes as the live page.
// Keep it in sync with the live DOM when YouTube changes its markup.

export const transcriptPanelTargetId = 'engagement-panel-searchable-transcript';
export const modernTranscriptPanelTargetId = 'PAmodern_transcript_view';
export const chaptersPanelTargetId = 'engagement-panel-macro-markers-description-chapters';

const expandedVisibility = 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED';
const hiddenVisibility = 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN';

/**
 * @param {string} tagName
 * @param {Record<string, string>} [attributes]
 * @param {(Node|string)[]} [children] strings become text nodes, so test data is never parsed as HTML
 * @returns {HTMLElement}
 */
export function createElement(tagName, attributes = {}, children = []) {
    const element = document.createElement(tagName);

    for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, value);
    }

    element.append(...children);

    return element;
}

/**
 * @param {number} seconds
 * @returns {string} YouTube's time label: "m:ss" or "h:mm:ss"
 */
export function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);
    const restSeconds = String(seconds % 60).padStart(2, '0');

    if (hours) {
        return `${hours}:${String(minutes).padStart(2, '0')}:${restSeconds}`;
    }

    return `${minutes}:${restSeconds}`;
}

/**
 * @param {number[]} seconds
 * @returns {{time: string, text: string}[]} segments with the text "s<second>", e.g. "s12"
 */
export function createSegments(seconds) {
    return seconds.map(second => ({ time: formatTime(second), text: `s${second}` }));
}

/**
 * @typedef {object} WatchPageOptions
 * @property {string} [videoId]
 * @property {string} [query] URL query after the video id, e.g. "&t=42s"
 * @property {string} [title]
 * @property {{name: string, path: string}|null} [channel] null renders no channel link
 * @property {string} [collaborationName] a video of several channels: their names, like "First and Second", replace the channel link
 * @property {{time: string, text: string}[]} [segments] the transcript YouTube renders after "Show transcript"
 * @property {{time: string, title: string}[]} [chapters] a video with chapters gets the "In this video" panel with tabs
 * @property {'legacy'|'modern'} [transcriptMarkup] YouTube renders the modern markup (December 2026); the legacy one was used before
 * @property {boolean} [isTranscriptShown] render the transcript as already loaded and shown
 * @property {number} [transcriptLoadMilliseconds] delay from "Show transcript" to rendered segments; Infinity never loads
 * @property {boolean} [hasShowTranscriptButton]
 * @property {boolean} [hasVideo]
 * @property {boolean} [isLive] the main player plays a live stream
 */

/**
 * @typedef {object} ShownVideo
 * @property {string} videoId
 * @property {string} [title]
 * @property {{name: string, path: string}} [channel]
 * @property {string} [collaborationName]
 * @property {{time: string, text: string}[]} [segments] the transcript "Show transcript" loads from now on
 * @property {{time: string, title: string}[]} [chapters] the new chapters list; needs a page rendered with chapters
 */

/**
 * Renders the watch page and imitates YouTube's transcript panel behavior:
 * "Show transcript" expands the transcript panel and renders the segments after a delay,
 * the "Chapters" / "Transcript" tabs switch between the transcript and the chapters panels,
 * and clicking "Chapters" while the transcript is loading cancels the loading, like YouTube does.
 *
 * With the modern markup, a video with chapters has one "In this video" panel for both tabs: "Chapters" removes
 * the transcript segments from the page and gives the panel the target-id of the chapters panel, which it keeps after
 * a return to "Transcript". With the legacy markup, each tab is a panel of its own, and the segments stay in the hidden one.
 *
 * @param {WatchPageOptions} [options]
 */
export function renderWatchPage(options = {}) {
    const {
        videoId = 'video-id',
        query = '',
        title = 'Test video',
        collaborationName = '',
        channel = collaborationName ? null : { name: 'Test channel', path: '/@test-channel' },
        segments = createSegments([0, 4, 8]),
        chapters = [],
        transcriptMarkup = 'modern',
        isTranscriptShown = false,
        transcriptLoadMilliseconds = 0,
        hasShowTranscriptButton = true,
        hasVideo = true,
        isLive = false,
    } = options;

    const hasChapters = chapters.length > 0;
    const hasSharedPanel = hasChapters && transcriptMarkup === 'modern';
    /** @type {string[]} what happened on the page, in order: user-visible YouTube actions */
    const events = [];

    history.replaceState(null, '', `/watch?v=${videoId}${query}`);
    document.title = `${title} - YouTube`;

    const video = hasVideo ? createElement('video') : null;
    const liveTimeDisplay = isLive ? createElement('div', { class: 'ytp-time-display notranslate ytp-live' }) : null;
    const titleText = createElement('yt-formatted-string', {}, [title]);
    const titleElement = createElement('div', { id: 'title' }, [createElement('h1', {}, [titleText])]);
    const channelLink = createElement('a', { href: channel?.path ?? '' }, [channel?.name ?? '']);
    const channelName = createElement('ytd-channel-name', {}, channel ? [channelLink] : []);
    // empty for a video of one channel
    const collaborationText = createElement('yt-attributed-string', { id: 'attributed-channel-name' }, [collaborationName]);
    // video-id is the video the header shows; after navigation it changes later than the URL
    const watchMetadata = createElement('ytd-watch-metadata', { 'video-id': videoId }, [
        titleElement,
        createElement('div', { id: 'owner' }, [collaborationText, channelName]),
    ]);

    const showTranscriptButton = createElement('button', { 'aria-label': 'Show transcript' }, ['Show transcript']);
    const description = createElement('div', { id: 'description' }, hasShowTranscriptButton ? [
        createElement('ytd-video-description-transcript-section-renderer', {}, [
            createElement('div', { id: 'button-container', class: 'style-scope ytd-video-description-transcript-section-renderer' }, [showTranscriptButton]),
        ]),
    ] : []);

    const transcriptContent = createElement('div', { id: 'content' });
    const transcriptPanel = createPanel(
        transcriptMarkup === 'legacy' ? transcriptPanelTargetId : modernTranscriptPanelTargetId,
        hasChapters ? createTabs('Transcript') : [],
        transcriptContent,
    );

    if (hasSharedPanel) {
        transcriptPanel.removeAttribute('target-id');
    }

    let chaptersList = createChaptersList(chapters, videoId);
    const chaptersPanel = hasChapters ? createPanel(chaptersPanelTargetId, hasSharedPanel ? [] : createTabs('Chapters'), chaptersList) : null;
    const panels = [transcriptPanel, chaptersPanel].filter(panel => panel);

    document.body.append(createElement('ytd-app', {}, [
        createElement('ytd-watch-flexy', {}, [
            createElement('div', { id: 'player' }, [createElement('div', { id: 'movie_player' }, [video, liveTimeDisplay].filter(element => element))]),
            watchMetadata,
            description,
            createElement('div', { id: 'panels' }, panels),
        ]),
    ]));

    let segmentsToLoad = segments;
    let isTranscriptLoaded = false;
    let loadTimer = null;

    const showPanel = (panelToShow) => {
        for (const panel of panels) {
            panel.setAttribute('visibility', panel === panelToShow ? expandedVisibility : hiddenVisibility);
        }
    };

    /**
     * @param {'Chapters'|'Transcript'} selectedLabel
     */
    const selectSharedPanelTab = (selectedLabel) => {
        for (const tab of transcriptPanel.querySelectorAll('button[role=tab]')) {
            tab.setAttribute('aria-selected', String(tab.getAttribute('aria-label') === selectedLabel));
        }
    };

    const showTranscript = () => {
        if (hasSharedPanel) {
            selectSharedPanelTab('Transcript');

            if (!isTranscriptLoaded) {
                transcriptContent.replaceChildren();
            }
        }

        showPanel(transcriptPanel);
        startLoading();
    };

    const showChapters = () => {
        if (!hasSharedPanel) {
            showPanel(chaptersPanel);

            return;
        }

        selectSharedPanelTab('Chapters');
        transcriptPanel.setAttribute('target-id', chaptersPanelTargetId);
        transcriptContent.replaceChildren(...chaptersList.cloneNode(true).childNodes);
        isTranscriptLoaded = false;
    };

    /**
     * The first step of YouTube's single-page navigation: the URL changes at once, but the page keeps showing
     * the previous video (its title, channel and description) for a while, up to the end of an ad.
     *
     * @param {string} nextVideoId
     */
    const changeUrl = (nextVideoId) => {
        history.replaceState(null, '', `/watch?v=${nextVideoId}`);
    };

    /**
     * The second step of the navigation: YouTube fires yt-page-data-updated, then the page shows the video.
     * The rendered transcript stays: YouTube keeps the previous video's transcript for a few seconds.
     *
     * @param {ShownVideo} shownVideo
     */
    const showVideo = (shownVideo) => {
        const {
            videoId: shownVideoId,
            title: shownTitle,
            channel: shownChannel,
            collaborationName: shownCollaborationName,
            segments: shownSegments,
            chapters: shownChapters,
        } = shownVideo;

        document.dispatchEvent(new Event('yt-page-data-updated'));
        watchMetadata.setAttribute('video-id', shownVideoId);

        if (shownTitle) {
            titleText.textContent = shownTitle;
            document.title = `${shownTitle} - YouTube`;
        }

        if (shownChannel) {
            channelLink.setAttribute('href', shownChannel.path);
            channelLink.textContent = shownChannel.name;
            channelName.replaceChildren(channelLink);
            collaborationText.textContent = '';
        }

        if (shownCollaborationName) {
            channelName.replaceChildren();
            collaborationText.textContent = shownCollaborationName;
        }

        if (hasSharedPanel) {
            showPanel(null);
        }

        if (shownSegments) {
            segmentsToLoad = shownSegments;
            isTranscriptLoaded = false;
        }

        if (shownChapters && chaptersPanel) {
            const nextChaptersList = createChaptersList(shownChapters, shownVideoId);

            chaptersList.replaceWith(nextChaptersList);
            chaptersList = nextChaptersList;
        }
    };

    const renderSegments = (segmentsToRender = segmentsToLoad) => {
        isTranscriptLoaded = true;
        transcriptContent.replaceChildren(transcriptMarkup === 'legacy'
            ? createElement('div', { id: 'segments-container' }, segmentsToRender.map(createLegacySegment))
            : createElement('div', { class: 'segments' }, segmentsToRender.map(createModernSegment)));
    };

    const startLoading = () => {
        if (isTranscriptLoaded || loadTimer !== null || !Number.isFinite(transcriptLoadMilliseconds)) {
            return;
        }

        loadTimer = setTimeout(() => {
            loadTimer = null;
            renderSegments();
            events.push('transcript-loaded');
        }, transcriptLoadMilliseconds);
    };

    showTranscriptButton.addEventListener('click', () => {
        events.push('show-transcript');
        showTranscript();
    });

    for (const tab of document.querySelectorAll('button[role=tab]')) {
        tab.addEventListener('click', () => {
            const label = tab.getAttribute('aria-label');

            events.push(`tab:${label}`);

            if (label === 'Chapters') {
                if (loadTimer !== null) {
                    clearTimeout(loadTimer);
                    loadTimer = null;
                    events.push('transcript-load-cancelled');
                }

                showChapters();
            } else {
                showTranscript();
            }
        });
    }

    if (isTranscriptShown) {
        renderSegments();
        showPanel(transcriptPanel);
    }

    return {
        events,
        video,
        titleElement,
        transcriptPanel,
        chaptersPanel,
        showTranscriptButton,
        /**
         * @returns {string|null} the selected tab of the expanded panel; "Transcript" for a panel without tabs
         */
        getOpenTabLabel() {
            const expandedPanel = panels.find(panel => panel.getAttribute('visibility') === expandedVisibility);

            if (!expandedPanel) {
                return null;
            }

            return expandedPanel.querySelector('button[role=tab][aria-selected=true]')?.getAttribute('aria-label') ?? 'Transcript';
        },
        /**
         * The user clicks a tab of the expanded panel.
         *
         * @param {'Chapters'|'Transcript'} label
         */
        clickTab(label) {
            const expandedPanel = panels.find(panel => panel.getAttribute('visibility') === expandedVisibility);

            expandedPanel.querySelector(`button[role=tab][aria-label=${label}]`).click();
        },
        changeUrl,
        showVideo,
        /**
         * YouTube's single-page navigation without a delay between its steps: changeUrl, then showVideo.
         *
         * @param {ShownVideo} shownVideo
         */
        navigate(shownVideo) {
            changeUrl(shownVideo.videoId);
            showVideo(shownVideo);
        },
        /**
         * YouTube renders another transcript in the same panel, for example the transcript of the video after navigation.
         *
         * @param {{time: string, text: string}[]} nextSegments
         */
        replaceTranscript(nextSegments) {
            renderSegments(nextSegments);
        },
    };
}

/**
 * @param {string} targetId
 * @param {HTMLElement[]} tabs
 * @param {HTMLElement} content
 * @returns {HTMLElement}
 */
function createPanel(targetId, tabs, content) {
    return createElement('ytd-engagement-panel-section-list-renderer', { 'target-id': targetId, visibility: hiddenVisibility }, [
        createElement('div', { id: 'header' }, [
            createElement('ytd-engagement-panel-title-header-renderer', {}, [createElement('div', { id: 'subheader' }, tabs)]),
        ]),
        content,
    ]);
}

/**
 * @param {'Chapters'|'Transcript'} selectedLabel
 * @returns {HTMLElement[]} the tabs in YouTube's order: chapters first
 */
function createTabs(selectedLabel) {
    return ['Chapters', 'Transcript'].map(label => createElement('button', {
        role: 'tab',
        'aria-label': label,
        'aria-selected': String(label === selectedLabel),
    }, [label]));
}

/**
 * @param {{time: string, title: string}[]} chapters
 * @param {string} videoId
 * @returns {HTMLElement}
 */
function createChaptersList(chapters, videoId) {
    return createElement('div', { id: 'content' }, [
        createElement('ytd-macro-markers-list-renderer', { 'panel-target-id': chaptersPanelTargetId }, chapters.map(chapter => {
            const second = chapter.time.split(/[:.]/).reduce((total, part) => total * 60 + Number(part), 0);

            return createElement('ytd-macro-markers-list-item-renderer', {}, [
                createElement('a', { id: 'endpoint', href: `/watch?v=${videoId}&t=${second}s` }, [
                    createElement('div', { id: 'details' }, [
                        createElement('h4', { title: chapter.title }, [chapter.title]),
                        createElement('div', { id: 'time' }, [chapter.time]),
                    ]),
                ]),
            ]);
        })),
    ]);
}

/**
 * @param {{time: string, text: string}} segment
 * @returns {HTMLElement}
 */
function createLegacySegment(segment) {
    return createElement('ytd-transcript-segment-renderer', {}, [
        createElement('div', { class: 'segment-timestamp' }, [segment.time]),
        createElement('yt-formatted-string', { class: 'segment-text' }, [segment.text]),
    ]);
}

/**
 * @param {{time: string, text: string}} segment
 * @returns {HTMLElement}
 */
export function createModernSegment(segment) {
    return createElement('transcript-segment-view-model', {}, [
        createElement('div', { class: 'ytwTranscriptSegmentViewModelTimestamp' }, [segment.time]),
        createElement('span', { role: 'text' }, [segment.text]),
    ]);
}
