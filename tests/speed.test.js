import { describe, expect, it, vi } from 'vitest';
import {
    activeButtonClass,
    buttonIds,
    clickButton,
    legacySpeedStorageKey,
    speedCheckMilliseconds,
    speedStorageKey,
    startExtension,
} from './helpers/extension.js';
import { createElement, renderWatchPage } from './helpers/youtube-page.js';

const firstChannel = { name: 'Same name', path: '/@first' };
const secondChannel = { name: 'Same name', path: '/@second' };

/**
 * @returns {unknown[]}
 */
function readSavedSpeeds() {
    return JSON.parse(localStorage.getItem(speedStorageKey));
}

/**
 * @param {unknown[]} items
 */
function saveSpeeds(items) {
    localStorage.setItem(speedStorageKey, JSON.stringify(items));
}

/**
 * @returns {string[]} ids of the highlighted speed buttons
 */
function getActiveSpeedButtonIds() {
    return [...document.getElementsByClassName(activeButtonClass)].map(button => button.id);
}

describe('playback speed', () => {
    it('is 1x by default', () => {
        const page = renderWatchPage();
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
        expect(getActiveSpeedButtonIds()).toEqual([buttonIds.singleSpeed]);
    });

    it.each([
        [buttonIds.oneAndHalfSpeed, 1.5],
        [buttonIds.doubleSpeed, 2],
        [buttonIds.singleSpeed, 1],
    ])('is set by the %s button', (buttonId, speed) => {
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        clickButton(buttonId);
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(speed);
        expect(getActiveSpeedButtonIds()).toEqual([buttonId]);
        expect(readSavedSpeeds()).toEqual([{ channelPath: '/@first', speed }]);
    });

    it('is restored after YouTube or the user changes it', () => {
        const page = renderWatchPage();
        startExtension();

        clickButton(buttonIds.doubleSpeed);
        vi.advanceTimersByTime(speedCheckMilliseconds);
        page.video.playbackRate = 1;
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
    });

    it('is restored for the channel on page load', () => {
        saveSpeeds([{ channelPath: '/@first', speed: 1.5 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1.5);
        expect(getActiveSpeedButtonIds()).toEqual([buttonIds.oneAndHalfSpeed]);
    });

    it('is restored for the channel after navigation to its video', () => {
        saveSpeeds([{ channelPath: '/@second', speed: 2 }, { channelPath: '/@first', speed: 1.5 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        page.navigate({ videoId: 'another-video-id', channel: secondChannel });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);

        page.navigate({ videoId: 'third-video-id', channel: { name: 'New channel', path: '/@new' } });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('stays until the page shows the channel of the video opened by navigation', () => {
        saveSpeeds([{ channelPath: '/@second', speed: 2 }, { channelPath: '/@first', speed: 1.5 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        // during an ad the page shows the previous video's channel
        page.changeUrl('another-video-id');
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1.5);

        page.showVideo({ videoId: 'another-video-id', channel: secondChannel });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
    });

    it('is saved for the channel of the new video when it is set before the page shows that channel', () => {
        saveSpeeds([{ channelPath: '/@first', speed: 1.5 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        page.changeUrl('another-video-id');
        clickButton(buttonIds.doubleSpeed);
        page.showVideo({ videoId: 'another-video-id', channel: secondChannel });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
        expect(getActiveSpeedButtonIds()).toEqual([buttonIds.doubleSpeed]);
        expect(readSavedSpeeds()).toEqual([{ channelPath: '/@second', speed: 2 }, { channelPath: '/@first', speed: 1.5 }]);
    });

    it('is not saved for the channel of a video opened after the one it was set on', () => {
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        page.changeUrl('another-video-id');
        clickButton(buttonIds.doubleSpeed);
        page.navigate({ videoId: 'third-video-id', channel: secondChannel });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
        expect(localStorage.getItem(speedStorageKey)).toBeNull();
    });

    it('is saved for the channel on a page whose URL has no video id, like a clip', () => {
        renderWatchPage({ videoId: 'source-video-id', channel: firstChannel });
        history.replaceState(null, '', '/clip/clip-id');
        startExtension();

        clickButton(buttonIds.doubleSpeed);

        expect(readSavedSpeeds()).toEqual([{ channelPath: '/@first', speed: 2 }]);
    });

    it('is remembered for a video of several channels, whose names have no links', () => {
        const page = renderWatchPage({ collaborationName: 'First and Second' });
        startExtension();

        clickButton(buttonIds.doubleSpeed);

        expect(readSavedSpeeds()).toEqual([{ channelPath: 'collaboration:First and Second', speed: 2 }]);

        page.navigate({ videoId: 'another-video-id', channel: firstChannel });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);

        page.navigate({ videoId: 'third-video-id', collaborationName: 'First and Second' });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
    });

    it('is not taken from the previous channel for a video of several channels', () => {
        saveSpeeds([{ channelPath: '/@first', speed: 2 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        page.navigate({ videoId: 'another-video-id', collaborationName: 'First and Second' });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('is not shared by channels with the same name', () => {
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        clickButton(buttonIds.doubleSpeed);
        page.navigate({ videoId: 'another-video-id', channel: secondChannel });
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('uses a speed saved by channel name in earlier versions and replaces it on the next change', () => {
        saveSpeeds([{ channelName: 'Same name', speed: 1.5 }, { channelName: 'Other channel', speed: 2 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1.5);

        clickButton(buttonIds.doubleSpeed);

        expect(readSavedSpeeds()).toEqual([{ channelPath: '/@first', speed: 2 }, { channelName: 'Other channel', speed: 2 }]);
    });

    it('moves the speeds saved before the extension was renamed to the new key', () => {
        const legacyItems = [{ channelPath: '/@first', speed: 2 }, { channelPath: '/@second', speed: 1.5 }];
        localStorage.setItem(legacySpeedStorageKey, JSON.stringify(legacyItems));
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
        expect(readSavedSpeeds()).toEqual(legacyItems);
        expect(localStorage.getItem(legacySpeedStorageKey)).toBeNull();
    });

    it('does not replace speeds saved under the new key with the ones saved before the rename', () => {
        const items = [{ channelPath: '/@first', speed: 1.5 }];
        saveSpeeds(items);
        localStorage.setItem(legacySpeedStorageKey, JSON.stringify([{ channelPath: '/@first', speed: 2 }]));
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1.5);
        expect(readSavedSpeeds()).toEqual(items);
        expect(localStorage.getItem(legacySpeedStorageKey)).toBeNull();
    });

    it('keeps the speeds saved before the rename when they cannot be moved', () => {
        const legacyData = JSON.stringify([{ channelPath: '/@first', speed: 2 }]);
        localStorage.setItem(legacySpeedStorageKey, legacyData);
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        });
        vi.spyOn(console, 'error').mockImplementation(() => {});
        renderWatchPage({ channel: firstChannel });
        startExtension();

        expect(localStorage.getItem(legacySpeedStorageKey)).toBe(legacyData);
    });

    it('keeps the 300 most recent channels', () => {
        saveSpeeds(Array.from({ length: 300 }, (_, index) => ({ channelPath: `/@channel-${index}`, speed: 2 })));
        renderWatchPage({ channel: firstChannel });
        startExtension();

        clickButton(buttonIds.oneAndHalfSpeed);

        const savedSpeeds = readSavedSpeeds();

        expect(savedSpeeds).toHaveLength(300);
        expect(savedSpeeds[0]).toEqual({ channelPath: '/@first', speed: 1.5 });
        expect(savedSpeeds.at(-1)).toEqual({ channelPath: '/@channel-298', speed: 2 });
    });

    it('is applied but not saved when the channel is unknown', () => {
        const page = renderWatchPage({ channel: null });
        startExtension();

        clickButton(buttonIds.doubleSpeed);
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
        expect(localStorage.getItem(speedStorageKey)).toBeNull();
    });

    it('ignores invalid saved data', () => {
        localStorage.setItem(speedStorageKey, '{not json');
        const page = renderWatchPage();
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('ignores saved speeds that the buttons do not set', () => {
        saveSpeeds([{ channelPath: '/@first', speed: 100 }]);
        const page = renderWatchPage({ channel: firstChannel });
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
        expect(getActiveSpeedButtonIds()).toEqual([buttonIds.singleSpeed]);
    });

    it('works without access to localStorage', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new DOMException('The operation is insecure.', 'SecurityError');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('The operation is insecure.', 'SecurityError');
        });
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const page = renderWatchPage();
        startExtension();

        clickButton(buttonIds.doubleSpeed);
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
    });

    it('keeps being enforced after an error', () => {
        const page = renderWatchPage();
        let playbackRate = 1;
        let isRefused = true;

        Object.defineProperty(page.video, 'playbackRate', {
            configurable: true,
            get: () => playbackRate,
            set: (value) => {
                if (isRefused) {
                    isRefused = false;

                    throw new DOMException('The playback rate is not supported.', 'NotSupportedError');
                }

                playbackRate = value;
            },
        });
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        startExtension();

        clickButton(buttonIds.doubleSpeed);
        vi.advanceTimersByTime(speedCheckMilliseconds * 2);

        expect(error).toHaveBeenCalledOnce();
        expect(page.video.playbackRate).toBe(2);
    });

    it('is set for the main player, not for a preview player earlier on the page', () => {
        const page = renderWatchPage();
        const previewVideo = document.createElement('video');
        document.body.prepend(previewVideo);
        startExtension();

        clickButton(buttonIds.doubleSpeed);
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(2);
        expect(previewVideo.playbackRate).toBe(1);
    });

    it('is not set for the Shorts player, which is not the main player', () => {
        history.replaceState(null, '', '/shorts/short-id');
        const shortsVideo = createElement('video');
        document.body.append(createElement('div', { id: 'shorts-player' }, [shortsVideo]));
        startExtension();

        shortsVideo.playbackRate = 1.5;
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(shortsVideo.playbackRate).toBe(1.5);
    });

    it('is not enforced on a live stream, but is set there by the buttons', () => {
        saveSpeeds([{ channelPath: '/@first', speed: 2 }]);
        const page = renderWatchPage({ channel: firstChannel, isLive: true });
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);

        clickButton(buttonIds.oneAndHalfSpeed);

        expect(page.video.playbackRate).toBe(1.5);

        // the user picks another speed in YouTube's own menu
        page.video.playbackRate = 1;
        vi.advanceTimersByTime(speedCheckMilliseconds);

        expect(page.video.playbackRate).toBe(1);
    });

    it('does not log errors on pages without a video', () => {
        renderWatchPage({ hasVideo: false });
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        startExtension();

        vi.advanceTimersByTime(speedCheckMilliseconds * 10);

        expect(error).not.toHaveBeenCalled();
    });
});
