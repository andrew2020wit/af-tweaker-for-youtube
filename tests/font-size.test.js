import { describe, expect, it } from 'vitest';
import { activeButtonClass, createFakeChrome, startExtension } from './helpers/extension.js';
import { renderWatchPage } from './helpers/youtube-page.js';

const fontSizeStorageKey = 'transcriptFontSizeYtExt';

/**
 * @returns {string|undefined} the font size the extension sets for the transcript text
 */
function getTranscriptFontSize() {
    const style = [...document.head.querySelectorAll('style')].find(element => element.textContent.includes('ytd-transcript-segment-renderer'));

    return style?.textContent.match(/font-size: ([^ ;]+) !important/)?.[1];
}

/**
 * @returns {string[]} the texts of the elements on the page that the font size rule applies to
 */
function getStyledTexts() {
    const rules = [...document.styleSheets].flatMap(styleSheet => [...styleSheet.cssRules]);
    const fontSizeRule = rules.find(rule => rule.style?.getPropertyValue('font-size'));

    return [...document.querySelectorAll(fontSizeRule.selectorText)].map(element => element.textContent);
}

describe('transcript font size', () => {
    it('is 20px when the setting is not saved', () => {
        renderWatchPage();
        startExtension({ chrome: createFakeChrome() });

        expect(getTranscriptFontSize()).toBe('20px');
    });

    it.each(['legacy', 'modern'])('applies to the text, not to the time, in the %s markup', (transcriptMarkup) => {
        renderWatchPage({ segments: [{ time: '0:00', text: 'segment text' }], transcriptMarkup, isTranscriptShown: true });
        startExtension();

        expect(getStyledTexts()).toEqual(['segment text']);
    });

    it('is 20px without chrome.storage', () => {
        renderWatchPage();
        startExtension();

        expect(getTranscriptFontSize()).toBe('20px');
    });

    it('is read from the settings', () => {
        renderWatchPage();
        startExtension({ chrome: createFakeChrome({ [fontSizeStorageKey]: '1.5rem' }) });

        expect(getTranscriptFontSize()).toBe('1.5rem');
    });

    it('is 20px when the saved value is not a font size, and the value does not get into the styles', () => {
        renderWatchPage();
        startExtension({ chrome: createFakeChrome({ [fontSizeStorageKey]: '20px} ytd-app { display: none' }) });

        const styles = [...document.head.querySelectorAll('style')].map(style => style.textContent).join('\n');

        expect(getTranscriptFontSize()).toBe('20px');
        expect(styles).not.toContain('display: none');
        // the highlight of the current speed button is in a style element of its own
        expect(styles).toContain(`.${activeButtonClass}`);
    });

    it('follows changes of the settings without a reload', () => {
        const chrome = createFakeChrome();
        renderWatchPage();
        startExtension({ chrome });

        chrome.storage.local.set({ [fontSizeStorageKey]: '24px' });

        expect(getTranscriptFontSize()).toBe('24px');

        chrome.storage.local.remove(fontSizeStorageKey);

        expect(getTranscriptFontSize()).toBe('20px');
    });
});
