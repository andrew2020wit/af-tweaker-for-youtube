const fontSizeInput = document.getElementById('transcript-font-size');
const fullyShownPercentInput = document.getElementById('home-row-fully-shown-percent');
const saveButton = document.getElementById('save-button');
const statusElement = document.getElementById('status');

const transcriptFontSizeLSKey = 'transcriptFontSizeYtExt';
// the chrome.storage.local key of the home page setting; home.js has the same key and default value
const fullyShownPercentKey = 'homeRowFullyShownPercent';
const defaultFullyShownPercent = 97;
const minimalFullyShownPercent = 90;
const maximalFullyShownPercent = 100;
const statusMilliseconds = 1500;

// chrome.storage.local keys of the Shorts settings; shorts.js has the same keys and default values
const checkboxSettings = [
    { key: 'isShortsFullscreenButtonShown', elementId: 'shorts-fullscreen-button-shown', defaultValue: true },
    { key: 'isShortsSaveButtonHidden', elementId: 'shorts-save-button-hidden', defaultValue: false },
    { key: 'isShortsShareButtonHidden', elementId: 'shorts-share-button-hidden', defaultValue: false },
    { key: 'isShortsRemixButtonHidden', elementId: 'shorts-remix-button-hidden', defaultValue: false },
];

let statusTimer = null;

function restoreOptions() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        const keys = [transcriptFontSizeLSKey, fullyShownPercentKey, ...checkboxSettings.map(setting => setting.key)];

        chrome.storage.local.get(keys, (result) => {
            if (result && result[transcriptFontSizeLSKey]) {
                fontSizeInput.value = result[transcriptFontSizeLSKey];
            }

            fullyShownPercentInput.value = String(result?.[fullyShownPercentKey] ?? defaultFullyShownPercent);

            for (const setting of checkboxSettings) {
                document.getElementById(setting.elementId).checked = result?.[setting.key] ?? setting.defaultValue;
            }
        });
    }
}

function saveOptions() {
    const value = fontSizeInput.value.trim();
    const fullyShownPercent = Number(fullyShownPercentInput.value.trim() || defaultFullyShownPercent);

    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        return;
    }

    const checkboxValues = Object.fromEntries(checkboxSettings.map(setting => {
        return [setting.key, document.getElementById(setting.elementId).checked];
    }));

    if (value && !CSS.supports('font-size', value)) {
        showStatus('Not a CSS font size. Use, for example, 20px or 1.5rem.', true);

        return;
    }

    // written this way, the check refuses NaN too
    if (!(fullyShownPercent >= minimalFullyShownPercent && fullyShownPercent <= maximalFullyShownPercent)) {
        showStatus(`Not a percent from ${minimalFullyShownPercent} to ${maximalFullyShownPercent}.`, true);

        return;
    }

    // an empty field gets the default value
    fullyShownPercentInput.value = String(fullyShownPercent);

    const items = { ...checkboxValues, [fullyShownPercentKey]: fullyShownPercent };

    // an empty value restores the default font size
    if (!value) {
        chrome.storage.local.remove(transcriptFontSizeLSKey, () => {
            if (showStorageError()) {
                return;
            }

            saveItems(items);
        });

        return;
    }

    saveItems({ [transcriptFontSizeLSKey]: value, ...items });
}

/**
 * @param {Record<string, string|number|boolean>} items
 */
function saveItems(items) {
    chrome.storage.local.set(items, () => {
        if (!showStorageError()) {
            showStatus('Options saved.');
        }
    });
}

/**
 * Shows the error of a chrome.storage write; call it from the write callback, where chrome.runtime.lastError is set.
 *
 * @returns {boolean} true if the write failed
 */
function showStorageError() {
    const error = chrome.runtime?.lastError;

    if (!error) {
        return false;
    }

    showStatus('Not saved: ' + error.message, true);

    return true;
}

/**
 * Shows a message next to the save button: a confirmation for 1.5 seconds, an error until the next save.
 *
 * @param {string} message
 * @param {boolean} [isError]
 */
function showStatus(message, isError = false) {
    if (!statusElement) {
        return;
    }

    clearTimeout(statusTimer);
    statusElement.textContent = message;
    statusElement.classList.toggle('error', isError);

    if (!isError) {
        statusTimer = setTimeout(() => {
            statusElement.textContent = '';
        }, statusMilliseconds);
    }
}

document.addEventListener('DOMContentLoaded', restoreOptions);
saveButton.addEventListener('click', saveOptions);
