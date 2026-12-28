import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeChrome, extensionDirectory } from './helpers/extension.js';

const fontSizeStorageKey = 'transcriptFontSizeYtExt';
const fullyShownPercentStorageKey = 'homeRowFullyShownPercent';
const optionsHtml = readFileSync(path.join(extensionDirectory, 'options.html'), 'utf8');
const optionsScriptSource = readFileSync(path.join(extensionDirectory, 'options.js'), 'utf8');

/**
 * Opens options.html with options.js running against a fake chrome.storage.
 *
 * @param {Record<string, unknown>} [storedItems]
 */
function openOptionsPage(storedItems = {}) {
    const chrome = createFakeChrome(storedItems);
    const optionsDocument = new DOMParser().parseFromString(optionsHtml, 'text/html');

    for (const script of optionsDocument.querySelectorAll('script')) {
        script.remove();
    }

    document.body.replaceChildren(...optionsDocument.body.childNodes);
    vi.stubGlobal('chrome', chrome);
    new Function(optionsScriptSource)();
    document.dispatchEvent(new Event('DOMContentLoaded'));

    return {
        chrome,
        input: document.getElementById('transcript-font-size'),
        saveButton: document.getElementById('save-button'),
        status: document.getElementById('status'),
    };
}

/**
 * @returns {Record<string, boolean>} the checkbox states by the checkbox id
 */
function getCheckboxStates() {
    return Object.fromEntries([...document.querySelectorAll('input[type=checkbox]')].map(checkbox => [checkbox.id, checkbox.checked]));
}

/**
 * @returns {HTMLInputElement}
 */
function getPercentInput() {
    return document.getElementById('home-row-fully-shown-percent');
}

describe('options page', () => {
    beforeEach(() => {
        document.body.replaceChildren();
    });

    it('shows the saved font size', () => {
        const { input } = openOptionsPage({ [fontSizeStorageKey]: '18px' });

        expect(input.value).toBe('18px');
    });

    it('saves the trimmed font size and confirms it for 1.5 seconds', () => {
        const { chrome, input, saveButton, status } = openOptionsPage();

        input.value = '  22px ';
        saveButton.click();

        expect(chrome.items[fontSizeStorageKey]).toBe('22px');
        expect(status.textContent).toBe('Options saved.');

        vi.advanceTimersByTime(1500);

        expect(status.textContent).toBe('');
    });

    it('restores the default font size when the value is empty', () => {
        const { chrome, input, saveButton, status } = openOptionsPage({ [fontSizeStorageKey]: '18px' });

        input.value = '   ';
        saveButton.click();

        expect(fontSizeStorageKey in chrome.items).toBe(false);
        expect(status.textContent).toBe('Options saved.');
    });

    it('does not save a value that is not a font size and shows an error until the next save', () => {
        const { chrome, input, saveButton, status } = openOptionsPage({ [fontSizeStorageKey]: '18px' });

        input.value = '20px} ytd-app { display: none';
        saveButton.click();
        vi.advanceTimersByTime(1500);

        expect(chrome.items[fontSizeStorageKey]).toBe('18px');
        expect(status.textContent).toBe('Not a CSS font size. Use, for example, 20px or 1.5rem.');
        expect(status.classList.contains('error')).toBe(true);

        input.value = '22px';
        saveButton.click();

        expect(chrome.items[fontSizeStorageKey]).toBe('22px');
        expect(status.textContent).toBe('Options saved.');
        expect(status.classList.contains('error')).toBe(false);
    });

    it('shows the default Shorts settings: the fullscreen button is on, nothing is hidden', () => {
        openOptionsPage();

        expect(getCheckboxStates()).toEqual({
            'shorts-fullscreen-button-shown': true,
            'shorts-save-button-hidden': false,
            'shorts-share-button-hidden': false,
            'shorts-remix-button-hidden': false,
        });
    });

    it('shows the saved Shorts settings', () => {
        openOptionsPage({ isShortsFullscreenButtonShown: false, isShortsShareButtonHidden: true });

        expect(getCheckboxStates()).toEqual({
            'shorts-fullscreen-button-shown': false,
            'shorts-save-button-hidden': false,
            'shorts-share-button-hidden': true,
            'shorts-remix-button-hidden': false,
        });
    });

    it.each(['', '22px'])('saves the Shorts settings together with the font size "%s"', (fontSize) => {
        const { chrome, input, saveButton, status } = openOptionsPage();

        input.value = fontSize;
        document.getElementById('shorts-fullscreen-button-shown').click();
        document.getElementById('shorts-remix-button-hidden').click();
        saveButton.click();

        expect(chrome.items).toEqual({
            ...(fontSize && { [fontSizeStorageKey]: fontSize }),
            isShortsFullscreenButtonShown: false,
            isShortsSaveButtonHidden: false,
            isShortsShareButtonHidden: false,
            isShortsRemixButtonHidden: true,
            [fullyShownPercentStorageKey]: 97,
        });
        expect(status.textContent).toBe('Options saved.');
    });

    it('shows the saved percent of a fully shown row, 97 by default', () => {
        openOptionsPage();

        expect(getPercentInput().value).toBe('97');

        openOptionsPage({ [fullyShownPercentStorageKey]: 92 });

        expect(getPercentInput().value).toBe('92');
    });

    it.each([
        [' 90 ', 90],
        ['99.5', 99.5],
        ['100', 100],
        ['', 97],
    ])('saves the percent of a fully shown row "%s" as %s', (value, expectedPercent) => {
        const { chrome, saveButton, status } = openOptionsPage({ [fullyShownPercentStorageKey]: 92 });

        getPercentInput().value = value;
        saveButton.click();

        expect(chrome.items[fullyShownPercentStorageKey]).toBe(expectedPercent);
        expect(getPercentInput().value).toBe(String(expectedPercent));
        expect(status.textContent).toBe('Options saved.');
    });

    it.each(['89.9', '100.1', '-95', '97%', 'many'])('saves nothing and shows an error when the percent is "%s"', (value) => {
        const { chrome, input, saveButton, status } = openOptionsPage({ [fontSizeStorageKey]: '18px' });

        input.value = '22px';
        getPercentInput().value = value;
        saveButton.click();

        expect(chrome.items).toEqual({ [fontSizeStorageKey]: '18px' });
        expect(status.textContent).toBe('Not a percent from 90 to 100.');
        expect(status.classList.contains('error')).toBe(true);
    });

    it.each([
        ['saved', '22px'],
        ['removed', ''],
    ])('shows an error when the browser has not %s the value', (_, value) => {
        const { chrome, input, saveButton, status } = openOptionsPage({ [fontSizeStorageKey]: '18px' });

        chrome.failNextWrite('QUOTA_BYTES quota exceeded');
        input.value = value;
        saveButton.click();
        vi.advanceTimersByTime(1500);

        expect(chrome.items[fontSizeStorageKey]).toBe('18px');
        expect(status.textContent).toBe('Not saved: QUOTA_BYTES quota exceeded');
        expect(status.classList.contains('error')).toBe(true);
    });
});
