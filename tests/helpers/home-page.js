// A simplified YouTube home page: only the elements and attributes home.js reads,
// with the same tag names, ids and attributes as the live page.
// Keep it in sync with the live DOM when YouTube changes its markup.
// jsdom has no layout and does not scroll, so the positions and the scroll are imitated here.

import { vi } from 'vitest';
import { createElement } from './youtube-page.js';

// the sizes of the live page in a 1600x900 window (December 2026)
export const mastheadHeight = 56;
export const headerHeight = 112;
export const windowHeight = 900;
export const firstRowTop = 136;
export const rowHeight = 315;
export const rowGap = 36;

const videosPerRow = 3;

/**
 * @param {HTMLElement} element
 * @param {() => {top: number, height: number}} getPosition the position in the window
 */
function setPosition(element, getPosition) {
    element.getBoundingClientRect = () => {
        const { top, height } = getPosition();

        return { top, height, bottom: top + height };
    };
}

/**
 * Renders the home page and imitates the scroll of the window: scrollTo moves the page at once if the behavior is "instant",
 * otherwise after finishScroll().
 *
 * @param {{rows?: {height?: number, isShelf?: boolean, isHidden?: boolean}[], path?: string, isMotionReduced?: boolean, spaceAfterRows?: number}} [options]
 *   rows: 10 rows of videos by default; spaceAfterRows: the height of the page under the rows
 */
export function renderHomePage(options = {}) {
    const { rows = Array.from({ length: 10 }, () => ({})), path = '/', isMotionReduced = false, spaceAfterRows = 700 } = options;

    let scrollPosition = 0;
    let pendingScrollPosition = null;
    let nextTop = firstRowTop;

    history.replaceState(null, '', path);

    const rowTops = [];
    const gridItems = rows.flatMap(({ height = rowHeight, isShelf = false, isHidden = false }) => {
        const top = nextTop;
        const elements = isShelf
            ? [createElement('ytd-rich-section-renderer')]
            : Array.from({ length: videosPerRow }, () => createElement('ytd-rich-item-renderer'));

        rowTops.push(top);

        if (!isHidden) {
            nextTop += height + rowGap;
        }

        for (const element of elements) {
            setPosition(element, () => isHidden ? { top: 0, height: 0 } : { top: top - scrollPosition, height });
        }

        return elements;
    });

    const pageHeight = nextTop + spaceAfterRows;
    const masthead = createElement('div', { id: 'masthead-container' });
    const topicButton = createElement('button', { role: 'tab' });
    const topicBar = createElement('div', { id: 'chips-wrapper' }, [topicButton]);
    const menuLink = createElement('a', { href: '/' });
    const menu = createElement('div', { id: 'guide-inner-content', style: 'overflow-y: auto' }, [menuLink]);
    const searchInput = createElement('input', { name: 'search_query' });
    const popupItem = createElement('div', { tabindex: '-1' });

    setPosition(masthead, () => ({ top: 0, height: mastheadHeight }));
    setPosition(topicBar, () => ({ top: mastheadHeight, height: headerHeight - mastheadHeight }));

    const videoLink = createElement('a', { href: '/watch?v=video-1' });

    gridItems[0]?.append(videoLink);

    document.body.append(
        masthead,
        searchInput,
        menu,
        createElement('ytd-browse', { 'page-subtype': 'home' }, [
            createElement('ytd-rich-grid-renderer', {}, [
                topicBar,
                createElement('div', { id: 'contents' }, [...gridItems, createElement('ytd-continuation-item-renderer')]),
            ]),
        ]),
        createElement('ytd-popup-container', {}, [popupItem]),
    );

    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(windowHeight);
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollPosition);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(pageHeight);
    vi.stubGlobal('matchMedia', () => ({ matches: isMotionReduced }));

    const finishScroll = () => {
        if (pendingScrollPosition === null) {
            return;
        }

        scrollPosition = pendingScrollPosition;
        pendingScrollPosition = null;
        document.dispatchEvent(new Event('scrollend', { bubbles: true }));
    };

    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(({ top, behavior }) => {
        pendingScrollPosition = top;

        if (behavior === 'instant') {
            finishScroll();
        }
    });

    return {
        rowTops,
        maximalScrollPosition: pageHeight - windowHeight,
        videoLink,
        topicButton,
        menu,
        menuLink,
        searchInput,
        popupItem,
        scrollTo,
        finishScroll,
        /** the scroll by the user, for example with the mouse wheel */
        setScrollPosition(position) {
            scrollPosition = position;
        },
        getScrollPosition: () => scrollPosition,
    };
}
