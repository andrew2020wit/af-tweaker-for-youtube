// Everything for the YouTube home page (/) is in this file; main.js is for regular videos, shorts.js is for Shorts.
runAfTweakerForYoutubeHome()

function runAfTweakerForYoutubeHome() {
    // the grid holds the videos one after another, without elements for rows; a section is a shelf, like "Shorts"
    const gridSelector = 'ytd-browse[page-subtype=home] ytd-rich-grid-renderer > #contents';
    const gridItemSelector = `${gridSelector} > ytd-rich-item-renderer, ${gridSelector} > ytd-rich-section-renderer`;
    // the page header and the bar with topics under it; both stay over the videos when the page is scrolled
    const headerSelector = '#masthead-container, ytd-browse[page-subtype=home] #chips-wrapper';
    // the elements that use Space themselves, and the menus and dialogs opened over the page
    const spaceUserSelector = [
        'input, textarea, select, button, summary, audio, video, [contenteditable]:not([contenteditable=false])',
        '[role=button], [role=tab], [role=checkbox], [role=switch], [role=option], [role=menuitem], [role=slider]',
        '[role=dialog], ytd-popup-container, .html5-video-player',
    ].join(', ');

    const minimalVisiblePart = 0.5;
    // the browser rounds scroll positions to physical pixels
    const positionTolerance = 2;

    // where the smooth scroll started here goes; null when there is none
    let scrollTarget = null;

    /**
     * @returns {number} the height of the part of the window covered by YouTube's header
     */
    function getHeaderHeight() {
        const bottoms = [...document.querySelectorAll(headerSelector)].map(element => element.getBoundingClientRect().bottom);

        return Math.max(0, ...bottoms);
    }

    /**
     * @returns {{top: number, bottom: number}[]} the rows of videos and the shelves from top to bottom, in page coordinates
     */
    function getRows() {
        const rows = [];

        for (const gridItem of document.querySelectorAll(gridItemSelector)) {
            const rectangle = gridItem.getBoundingClientRect();

            if (!rectangle.height) {
                continue;
            }

            const top = rectangle.top + window.scrollY;
            const bottom = rectangle.bottom + window.scrollY;
            const lastRow = rows.at(-1);

            if (lastRow && Math.abs(lastRow.top - top) <= positionTolerance) {
                lastRow.bottom = Math.max(lastRow.bottom, bottom);
            } else {
                rows.push({ top, bottom });
            }
        }

        return rows;
    }

    /**
     * Finds the row at the top of the next page: if more than a half of it would be visible there, the page starts with it,
     * otherwise with the row after it.
     *
     * @param {{top: number, bottom: number}[]} rows
     * @param {number} nextPageTop where the next page would start without the alignment, in page coordinates
     * @param {number} pageHeight
     * @returns {{top: number, bottom: number}|null} null if there is nothing to align
     */
    function getNextTopRow(rows, nextPageTop, pageHeight) {
        const rowIndex = rows.findIndex(row => row.bottom > nextPageTop);
        const row = rows[rowIndex];

        // a row that does not fit on the screen is not aligned: a part of it would be skipped or shown again
        if (!row || row.bottom - row.top > pageHeight) {
            return null;
        }

        const visiblePart = (row.bottom - Math.max(row.top, nextPageTop)) / (row.bottom - row.top);

        return visiblePart > minimalVisiblePart ? row : rows[rowIndex + 1] ?? null;
    }

    /**
     * @param {number} scrollPosition
     * @returns {number|null} the position of the next page, with a row right under the header if possible; null if the page cannot be scrolled
     */
    function getNextScrollPosition(scrollPosition) {
        const rows = getRows();

        if (!rows.length) {
            return null;
        }

        const headerHeight = getHeaderHeight();
        const pageHeight = window.innerHeight - headerHeight;
        const nextPageTop = scrollPosition + window.innerHeight;
        const nextTopRow = getNextTopRow(rows, nextPageTop, pageHeight);
        const maximalPosition = document.documentElement.scrollHeight - window.innerHeight;
        const nextScrollPosition = Math.min((nextTopRow?.top ?? nextPageTop) - headerHeight, maximalPosition);

        return nextScrollPosition > scrollPosition + positionTolerance ? nextScrollPosition : null;
    }

    /**
     * @param {Element} element
     * @returns {boolean} true if Space scrolls a part of the page around the element, like YouTube's side menu, not the page
     */
    function isInScrollableElement(element) {
        for (let current = element; current && current !== document.body && current !== document.documentElement; current = current.parentElement) {
            const canScrollDown = current.scrollHeight - current.clientHeight - current.scrollTop > positionTolerance;

            if (canScrollDown && ['auto', 'scroll'].includes(getComputedStyle(current).overflowY)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param {KeyboardEvent} event
     */
    function handleKeydown(event) {
        const hasModifier = event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;

        if (event.key !== ' ' || hasModifier || event.defaultPrevented || window.location.pathname !== '/') {
            return;
        }

        const target = event.composedPath()[0];

        if (target instanceof Element && (target.closest(spaceUserSelector) || isInScrollableElement(target))) {
            return;
        }

        // the next press during the scroll continues from where the scroll goes
        const nextScrollPosition = getNextScrollPosition(scrollTarget ?? window.scrollY);

        if (nextScrollPosition === null && scrollTarget === null) {
            return;
        }

        // also when the current scroll already goes to the end of the page: the browser would stop it halfway
        event.preventDefault();

        if (nextScrollPosition === null) {
            return;
        }

        scrollTarget = nextScrollPosition;

        const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        window.scrollTo({ top: nextScrollPosition, behavior: isMotionReduced ? 'instant' : 'smooth' });
    }

    // on window in the bubbling phase, to come after YouTube's own handlers and leave the keys they have used
    window.addEventListener('keydown', handleKeydown);

    // comes also when the user interrupts the scroll
    window.addEventListener('scrollend', () => {
        scrollTarget = null;
    });
}
