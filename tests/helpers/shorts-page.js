// A simplified YouTube Shorts page: only the elements and attributes shorts.js reads,
// with the same tag names, ids and attributes as the live page.
// Keep it in sync with the live DOM when YouTube changes its markup.

import { vi } from 'vitest';
import { createElement } from './youtube-page.js';

// the start of the icon paths on the live page (December 2026)
const iconPaths = {
    like: 'M16.25 2.5A6.56 6.56 0 0012 4.062',
    comments: 'M1 6a4 4 0 014-4h14a4 4 0 014 4v10a4 4 0 01-4 4h-4.8l-5.105 2.836',
    save: 'M19 2H5a2 2 0 00-2 2v16.887c0 1.266 1.382 2.048 2.469 1.399L12 18.366',
    share: 'M10 3.158V7.51c-5.428.223-8.27 3.75-8.875 11.199-.04.487',
    remix: 'M10.564 1.095a11 11 0 00-9.189 8.058 1 1 0 101.932.517',
    menu: 'M12 4a2 2 0 100 4 2 2 0 000-4Z',
};

/**
 * @param {keyof typeof iconPaths} name
 * @returns {HTMLElement}
 */
function createButton(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    path.setAttribute('d', iconPaths[name]);
    svg.append(path);

    // the live labels are localized, so the fixture has none
    return createElement('button-view-model', { 'data-test-name': name }, [
        createElement('label', {}, [createElement('button', {}, [svg])]),
    ]);
}

/**
 * @param {boolean} isAd an ad has a menu in place of "Remix"
 * @returns {HTMLElement}
 */
function createActionBar(isAd) {
    return createElement('reel-action-bar-view-model', {}, [
        createElement('like-button-view-model', {}, [createElement('toggle-button-view-model', {}, [createButton('like')])]),
        createButton('comments'),
        createElement('toggle-button-view-model', {}, [createButton('save')]),
        createButton('share'),
        createButton(isAd ? 'menu' : 'remix'),
    ]);
}

/**
 * Renders the Shorts page and imitates the switch to another Short: the player keeps its video element and gets another
 * source with the speed reset to 1, then the URL changes, and then the action bar is rendered anew.
 *
 * @param {{videoId?: string, isAd?: boolean}} [options]
 */
export function renderShortsPage(options = {}) {
    const { videoId = 'short-1', isAd = false } = options;

    let source = `blob:${videoId}`;
    let isPaused = false;

    history.replaceState(null, '', `/shorts/${videoId}`);

    const video = createElement('video');

    // jsdom does not play media
    Object.defineProperties(video, {
        currentSrc: { get: () => source },
        paused: { get: () => isPaused },
    });
    video.play = vi.fn(() => {
        isPaused = false;

        return Promise.resolve();
    });
    video.pause = vi.fn(() => {
        isPaused = true;
    });

    const player = createElement('div', { id: 'shorts-player', tabindex: '-1' }, [video]);
    const actionsContainer = createElement('div', {}, [createActionBar(isAd)]);

    document.body.append(
        createElement('input', { id: 'search' }),
        createElement('ytd-shorts', {}, [createElement('ytd-reel-video-renderer', {}, [player, actionsContainer])]),
        createElement('ytd-popup-container', {}, [createElement('button', { id: 'popup-button' })]),
    );

    const loadShort = (nextVideoId) => {
        source = `blob:${nextVideoId}`;
        video.playbackRate = 1;
    };

    const changeUrl = (nextVideoId) => {
        history.pushState(null, '', `/shorts/${nextVideoId}`);
    };

    return {
        video,
        player,
        /** the first step of the switch to another Short */
        loadShort,
        /** all the steps at once */
        openShort(nextVideoId) {
            loadShort(nextVideoId);
            changeUrl(nextVideoId);
            actionsContainer.replaceChildren(createActionBar(false));
        },
        /**
         * @returns {string[]} YouTube's buttons that are not hidden by styles, in order
         */
        getShownButtonNames() {
            return [...actionsContainer.querySelectorAll('[data-test-name]')]
                .filter(button => !isHidden(button))
                .map(button => button.dataset.testName);
        },
    };
}

/**
 * @param {Element} element
 * @returns {boolean} true if the element or its ancestor has "display: none"
 */
export function isHidden(element) {
    for (let current = element; current; current = current.parentElement) {
        if (getComputedStyle(current).display === 'none') {
            return true;
        }
    }

    return false;
}
