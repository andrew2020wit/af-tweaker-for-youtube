import { describe, expect, it, vi } from 'vitest';
import { buttonIds, buttonPollMilliseconds, buttonRowId, clickButton, legacyButtonRowId, startExtension } from './helpers/extension.js';
import { renderWatchPage } from './helpers/youtube-page.js';

describe('button row', () => {
    it('is inserted before the video title on the next poll', () => {
        const page = renderWatchPage();

        startExtension({ waitForButtons: false });

        expect(document.getElementById(buttonRowId)).toBeNull();

        vi.advanceTimersByTime(buttonPollMilliseconds);

        expect(document.getElementById(buttonRowId).nextElementSibling).toBe(page.titleElement);
    });

    it('has the buttons in order, with tooltips', () => {
        renderWatchPage();

        startExtension();

        const buttons = [...document.querySelectorAll(`#${buttonRowId} [id]`)];

        expect(buttons.map(button => [button.id, button.title])).toEqual([
            [buttonIds.loadTranscript, 'load transcript'],
            [buttonIds.loadTranscriptAndOpenChapters, 'load transcript and open chapters'],
            [buttonIds.openInNewTab, 'open loaded transcript in new tab'],
            [buttonIds.download, 'download loaded transcript'],
            [buttonIds.copyUrl, 'copy to clipboard cleared current video url'],
            [buttonIds.singleSpeed, 'set playback speed to 1'],
            [buttonIds.oneAndHalfSpeed, 'set playback speed to 1.5'],
            [buttonIds.doubleSpeed, 'set playback speed to 2'],
        ]);
    });

    it('has icons in the text color, so they follow the light and dark themes', () => {
        renderWatchPage();

        startExtension();

        const icons = [...document.querySelectorAll(`#${buttonRowId} svg`)];

        expect(icons).toHaveLength(8);

        for (const icon of icons) {
            expect(icon.hasAttribute('fill')).toBe(false);
            expect(icon.parentElement.style.fill).toBe('currentcolor');
        }
    });

    it('is inserted again after YouTube re-renders the page', () => {
        renderWatchPage();

        startExtension();
        document.getElementById(buttonRowId).remove();
        vi.advanceTimersByTime(buttonPollMilliseconds);

        expect(document.querySelectorAll(`#${buttonRowId}`)).toHaveLength(1);
    });

    it('is inserted once', () => {
        renderWatchPage();

        startExtension();
        vi.advanceTimersByTime(buttonPollMilliseconds * 5);

        expect(document.querySelectorAll(`#${buttonRowId}`)).toHaveLength(1);
    });

    it.each([buttonRowId, legacyButtonRowId])('replaces the row #%s left by the previous copy of the extension after an update', (oldRowId) => {
        const page = renderWatchPage();
        const oldRow = document.createElement('div');

        // the buttons of the previous copy have no working click handlers
        oldRow.id = oldRowId;
        oldRow.innerHTML = `<div id="${buttonIds.doubleSpeed}"></div>`;
        page.titleElement.before(oldRow);
        startExtension();

        expect(oldRow.isConnected).toBe(false);

        clickButton(buttonIds.doubleSpeed);

        expect(page.video.playbackRate).toBe(2);
    });

    it('is not inserted on pages without a video title', () => {
        startExtension();
        vi.advanceTimersByTime(buttonPollMilliseconds * 5);

        expect(document.getElementById(buttonRowId)).toBeNull();
    });
});
