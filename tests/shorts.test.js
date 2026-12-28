import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    buttonPollMilliseconds,
    buttonRowId,
    clickButton,
    createFakeChrome,
    shortsButtonIds,
    shortsCheckMilliseconds,
    speedStorageKey,
    startExtension,
} from './helpers/extension.js';
import { isHidden, renderShortsPage } from './helpers/shorts-page.js';
import { renderWatchPage } from './helpers/youtube-page.js';

const allButtonNames = ['like', 'comments', 'save', 'share', 'remix'];

/**
 * @param {string} id
 * @returns {HTMLElement|null}
 */
function getButton(id) {
    return document.getElementById(id);
}

/**
 * Presses and releases a key, like the browser does.
 *
 * @param {EventTarget} target
 * @param {KeyboardEventInit} [options]
 * @returns {{keydown: KeyboardEvent, keyup: KeyboardEvent}}
 */
function pressKey(target, options = {}) {
    const init = { key: ' ', bubbles: true, cancelable: true, composed: true, ...options };
    const keydown = new KeyboardEvent('keydown', init);
    const keyup = new KeyboardEvent('keyup', init);

    target.dispatchEvent(keydown);
    target.dispatchEvent(keyup);

    return { keydown, keyup };
}

describe('Shorts buttons', () => {
    it('are above the YouTube buttons', () => {
        renderShortsPage();
        startExtension();

        const actionBar = document.querySelector('reel-action-bar-view-model');
        const buttons = [...actionBar.firstElementChild.querySelectorAll('button')];

        expect(buttons.map(button => button.id)).toEqual([shortsButtonIds.fullscreen, shortsButtonIds.doubleSpeed]);
    });

    it('are added once for every Short', () => {
        const page = renderShortsPage();

        startExtension();
        page.openShort('short-2');

        expect(getButton(shortsButtonIds.fullscreen)).toBeNull();

        vi.advanceTimersByTime(shortsCheckMilliseconds * 5);

        expect(document.querySelectorAll(`#${shortsButtonIds.fullscreen}`)).toHaveLength(1);
    });

    it('replace the ones left by the previous copy of the extension after an update', () => {
        const page = renderShortsPage();

        startExtension();

        const oldButton = getButton(shortsButtonIds.doubleSpeed);

        startExtension();

        expect(oldButton.isConnected).toBe(false);

        clickButton(shortsButtonIds.doubleSpeed);

        expect(page.video.playbackRate).toBe(2);
    });

    it('are not on the page of a regular video, and the regular buttons are not on Shorts', () => {
        renderShortsPage();
        startExtension();
        vi.advanceTimersByTime(buttonPollMilliseconds * 2);

        expect(document.getElementById(buttonRowId)).toBeNull();

        document.body.replaceChildren();
        renderWatchPage();
        vi.advanceTimersByTime(buttonPollMilliseconds * 2);

        expect(document.getElementById(buttonRowId)).not.toBeNull();
        expect(getButton(shortsButtonIds.fullscreen)).toBeNull();
        expect(getButton(shortsButtonIds.doubleSpeed)).toBeNull();
    });
});

describe('Shorts fullscreen button', () => {
    let fullscreenElement = null;

    beforeEach(() => {
        fullscreenElement = null;
        // jsdom has no Fullscreen API
        Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
        document.exitFullscreen = vi.fn(async () => {
            fullscreenElement = null;
        });
        document.documentElement.requestFullscreen = vi.fn(async () => {
            fullscreenElement = document.documentElement;
        });
    });

    afterEach(() => {
        delete document.fullscreenElement;
        delete document.exitFullscreen;
        delete document.documentElement.requestFullscreen;
    });

    it('opens the whole page in fullscreen and closes it', () => {
        renderShortsPage();
        startExtension();

        clickButton(shortsButtonIds.fullscreen);

        expect(fullscreenElement).toBe(document.documentElement);

        clickButton(shortsButtonIds.fullscreen);

        expect(fullscreenElement).toBeNull();
    });
});

describe('Shorts double speed button', () => {
    it('switches between the double and the normal speed', () => {
        const { video } = renderShortsPage();

        startExtension();
        clickButton(shortsButtonIds.doubleSpeed);

        expect(video.playbackRate).toBe(2);
        expect(getButton(shortsButtonIds.doubleSpeed).getAttribute('aria-pressed')).toBe('true');

        clickButton(shortsButtonIds.doubleSpeed);

        expect(video.playbackRate).toBe(1);
        expect(getButton(shortsButtonIds.doubleSpeed).getAttribute('aria-pressed')).toBe('false');
    });

    it('keeps the double speed while the same Short plays', () => {
        const { video } = renderShortsPage();

        startExtension();
        clickButton(shortsButtonIds.doubleSpeed);
        video.playbackRate = 1;
        vi.advanceTimersByTime(shortsCheckMilliseconds);

        expect(video.playbackRate).toBe(2);
    });

    it('returns to the normal speed on the next Short and does not come back on the previous one', () => {
        const page = renderShortsPage();

        startExtension();
        clickButton(shortsButtonIds.doubleSpeed);
        page.openShort('short-2');
        vi.advanceTimersByTime(shortsCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
        expect(getButton(shortsButtonIds.doubleSpeed).getAttribute('aria-pressed')).toBe('false');

        page.openShort('short-1');
        vi.advanceTimersByTime(shortsCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('does not speed up the next Short that is loaded before the URL changes', () => {
        const page = renderShortsPage();

        startExtension();
        clickButton(shortsButtonIds.doubleSpeed);
        page.loadShort('short-2');
        vi.advanceTimersByTime(shortsCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('leaves the speed alone while it is off, so that YouTube\'s own speed control works', () => {
        const { video } = renderShortsPage();

        startExtension();
        video.playbackRate = 1.5;
        vi.advanceTimersByTime(shortsCheckMilliseconds * 5);

        expect(video.playbackRate).toBe(1.5);
    });

    it('is not remembered', () => {
        const chrome = createFakeChrome();

        renderShortsPage();
        startExtension({ chrome });
        clickButton(shortsButtonIds.doubleSpeed);
        vi.advanceTimersByTime(shortsCheckMilliseconds);

        expect(localStorage.getItem(speedStorageKey)).toBeNull();
        expect(chrome.items).toEqual({});
    });
});

describe('Space on Shorts', () => {
    it('pauses and plays', () => {
        const { video, player } = renderShortsPage();

        startExtension();

        const { keydown } = pressKey(player);

        expect(video.paused).toBe(true);
        expect(keydown.defaultPrevented).toBe(true);

        pressKey(player);

        expect(video.paused).toBe(false);
    });

    it('pauses instead of pressing the focused button', () => {
        const { video } = renderShortsPage();

        startExtension();

        const { keydown, keyup } = pressKey(getButton(shortsButtonIds.doubleSpeed));

        expect(video.paused).toBe(true);
        expect(keydown.defaultPrevented).toBe(true);
        expect(keyup.defaultPrevented).toBe(true);
    });

    it('toggles once while it is held', () => {
        const { video, player } = renderShortsPage();

        startExtension();
        player.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        player.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, repeat: true }));

        expect(video.pause).toHaveBeenCalledTimes(1);
        expect(video.play).not.toHaveBeenCalled();
    });

    it.each(['search', 'popup-button'])('is left to #%s', (id) => {
        const { video } = renderShortsPage();

        startExtension();

        const { keydown, keyup } = pressKey(document.getElementById(id));

        expect(video.paused).toBe(false);
        expect(keydown.defaultPrevented).toBe(false);
        expect(keyup.defaultPrevented).toBe(false);
    });

    it.each([{ key: 'k' }, { ctrlKey: true }, { shiftKey: true }])('does not react to %o', (options) => {
        const { video, player } = renderShortsPage();

        startExtension();
        pressKey(player, options);

        expect(video.paused).toBe(false);
    });

    it('is left to YouTube on other pages, where the Shorts player can stay in the DOM', () => {
        const { video } = renderShortsPage();

        startExtension();
        history.pushState(null, '', '/watch?v=video-id');

        const { keydown } = pressKey(document.body);

        expect(video.paused).toBe(false);
        expect(keydown.defaultPrevented).toBe(false);
    });
});

describe('Shorts settings', () => {
    it('show the fullscreen button and all YouTube buttons by default', () => {
        const page = renderShortsPage();

        startExtension({ chrome: createFakeChrome() });

        expect(isHidden(getButton(shortsButtonIds.fullscreen))).toBe(false);
        expect(page.getShownButtonNames()).toEqual(allButtonNames);
    });

    it('hide the fullscreen button, but not the double speed one', () => {
        renderShortsPage();
        startExtension({ chrome: createFakeChrome({ isShortsFullscreenButtonShown: false }) });

        expect(isHidden(getButton(shortsButtonIds.fullscreen))).toBe(true);
        expect(isHidden(getButton(shortsButtonIds.doubleSpeed))).toBe(false);
    });

    it.each([
        ['isShortsSaveButtonHidden', 'save'],
        ['isShortsShareButtonHidden', 'share'],
        ['isShortsRemixButtonHidden', 'remix'],
    ])('%s hides only the "%s" button', (key, buttonName) => {
        const page = renderShortsPage();

        startExtension({ chrome: createFakeChrome({ [key]: true }) });

        expect(page.getShownButtonNames()).toEqual(allButtonNames.filter(name => name !== buttonName));
    });

    it('keep the menu that an ad has in place of "Remix"', () => {
        const page = renderShortsPage({ isAd: true });

        startExtension({ chrome: createFakeChrome({ isShortsRemixButtonHidden: true }) });

        expect(page.getShownButtonNames()).toEqual(['like', 'comments', 'save', 'share', 'menu']);
    });

    it('apply without a reload', () => {
        const page = renderShortsPage();
        const chrome = createFakeChrome();

        startExtension({ chrome });
        chrome.storage.local.set({ isShortsFullscreenButtonShown: false, isShortsSaveButtonHidden: true });

        expect(isHidden(getButton(shortsButtonIds.fullscreen))).toBe(true);
        expect(page.getShownButtonNames()).not.toContain('save');

        chrome.storage.local.remove('isShortsFullscreenButtonShown');
        chrome.storage.local.remove('isShortsSaveButtonHidden');

        expect(isHidden(getButton(shortsButtonIds.fullscreen))).toBe(false);
        expect(page.getShownButtonNames()).toEqual(allButtonNames);
    });
});
