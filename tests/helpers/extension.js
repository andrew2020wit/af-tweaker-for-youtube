import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';

// the global URL is jsdom's here, which node:fs does not accept, so resolve a plain path
export const extensionDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../af-tweaker-for-youtube-extension');

const mainScriptSource = readFileSync(path.join(extensionDirectory, 'main.js'), 'utf8');

const idPrefix = 'af-tweaker-for-youtube-';

export const buttonRowId = 'af-tweaker-for-youtube-buttons';
// the id of versions up to 8.3.0, before the extension was renamed
export const legacyButtonRowId = 'youtube-transcript-to-text-chrome-extension-buttons';
export const activeButtonClass = idPrefix + 'active-button';
export const speedStorageKey = idPrefix + 'channel-speed-data';
// the key of versions up to 8.3.0, before the extension was renamed
export const legacySpeedStorageKey = 'youtube-transcript-to-text-extension-channel-speed-data';
export const buttonPollMilliseconds = 1000;
export const speedCheckMilliseconds = 200;
export const transcriptVideoCheckMilliseconds = 500;
export const downloadUrlLifetimeMilliseconds = 40000;

export const buttonIds = {
    loadTranscript: idPrefix + 'reload',
    loadTranscriptAndOpenChapters: idPrefix + 'reload-with-chapters',
    openInNewTab: idPrefix + 'new-tab',
    download: idPrefix + 'download',
    copyUrl: idPrefix + 'copy-url',
    singleSpeed: idPrefix + 'single-speed',
    oneAndHalfSpeed: idPrefix + '1-5-speed',
    doubleSpeed: idPrefix + 'double-speed',
};

/**
 * Runs main.js the way the browser runs the content script at document_end.
 * Browser APIs that jsdom lacks are replaced with recorders. Needs fake timers: the script starts endless timer loops.
 *
 * @param {{chrome?: object, waitForButtons?: boolean}} [options]
 *   chrome: a fake `chrome` global (see createFakeChrome); waitForButtons: advance timers until the button row is inserted
 */
export function startExtension(options = {}) {
    const { chrome, waitForButtons = true } = options;

    const blobsByUrl = new Map();
    /** @type {{fileName: string, blob: Blob}[]} */
    const downloads = [];
    /** @type {{url: string, blob: Blob, window: EventTarget}[]} window: the opened tab's window, for tests to fire its events */
    const openedTabs = [];

    URL.createObjectURL = vi.fn(blob => {
        const url = `blob:https://www.youtube.com/${blobsByUrl.size + 1}`;

        blobsByUrl.set(url, blob);

        return url;
    });
    URL.revokeObjectURL = vi.fn();

    // the download is a click on a temporary <a download>; jsdom cannot download, so record it
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
        downloads.push({ fileName: this.download, blob: blobsByUrl.get(this.href) });
    });

    const openWindow = vi.spyOn(window, 'open').mockImplementation(url => {
        const openedWindow = new EventTarget();

        openedTabs.push({ url, blob: blobsByUrl.get(url), window: openedWindow });

        return openedWindow;
    });

    const alert = vi.fn();
    const writeText = vi.fn(() => Promise.resolve());

    vi.stubGlobal('alert', alert);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    if (chrome) {
        vi.stubGlobal('chrome', chrome);
    }

    new Function(mainScriptSource)();

    if (waitForButtons) {
        vi.advanceTimersByTime(buttonPollMilliseconds);
    }

    return {
        downloads,
        openedTabs,
        openWindow,
        alert,
        writeText,
    };
}

/**
 * @param {string} buttonId one of buttonIds
 */
export function clickButton(buttonId) {
    const button = document.getElementById(buttonId);

    if (!button) {
        throw new Error(`Button ${buttonId} is not rendered`);
    }

    button.click();
}

/**
 * A fake `chrome` global with chrome.storage.local, chrome.storage.onChanged and chrome.runtime.lastError.
 *
 * @param {Record<string, unknown>} [initialItems]
 */
export function createFakeChrome(initialItems = {}) {
    const items = { ...initialItems };
    const listeners = [];
    const runtime = { lastError: undefined };
    let nextWriteErrorMessage = null;

    const emitChanges = (changes) => {
        for (const listener of listeners) {
            listener(changes, 'local');
        }
    };

    /**
     * Fails the write if failNextWrite was called: chrome.runtime.lastError is set only while the callback runs.
     *
     * @param {(() => void)|undefined} callback
     * @returns {boolean} true if the write failed
     */
    const failWriteIfRequested = (callback) => {
        if (nextWriteErrorMessage === null) {
            return false;
        }

        runtime.lastError = { message: nextWriteErrorMessage };
        nextWriteErrorMessage = null;
        callback?.();
        runtime.lastError = undefined;

        return true;
    };

    return {
        items,
        runtime,
        /**
         * @param {string} message the error of the next set or remove
         */
        failNextWrite(message) {
            nextWriteErrorMessage = message;
        },
        storage: {
            local: {
                get(keys, callback) {
                    callback(Object.fromEntries(keys.filter(key => key in items).map(key => [key, items[key]])));
                },
                set(newItems, callback) {
                    if (failWriteIfRequested(callback)) {
                        return;
                    }

                    const changes = {};

                    for (const [key, value] of Object.entries(newItems)) {
                        changes[key] = { oldValue: items[key], newValue: value };
                        items[key] = value;
                    }

                    emitChanges(changes);
                    callback?.();
                },
                remove(key, callback) {
                    if (failWriteIfRequested(callback)) {
                        return;
                    }

                    const changes = { [key]: { oldValue: items[key] } };

                    delete items[key];
                    emitChanges(changes);
                    callback?.();
                },
            },
            onChanged: {
                addListener(listener) {
                    listeners.push(listener);
                },
            },
        },
    };
}
