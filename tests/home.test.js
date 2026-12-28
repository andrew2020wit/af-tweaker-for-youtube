import { describe, expect, it, vi } from 'vitest';
import { createFakeChrome, startExtension } from './helpers/extension.js';
import { headerHeight, renderHomePage, rowGap, rowHeight, windowHeight } from './helpers/home-page.js';

const fullyShownPercentStorageKey = 'homeRowFullyShownPercent';
const pageHeight = windowHeight - headerHeight;

/**
 * @param {EventTarget} [target]
 * @param {KeyboardEventInit} [options]
 * @returns {KeyboardEvent}
 */
function pressSpace(target = document.body, options = {}) {
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true, composed: true, ...options });

    target.dispatchEvent(event);

    return event;
}

/**
 * Renders the home page and starts the extension on it.
 *
 * @param {Parameters<typeof renderHomePage>[0]} [options]
 */
function openHomePage(options) {
    const page = renderHomePage(options);

    startExtension();

    return page;
}

/**
 * @param {ReturnType<typeof renderHomePage>} page
 * @param {number} shownHeight how much of the third row is above the bottom edge of the window
 */
function showPartOfThirdRow(page, shownHeight) {
    page.setScrollPosition(page.rowTops[2] + shownHeight - windowHeight);
}

describe('Space on the home page', () => {
    it('puts a row of videos right under the header on every press', () => {
        const page = openHomePage();
        const topRowIndexes = [];

        for (let i = 0; i < 3; i++) {
            expect(pressSpace().defaultPrevented).toBe(true);

            page.finishScroll();
            topRowIndexes.push(page.rowTops.indexOf(page.getScrollPosition() + headerHeight));
        }

        expect(topRowIndexes).toEqual([2, 4, 6]);
    });

    it.each([
        ['the bottom row if a small part of it is shown', 1, 2],
        ['the bottom row if less than 97% of it is shown', rowHeight * 0.96, 2],
        ['the next row if 97% of the bottom row is shown', rowHeight * 0.975, 3],
        ['the next row if the bottom row is shown in full', rowHeight + rowGap / 2, 3],
    ])('starts the next page with %s', (_, shownHeight, expectedRowIndex) => {
        const page = openHomePage();

        showPartOfThirdRow(page, shownHeight);
        pressSpace();
        page.finishScroll();

        expect(page.getScrollPosition()).toBe(page.rowTops[expectedRowIndex] - headerHeight);
    });

    it('takes the percent of a fully shown row from the settings and applies its change at once', () => {
        const page = renderHomePage();
        const chrome = createFakeChrome({ [fullyShownPercentStorageKey]: 90 });
        const getTopRowIndex = () => {
            showPartOfThirdRow(page, rowHeight * 0.93);
            pressSpace();
            page.finishScroll();

            return page.rowTops.indexOf(page.getScrollPosition() + headerHeight);
        };

        startExtension({ chrome });

        expect(getTopRowIndex()).toBe(3);

        chrome.storage.local.set({ [fullyShownPercentStorageKey]: 95 });

        expect(getTopRowIndex()).toBe(2);

        chrome.storage.local.set({ [fullyShownPercentStorageKey]: 90 });
        chrome.storage.local.remove(fullyShownPercentStorageKey);

        expect(getTopRowIndex()).toBe(2);
    });

    it('scrolls smoothly, or at once if the user has turned animations off', () => {
        const page = openHomePage();

        pressSpace();

        expect(page.scrollTo).toHaveBeenLastCalledWith({ top: expect.any(Number), behavior: 'smooth' });

        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        pressSpace();

        expect(page.scrollTo).toHaveBeenLastCalledWith({ top: expect.any(Number), behavior: 'instant' });
    });

    it('continues from the target of the current scroll when pressed again during it', () => {
        const page = openHomePage();

        pressSpace();
        pressSpace();
        page.finishScroll();

        expect(page.getScrollPosition()).toBe(page.rowTops[4] - headerHeight);
    });

    it('continues from the current position after the scroll is over', () => {
        const page = openHomePage();

        pressSpace();
        page.finishScroll();
        page.setScrollPosition(0);
        pressSpace();
        page.finishScroll();

        expect(page.getScrollPosition()).toBe(page.rowTops[2] - headerHeight);
    });

    it('aligns a shelf like a row of videos and ignores hidden elements', () => {
        const page = openHomePage({ rows: [{}, {}, { isHidden: true }, { isShelf: true, height: 548 }, {}, {}] });

        pressSpace();
        page.finishScroll();

        expect(page.getScrollPosition()).toBe(page.rowTops[3] - headerHeight);
    });

    it('shows a shelf that does not fit on the screen from its top, then page by page, and then aligns the row after it', () => {
        const page = openHomePage({ rows: [{}, { isShelf: true, height: 2000 }, {}, {}, {}] });
        const shelfPosition = page.rowTops[1] - headerHeight;
        const positions = [];

        for (let i = 0; i < 4; i++) {
            pressSpace();
            page.finishScroll();
            positions.push(page.getScrollPosition());
        }

        expect(positions).toEqual([
            shelfPosition,
            shelfPosition + pageHeight,
            shelfPosition + pageHeight * 2,
            page.rowTops[3] - headerHeight,
        ]);
    });

    it('goes to the end of the page after the last row and leaves further presses to the browser', () => {
        const page = openHomePage({ rows: [{}, {}, {}], spaceAfterRows: 100 });

        expect(pressSpace().defaultPrevented).toBe(true);
        // the scroll to the end is not over yet
        expect(pressSpace().defaultPrevented).toBe(true);
        expect(page.scrollTo).toHaveBeenCalledTimes(1);

        page.finishScroll();

        expect(page.getScrollPosition()).toBe(page.maximalScrollPosition);
        expect(pressSpace().defaultPrevented).toBe(false);
    });

    it('works when a link to a video has the focus', () => {
        const page = openHomePage();

        expect(pressSpace(page.videoLink).defaultPrevented).toBe(true);
    });

    it.each(['searchInput', 'topicButton', 'popupItem'])('leaves Space to %s', (elementName) => {
        const page = openHomePage();

        expect(pressSpace(page[elementName]).defaultPrevented).toBe(false);
        expect(page.scrollTo).not.toHaveBeenCalled();
    });

    it('leaves Space to the side menu only while the menu itself can be scrolled', () => {
        const page = openHomePage();

        vi.spyOn(page.menu, 'clientHeight', 'get').mockReturnValue(800);
        const menuScrollHeight = vi.spyOn(page.menu, 'scrollHeight', 'get').mockReturnValue(1000);

        expect(pressSpace(page.menuLink).defaultPrevented).toBe(false);

        menuScrollHeight.mockReturnValue(800);

        expect(pressSpace(page.menuLink).defaultPrevented).toBe(true);
    });

    it.each(['shiftKey', 'ctrlKey', 'altKey', 'metaKey'])('does nothing with %s', (modifierName) => {
        const page = openHomePage();

        expect(pressSpace(document.body, { [modifierName]: true }).defaultPrevented).toBe(false);
        expect(page.scrollTo).not.toHaveBeenCalled();
    });

    it('does nothing if YouTube has used the key', () => {
        const page = openHomePage();

        document.body.addEventListener('keydown', event => event.preventDefault(), { once: true });
        pressSpace();

        expect(page.scrollTo).not.toHaveBeenCalled();
    });

    it('does nothing while the home page has no videos', () => {
        const page = openHomePage({ rows: [] });

        expect(pressSpace().defaultPrevented).toBe(false);
        expect(page.scrollTo).not.toHaveBeenCalled();
    });

    // YouTube keeps the home page in the DOM after a switch to another page
    it.each(['/watch?v=video-1', '/feed/subscriptions', '/results?search_query=test', '/shorts/short-1'])('does nothing on %s', (path) => {
        const page = openHomePage({ path });

        expect(pressSpace().defaultPrevented).toBe(false);
        expect(page.scrollTo).not.toHaveBeenCalled();
    });
});
